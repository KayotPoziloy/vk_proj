const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/services/prismaClient");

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

  return res.body.question.id;
}

async function createSession(token, quizId) {
  const res = await request(app)
    .post("/api/sessions/create")
    .set("Authorization", `Bearer ${token}`)
    .send({ quizId });

  return res.body.session;
}

describe("Session endpoints (current implementation)", () => {
  test("GET /sessions/:id returns session data", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const session = await createSession(token, quizId);

    const res = await request(app).get(`/api/sessions/${session.id}`);

    expect(res.status).toBe(200);
    expect(res.body.session).toHaveProperty("status");
    expect(res.body.session).toHaveProperty("quiz_id");
    expect(res.body.session).toHaveProperty("current_question_index");
  });

  test("GET /sessions/code/:roomCode returns session data", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const session = await createSession(token, quizId);

    const res = await request(app).get(`/api/sessions/code/${session.room_code}`);

    expect(res.status).toBe(200);
    expect(res.body.session).toHaveProperty("id", session.id);
  });

  test("GET /sessions/:id/current-question when not active", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const session = await createSession(token, quizId);

    const res = await request(app).get(`/api/sessions/${session.id}/current-question`);

    expect(res.status).toBe(400);
  });

  test("POST /sessions/start then /current-question returns question", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    await createQuestion(token, quizId);
    const session = await createSession(token, quizId);

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    const res = await request(app)
      .get(`/api/sessions/${session.id}/current-question`);

    expect(res.status).toBe(200);
    expect(res.body.question).toBeDefined();
    expect(res.body.question.answers[0]).not.toHaveProperty("is_correct");
    expect(res.body.question).toHaveProperty("timer", 20);
    expect(res.body.question).toHaveProperty("index", 1);
    expect(res.body.question).toHaveProperty("total", 1);
    expect(res.body.question).toHaveProperty("correct_answer", "4");
    expect(res.body.question.answers[0]).toHaveProperty("count", 0);
    expect(res.body.question.answers[0]).toHaveProperty("percentage", 0);
  });

  test("POST /sessions/next-question returns next question or null", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    await createQuestion(token, quizId);
    const session = await createSession(token, quizId);

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    const res = await request(app)
      .post("/api/sessions/next-question")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("question");
  });

  test("Player cannot advance or end organizer session", async () => {
    const organizer = await registerAndLogin("organizer");
    const quizId = await createQuiz(organizer.token);
    await createQuestion(organizer.token, quizId);
    const session = await createSession(organizer.token, quizId);
    const player = await registerAndLogin("player");

    const nextRes = await request(app)
      .post("/api/sessions/next-question")
      .set("Authorization", `Bearer ${player.token}`)
      .send({ sessionId: session.id });

    expect(nextRes.status).toBe(403);

    const endRes = await request(app)
      .post("/api/sessions/end")
      .set("Authorization", `Bearer ${player.token}`)
      .send({ sessionId: session.id });

    expect(endRes.status).toBe(403);
  });

  test("POST /sessions/end returns final leaderboard", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const session = await createSession(token, quizId);

    const res = await request(app)
      .post("/api/sessions/end")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("leaderboard");
  });
});
