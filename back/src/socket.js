const prisma = require("./services/prismaClient");
const answerService = require("./services/answerService");
const sessionService = require("./services/sessionService");
const jwt = require("jsonwebtoken");

async function getQuestionState({ sessionId, quizId, orderIndex, questionId }) {
  const question = await prisma.question.findFirst({
    where: questionId
      ? { id: questionId }
      : { quiz_id: quizId, order_index: orderIndex },
    select: {
      id: true,
      quiz_id: true,
      text: true,
      image_url: true,
      type: true,
      order_index: true,
      answers: {
        select: {
          id: true,
          question_id: true,
          text: true,
        },
      },
    },
  });

  return sessionService.buildQuestionState(sessionId, question);
}

async function emitQuestion(io, sessionId, quizId, orderIndex) {
  const question = await getQuestionState({ sessionId, quizId, orderIndex });

  io.to(sessionId).emit("new_question", {
    question,
    timer: question?.timer ?? null,
  });
}

async function emitAnswerStats(io, sessionId, questionId) {
  const question = await getQuestionState({ sessionId, questionId });
  if (!question) {
    return null;
  }

  const totalResponses = question.answers.reduce(
    (sum, answer) => sum + (answer.count || 0),
    0,
  );

  io.to(sessionId).emit("answer_stats", {
    questionId: question.id,
    correctAnswer: question.correct_answer,
    totalResponses,
    answers: question.answers,
  });

  return question;
}

async function emitSessionStarted(io, session) {
  io.to(session.id).emit("quiz_started");

  if (session.current_question_index > 0) {
    await emitQuestion(
      io,
      session.id,
      session.quiz_id,
      session.current_question_index,
    );
  }
}

async function emitLeaderboard(io, sessionId) {
  const players = await prisma.playerSession.findMany({
    where: { session_id: sessionId },
    orderBy: { score: "desc" },
    select: {
      id: true,
      nickname: true,
      score: true,
    },
  });

  io.to(sessionId).emit("leaderboard_update", { players });
  return players;
}

async function emitQuizFinished(io, sessionId) {
  const players = await emitLeaderboard(io, sessionId);
  io.to(sessionId).emit("quiz_finished", { players });
  return players;
}

function attachOptionalSocketAuth(socket) {
  const token =
    socket.handshake?.auth?.token ||
    (socket.handshake?.headers?.authorization || "").replace(/^Bearer\s+/i, "");

  if (!token) {
    socket.userId = null;
    socket.userRole = null;
    return;
  }

  const payload = jwt.verify(token, process.env.JWT_SECRET);
  socket.userId = payload.userId;
  socket.userRole = payload.role;
}

