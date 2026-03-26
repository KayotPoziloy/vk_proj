const prisma = require("./prismaClient");

const ROOM_CODE_LENGTH = 6;
// Avoid ambiguous characters like I, O, 0, 1 for readability.
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function validateCreateSessionInput({ quizId }) {
  if (!quizId || typeof quizId !== "string") {
    const err = new Error("quizId is required");
    err.status = 400;
    throw err;
  }

  return { quizId };
}

function validateJoinSessionInput({ roomCode, nickname }) {
  if (!roomCode || typeof roomCode !== "string") {
    const err = new Error("roomCode is required");
    err.status = 400;
    throw err;
  }

  if (!nickname || typeof nickname !== "string" || !nickname.trim()) {
    const err = new Error("nickname is required");
    err.status = 400;
    throw err;
  }

  return { roomCode: roomCode.trim().toUpperCase(), nickname: nickname.trim() };
}

function validateStartSessionInput({ sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  return { sessionId };
}

function validateLeaderboardInput({ sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  return { sessionId };
}

async function buildQuestionState(sessionId, question) {
  if (!question) {
    return null;
  }

  const [quiz, totalQuestions, groupedAnswers, correctAnswers] = await Promise.all([
    prisma.quiz.findUnique({
      where: { id: question.quiz_id },
      select: { time_per_question: true },
    }),
    prisma.question.count({
      where: { quiz_id: question.quiz_id },
    }),
    prisma.playerAnswer.groupBy({
      by: ["answer_id"],
      where: {
        question_id: question.id,
        playerSession: {
          session_id: sessionId,
        },
      },
      _count: {
        answer_id: true,
      },
    }),
    prisma.answer.findMany({
      where: {
        question_id: question.id,
        is_correct: true,
      },
      select: { id: true, text: true },
    }),
  ]);

  const countsByAnswerId = new Map(
    groupedAnswers.map((row) => [row.answer_id, row._count.answer_id]),
  );
  const totalResponses = Array.from(countsByAnswerId.values()).reduce(
    (sum, count) => sum + count,
    0,
  );

  return {
    ...question,
    timer: quiz?.time_per_question ?? null,
    index: question.order_index,
    total: totalQuestions,
    correct_answer: correctAnswers.map((answer) => answer.text).join(", "),
    answers: question.answers.map((answer) => {
      const count = countsByAnswerId.get(answer.id) || 0;
      return {
        ...answer,
        count,
        percentage: totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0,
      };
    }),
  };
}

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(Math.random() * ROOM_CODE_CHARS.length);
    code += ROOM_CODE_CHARS[idx];
  }
  return code;
}

async function createUniqueRoomCode(maxAttempts = 10) {
  // Retry a few times to avoid rare collisions.
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const code = generateRoomCode();
    const existing = await prisma.session.findUnique({
      where: { room_code: code },
      select: { id: true },
    });
    if (!existing) {
      return code;
    }
  }

  const err = new Error("Failed to generate unique room code");
  err.status = 500;
  throw err;
}

