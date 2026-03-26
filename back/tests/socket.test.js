const http = require("http");
const request = require("supertest");
const { Server } = require("socket.io");
const { io: Client } = require("socket.io-client");
const app = require("../src/app");
const prisma = require("../src/services/prismaClient");
const registerSocketHandlers = require("../src/socket");

function uniqueEmail(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}@test.com`;
}

async function registerAndLogin(role = "organizer") {
  const email = uniqueEmail(role);
  const password = "secret123";

  await request(app)
    .post("/api/auth/register")
    .send({ email, password, role });

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  return { token: login.body.token };
}

async function createQuiz(token) {
  const res = await request(app)
    .post("/api/quizzes")
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "My Quiz", time_per_question: 20 });

  return res.body.quiz.id;
}

async function createQuestion(token, quizId) {
  const res = await request(app)
    .post("/api/questions")
    .set("Authorization", `Bearer ${token}`)
    .send({
      quizId,
      text: "2+2?",
      type: "single",
      answers: [
        { text: "3", isCorrect: false },
        { text: "4", isCorrect: true },
      ],
    });

  return {
    questionId: res.body.question.id,
    answers: res.body.answers,
  };
}

async function createSession(token, quizId) {
  const res = await request(app)
    .post("/api/sessions/create")
    .set("Authorization", `Bearer ${token}`)
    .send({ quizId });

  return res.body.session;
}

async function joinSession(roomCode, nickname) {
  const res = await request(app)
    .post("/api/sessions/join")
    .send({ roomCode, nickname });

  return res.body.playerSessionId;
}

function createSocket(url, token) {
  const options = {
    transports: ["websocket"],
    reconnection: false,
  };

  if (token) {
    options.auth = { token };
  }

  return new Client(url, options);
}

describe("Socket.IO events", () => {
  let httpServer;
  let ioServer;
  let baseUrl;

  beforeAll((done) => {
    httpServer = http.createServer(app);
    ioServer = new Server(httpServer, {
      cors: { origin: "*", methods: ["GET", "POST"] },
    });
    registerSocketHandlers(ioServer);

    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://localhost:${port}`;
      done();
    });
  });

  afterAll(async () => {
    if (ioServer) {
      ioServer.close();
    }
    if (httpServer) {
      httpServer.close();
    }
    await prisma.$disconnect();
  });

  test("join_room emits player_joined to room", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const session = await createSession(token, quizId);

    const player1Id = await joinSession(session.room_code, "Alice");
    const player2Id = await joinSession(session.room_code, "Bob");

    const socket1 = createSocket(baseUrl, token);
    const socket2 = createSocket(baseUrl, token);

    const received = new Promise((resolve) => {
      socket1.on("player_joined", (payload) => resolve(payload));
    });

    await new Promise((resolve) => socket1.on("connect", resolve));
    await new Promise((resolve) => socket2.on("connect", resolve));

    socket1.emit("join_room", { sessionId: session.id, playerSessionId: player1Id });
    socket2.emit("join_room", { sessionId: session.id, playerSessionId: player2Id });

    const payload = await received;
    expect(payload).toHaveProperty("nickname");

    socket1.close();
    socket2.close();
  });

  test("start_quiz emits quiz_started and new_question", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    await createQuestion(token, quizId);
    const session = await createSession(token, quizId);

    const socket = createSocket(baseUrl, token);

    const started = new Promise((resolve) => socket.on("quiz_started", resolve));
    const question = new Promise((resolve) => socket.on("new_question", resolve));
    const joined = new Promise((resolve) => socket.on("room_joined", resolve));

    await new Promise((resolve) => socket.on("connect", resolve));
    socket.emit("join_room", { sessionId: session.id, playerSessionId: await joinSession(session.room_code, "Alice") });
    await joined;
    socket.emit("start_quiz", { sessionId: session.id });

    await started;
    const payload = await question;

    expect(payload).toHaveProperty("question");
    expect(payload).toHaveProperty("timer");
    expect(payload.question).toHaveProperty("index", 1);
    expect(payload.question).toHaveProperty("total", 1);
    expect(payload.question).toHaveProperty("correct_answer", "4");
    expect(payload.question.answers[0]).toHaveProperty("count", 0);
    expect(payload.question.answers[0]).toHaveProperty("percentage", 0);

    socket.close();
  });

  test("submit_answer returns answer_result and emits answer_stats", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    const playerSessionId = await joinSession(session.room_code, "Alice");

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    const answers = await prisma.answer.findMany({
      where: { question_id: questionId },
      select: { id: true, is_correct: true },
    });
    const correctId = answers.find((a) => a.is_correct).id;

    const socket = createSocket(baseUrl, token);
    const resultPromise = new Promise((resolve) => socket.on("answer_result", resolve));
    const statsPromise = new Promise((resolve) => socket.on("answer_stats", resolve));
    const joined = new Promise((resolve) => socket.on("player_joined", resolve));

    await new Promise((resolve) => socket.on("connect", resolve));
    socket.emit("join_room", { sessionId: session.id, playerSessionId });
    await joined;
    socket.emit("submit_answer", { questionId, answerIds: [correctId] });

    const payload = await resultPromise;
    expect(payload).toHaveProperty("isCorrect");
    expect(payload).toHaveProperty("scoreAwarded");
    const stats = await statsPromise;
    expect(stats).toHaveProperty("questionId", questionId);
    expect(stats).toHaveProperty("correctAnswer", "4");
    expect(stats).toHaveProperty("totalResponses", 1);
    expect(Array.isArray(stats.answers)).toBe(true);
    expect(stats.answers.some((answer) => answer.count === 1)).toBe(true);

    socket.close();
  });

  test("anonymous player can connect, join_room, and submit_answer", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    const playerSessionId = await joinSession(session.room_code, "Alice");

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    const answers = await prisma.answer.findMany({
      where: { question_id: questionId },
      select: { id: true, is_correct: true },
    });
    const correctId = answers.find((a) => a.is_correct).id;

    const socket = createSocket(baseUrl);
    const resultPromise = new Promise((resolve) => socket.on("answer_result", resolve));
    const joined = new Promise((resolve) => socket.on("player_joined", resolve));

    await new Promise((resolve) => socket.on("connect", resolve));
    socket.emit("join_room", { sessionId: session.id, playerSessionId });
    await joined;
    socket.emit("submit_answer", { questionId, answerIds: [correctId] });

    const payload = await resultPromise;
    expect(payload).toHaveProperty("isCorrect");
    expect(payload).toHaveProperty("scoreAwarded");

    socket.close();
  });

  test("leaderboard_update is emitted after next_question", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);

    const player1Id = await joinSession(session.room_code, "Alice");
    const player2Id = await joinSession(session.room_code, "Bob");

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    await request(app)
      .post("/api/sessions/next-question")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    const answers = await prisma.answer.findMany({
      where: { question_id: questionId },
      select: { id: true, is_correct: true },
    });
    const correctId = answers.find((a) => a.is_correct).id;
    const wrongId = answers.find((a) => !a.is_correct).id;

    const socket1 = createSocket(baseUrl, token);
    const socket2 = createSocket(baseUrl, token);

    const leaderboardPromise = new Promise((resolve) => socket1.on("leaderboard_update", resolve));
    const joined1 = new Promise((resolve) => socket1.on("player_joined", resolve));
    const joined2 = new Promise((resolve) => socket2.on("player_joined", resolve));

    await new Promise((resolve) => socket1.on("connect", resolve));
    await new Promise((resolve) => socket2.on("connect", resolve));

    socket1.emit("join_room", { sessionId: session.id, playerSessionId: player1Id });
    socket2.emit("join_room", { sessionId: session.id, playerSessionId: player2Id });

    await joined1;
    await joined2;

    socket1.emit("submit_answer", { questionId, answerIds: [correctId] });
    socket2.emit("submit_answer", { questionId, answerIds: [wrongId] });

    socket1.emit("next_question", { sessionId: session.id });

    const payload = await leaderboardPromise;
    expect(Array.isArray(payload.players)).toBe(true);
    expect(payload.players[0].nickname).toBe("Alice");

    socket1.close();
    socket2.close();
  }, 10000);

  test("submit_answer after deadline emits socket error", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    const playerSessionId = await joinSession(session.room_code, "Alice");

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    await prisma.session.update({
      where: { id: session.id },
      data: {
        current_question_started_at: new Date(Date.now() - 25 * 1000),
      },
    });

    const answers = await prisma.answer.findMany({
      where: { question_id: questionId },
      select: { id: true, is_correct: true },
    });
    const correctId = answers.find((a) => a.is_correct).id;

    const socket = createSocket(baseUrl);
    const errorPromise = new Promise((resolve) => socket.on("error", resolve));
    const joined = new Promise((resolve) => socket.on("player_joined", resolve));

    await new Promise((resolve) => socket.on("connect", resolve));
    socket.emit("join_room", { sessionId: session.id, playerSessionId });
    await joined;
    socket.emit("submit_answer", { questionId, answerIds: [correctId] });

    const payload = await errorPromise;
    expect(payload).toHaveProperty("message", "Answer time has expired");

    socket.close();
  });
});