function registerSocketHandlers(io) {
  io.use((socket, next) => {
    try {
      attachOptionalSocketAuth(socket);
      return next();
    } catch (err) {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on("join_room", async ({ sessionId, playerSessionId } = {}) => {
      try {
        if (!sessionId || !playerSessionId) {
          socket.emit("error", { message: "sessionId and playerSessionId are required" });
          return;
        }

        const player = await prisma.playerSession.findUnique({
          where: { id: playerSessionId },
          select: { id: true, nickname: true, session_id: true, user_id: true },
        });

        if (!player || player.session_id !== sessionId) {
          socket.emit("error", { message: "Invalid session or player" });
          return;
        }

        // Authenticated sockets may only join as themselves unless they are anonymous.
        if (socket.userId && player.user_id && player.user_id !== socket.userId) {
          socket.emit("error", { message: "Forbidden" });
          return;
        }

        socket.join(sessionId);
        socket.playerSessionId = playerSessionId;
        socket.sessionId = sessionId;
        socket.emit("room_joined", {
          sessionId,
          playerSessionId,
          nickname: player.nickname,
        });
        io.to(sessionId).emit("player_joined", { nickname: player.nickname });
      } catch (err) {
        socket.emit("error", { message: err.message || "Join room failed" });
      }
    });

    socket.on("start_quiz", async ({ sessionId } = {}) => {
      try {
        if (!sessionId) {
          socket.emit("error", { message: "sessionId is required" });
          return;
        }

        const session = await sessionService.startSession({
          userId: socket.userId,
          userRole: socket.userRole,
          sessionId,
        });
        await emitSessionStarted(io, session);
      } catch (err) {
        socket.emit("error", { message: err.message || "Start quiz failed" });
      }
    });

    socket.on("submit_answer", async ({ questionId, answerIds } = {}) => {
      try {
        if (!socket.playerSessionId) {
          socket.emit("error", { message: "Player has not joined a room" });
          return;
        }

        const player = await prisma.playerSession.findUnique({
          where: { id: socket.playerSessionId },
          select: { session_id: true },
        });

        if (!player) {
          socket.emit("error", { message: "Player session not found" });
          return;
        }

        const session = await prisma.session.findUnique({
          where: { id: player.session_id },
          select: { status: true },
        });

        if (!session || session.status !== "active") {
          socket.emit("error", { message: "Session is not active" });
          return;
        }

        const result = await answerService.submitAnswers({
          playerSessionId: socket.playerSessionId,
          questionId,
          answerIds,
        });
        socket.emit("answer_result", result);

        if (!result.ignored) {
          await emitAnswerStats(io, player.session_id, questionId);
        }
      } catch (err) {
        socket.emit("error", { message: err.message || "Submit answer failed" });
      }
    });

    socket.on("next_question", async ({ sessionId } = {}) => {
      try {
        if (!sessionId) {
          socket.emit("error", { message: "sessionId is required" });
          return;
        }

        if (!socket.userId || socket.userRole !== "organizer") {
          socket.emit("error", { message: "Only organizer can advance questions" });
          return;
        }

        const session = await prisma.session.findUnique({
          where: { id: sessionId },
          select: {
            id: true,
            quiz_id: true,
            current_question_index: true,
            status: true,
            quiz: { select: { creator_id: true } },
          },
        });

        if (!session) {
          socket.emit("error", { message: "Session not found" });
          return;
        }

        if (session.quiz.creator_id !== socket.userId) {
          socket.emit("error", { message: "Forbidden" });
          return;
        }

        if (session.status !== "active") {
          socket.emit("error", { message: "Session is not active" });
          return;
        }

        const result = await prisma.$transaction(async (tx) => {
          const current = await tx.session.findUnique({
            where: { id: session.id },
            select: { current_question_index: true, quiz_id: true },
          });

          const nextIndex = (current?.current_question_index || 0) + 1;
          const nextQuestion = await tx.question.findFirst({
            where: {
              quiz_id: current.quiz_id,
              order_index: nextIndex,
            },
            select: {
              id: true,
              quiz_id: true,
              text: true,
              image_url: true,
              type: true,
              order_index: true,
              answers: {
                select: {
                  id: true,
                  question_id: true,
                  text: true,
                },
              },
            },
          });

          if (!nextQuestion) {
            return { nextQuestion: null, nextIndex };
          }

          await tx.session.update({
            where: { id: session.id },
            data: {
              current_question_index: nextIndex,
              current_question_started_at: new Date(),
            },
          });

          return { nextQuestion, nextIndex };
        });

        if (!result.nextQuestion) {
          await emitQuizFinished(io, sessionId);
          return;
        }

        await emitLeaderboard(io, sessionId);
        await emitQuestion(io, sessionId, session.quiz_id, result.nextIndex);
      } catch (err) {
        socket.emit("error", { message: err.message || "Next question failed" });
      }
    });

    socket.on("end_quiz", async ({ sessionId } = {}) => {
      try {
        if (!sessionId) {
          socket.emit("error", { message: "sessionId is required" });
          return;
        }

        if (!socket.userId || socket.userRole !== "organizer") {
          socket.emit("error", { message: "Only organizer can end quiz" });
          return;
        }

        const session = await prisma.session.findUnique({
          where: { id: sessionId },
          select: { id: true, status: true, quiz: { select: { creator_id: true } } },
        });

        if (!session) {
          socket.emit("error", { message: "Session not found" });
          return;
        }

        if (session.quiz.creator_id !== socket.userId) {
          socket.emit("error", { message: "Forbidden" });
          return;
        }

        if (session.status !== "active") {
          socket.emit("error", { message: "Session is not active" });
          return;
        }

        await prisma.session.update({
          where: { id: session.id },
          data: {
            status: "finished",
            finished_at: new Date(),
            current_question_started_at: null,
          },
        });

        await emitQuizFinished(io, sessionId);
      } catch (err) {
        socket.emit("error", { message: err.message || "End quiz failed" });
      }
    });

    socket.on("disconnect", (reason) => {
      console.log(`Socket disconnected: ${socket.id} (${reason})`);
    });
  });
}

module.exports = registerSocketHandlers;
module.exports.emitSessionStarted = emitSessionStarted;
module.exports.emitQuizFinished = emitQuizFinished;