async function createSession({ userId, quizId }) {
  const validated = validateCreateSessionInput({ quizId });

  // Only the quiz owner can create a session.
  const quiz = await prisma.quiz.findFirst({
    where: { id: validated.quizId, creator_id: userId },
    select: { id: true },
  });

  if (!quiz) {
    const err = new Error("Quiz not found");
    err.status = 404;
    throw err;
  }

  // Retry session creation to handle rare room code collisions.
  let lastError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomCode = await createUniqueRoomCode();
    try {
      // eslint-disable-next-line no-await-in-loop
      const session = await prisma.session.create({
        data: {
          quiz_id: validated.quizId,
          room_code: roomCode,
          status: "waiting",
          current_question_index: 0,
          started_at: null,
          finished_at: null,
          current_question_started_at: null,
        },
        select: {
          id: true,
          quiz_id: true,
          room_code: true,
          status: true,
          current_question_index: true,
          started_at: true,
          finished_at: true,
          current_question_started_at: true,
        },
      });

      return session;
    } catch (err) {
      lastError = err;
      if (err.code === "P2002") {
        // Room code collision, retry.
        // eslint-disable-next-line no-continue
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

async function joinSession({ roomCode, nickname, userId }) {
  const validated = validateJoinSessionInput({ roomCode, nickname });

  // Room code uniquely identifies a session.
  const session = await prisma.session.findUnique({
    where: { room_code: validated.roomCode },
    select: {
      id: true,
      status: true,
      room_code: true,
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  if (session.status === "finished") {
    const err = new Error("Session is finished");
    err.status = 400;
    throw err;
  }

  // Allow anonymous users by leaving user_id null.
  const playerSession = await prisma.playerSession.create({
    data: {
      session_id: session.id,
      user_id: userId || null,
      nickname: validated.nickname,
    },
    select: {
      id: true,
      session_id: true,
      user_id: true,
      nickname: true,
      score: true,
      joined_at: true,
    },
  });

  return { session, playerSession };
}

async function startSession({ userId, userRole, sessionId }) {
  if (userRole !== "organizer") {
    const err = new Error("Only organizer can start session");
    err.status = 403;
    throw err;
  }

  const validated = validateStartSessionInput({ sessionId });

  const session = await prisma.session.findFirst({
    where: { id: validated.sessionId },
    select: {
      id: true,
      quiz_id: true,
      status: true,
      quiz: { select: { creator_id: true } },
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  if (session.quiz.creator_id !== userId) {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  // Enforce status transition: waiting -> active.
  if (session.status !== "waiting") {
    const err = new Error("Session cannot be started");
    err.status = 400;
    throw err;
  }

  const firstQuestion = await prisma.question.findFirst({
    where: { quiz_id: session.quiz_id },
    orderBy: { order_index: "asc" },
    select: { order_index: true },
  });

  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      status: "active",
      started_at: new Date(),
      finished_at: null,
      current_question_index: firstQuestion?.order_index || 0,
      current_question_started_at: firstQuestion ? new Date() : null,
    },
    select: {
      id: true,
      quiz_id: true,
      room_code: true,
      status: true,
      current_question_index: true,
      started_at: true,
      finished_at: true,
      current_question_started_at: true,
    },
  });

  return updated;
}

async function getLeaderboard({ sessionId }) {
  const validated = validateLeaderboardInput({ sessionId });

  const session = await prisma.session.findUnique({
    where: { id: validated.sessionId },
    select: { id: true },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  const players = await prisma.playerSession.findMany({
    where: { session_id: validated.sessionId },
    orderBy: { score: "desc" },
    select: {
      id: true,
      nickname: true,
      score: true,
    },
  });

  return players;
}

async function getCurrentQuestion({ sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      current_question_index: true,
      quiz_id: true,
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  if (session.status !== "active") {
    const err = new Error("Session is not active");
    err.status = 400;
    throw err;
  }

  if (!session.current_question_index || session.current_question_index <= 0) {
    return { question: null };
  }

  const question = await prisma.question.findFirst({
    where: {
      quiz_id: session.quiz_id,
      order_index: session.current_question_index,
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

  return { question: await buildQuestionState(session.id, question) };
}

async function nextQuestion({ userId, userRole, sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  if (userRole !== "organizer") {
    const err = new Error("Only organizer can advance questions");
    err.status = 403;
    throw err;
  }

  const session = await prisma.session.findFirst({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      current_question_index: true,
      quiz: { select: { creator_id: true } },
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  if (session.quiz.creator_id !== userId) {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  if (session.status !== "active") {
    const err = new Error("Session is not active");
    err.status = 400;
    throw err;
  }

  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.session.findUnique({
      where: { id: session.id },
      select: { current_question_index: true, quiz_id: true },
    });

    const nextIndex = (current?.current_question_index || 0) + 1;

    const question = await tx.question.findFirst({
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

    if (!question) {
      return { question: null };
    }

      await tx.session.update({
        where: { id: session.id },
        data: {
          current_question_index: nextIndex,
          current_question_started_at: new Date(),
        },
      });

    return { question };
  });

  return result;
}

async function endSession({ userId, userRole, sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  if (userRole !== "organizer") {
    const err = new Error("Only organizer can end session");
    err.status = 403;
    throw err;
  }

  const session = await prisma.session.findFirst({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      quiz: { select: { creator_id: true } },
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  if (session.quiz.creator_id !== userId) {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      status: "finished",
      finished_at: new Date(),
      current_question_started_at: null,
    },
    select: { id: true, status: true },
  });

  const players = await prisma.playerSession.findMany({
    where: { session_id: session.id },
    orderBy: { score: "desc" },
    select: { id: true, nickname: true, score: true },
  });

  return { session: updated, leaderboard: players };
}

async function getSessionById({ sessionId }) {
  if (!sessionId || typeof sessionId !== "string") {
    const err = new Error("sessionId is required");
    err.status = 400;
    throw err;
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      quiz_id: true,
      current_question_index: true,
      room_code: true,
      started_at: true,
      finished_at: true,
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  return session;
}

async function getSessionByCode({ roomCode }) {
  if (!roomCode || typeof roomCode !== "string") {
    const err = new Error("roomCode is required");
    err.status = 400;
    throw err;
  }

  const session = await prisma.session.findUnique({
    where: { room_code: roomCode.trim().toUpperCase() },
    select: {
      id: true,
      status: true,
      quiz_id: true,
      current_question_index: true,
      room_code: true,
      started_at: true,
      finished_at: true,
      quiz: {
        select: {
          title: true,
          category: true,
          rules: true,
        },
      },
      playerSessions: {
        orderBy: { joined_at: "asc" },
        select: {
          id: true,
          nickname: true,
          score: true,
          joined_at: true,
        },
      },
    },
  });

  if (!session) {
    const err = new Error("Session not found");
    err.status = 404;
    throw err;
  }

  return {
    id: session.id,
    status: session.status,
    quiz_id: session.quiz_id,
    current_question_index: session.current_question_index,
    room_code: session.room_code,
    started_at: session.started_at,
    finished_at: session.finished_at,
    quiz_title: session.quiz?.title ?? null,
    category: session.quiz?.category ?? null,
    rules: session.quiz?.rules ?? null,
    players: session.playerSessions,
  };
}

async function getOrganizerSessionHistory({ userId }) {
  const sessions = await prisma.session.findMany({
    where: {
      quiz: {
        creator_id: userId,
      },
    },
    orderBy: [
      { started_at: "desc" },
      { id: "desc" },
    ],
    select: {
      id: true,
      room_code: true,
      status: true,
      started_at: true,
      finished_at: true,
      quiz: {
        select: {
          id: true,
          title: true,
          category: true,
        },
      },
      playerSessions: {
        orderBy: [
          { score: "desc" },
          { joined_at: "asc" },
        ],
        select: {
          id: true,
          nickname: true,
          score: true,
        },
      },
    },
  });

  return sessions.map((session) => ({
    id: session.id,
    room_code: session.room_code,
    status: session.status,
    started_at: session.started_at,
    finished_at: session.finished_at,
    quiz_id: session.quiz.id,
    quiz_title: session.quiz.title,
    category: session.quiz.category ?? null,
    participants_count: session.playerSessions.length,
    winner: session.playerSessions[0]
      ? {
          nickname: session.playerSessions[0].nickname,
          score: session.playerSessions[0].score,
        }
      : null,
    top_players: session.playerSessions.slice(0, 3).map((player, index) => ({
      rank: index + 1,
      nickname: player.nickname,
      score: player.score,
    })),
  }));
}

module.exports = {
  createSession,
  joinSession,
  startSession,
  getLeaderboard,
  getCurrentQuestion,
  nextQuestion,
  endSession,
  getSessionById,
  getSessionByCode,
  getOrganizerSessionHistory,
  buildQuestionState,
};
