const request = require("supertest");
const app = require("../src/app");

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

describe("Session API", () => {
  test("Create session", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);

    const res = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ quizId });

    expect(res.status).toBe(201);
    expect(res.body.session).toBeDefined();
    expect(res.body.session).toHaveProperty("room_code");
  });

  test("Player cannot create session", async () => {
    const organizer = await registerAndLogin("organizer");
    const quizId = await createQuiz(organizer.token);
    const player = await registerAndLogin("player");

    const res = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${player.token}`)
      .send({ quizId });

    expect(res.status).toBe(403);
  });

  test("Join session", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);

    const created = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ quizId });

    const roomCode = created.body.session.room_code;

    const res = await request(app)
      .post("/api/sessions/join")
      .send({ roomCode, nickname: "Player1" });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("playerSessionId");
  });

  test("Get session by room code includes joined players for lobby", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);

    const created = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ quizId });

    const roomCode = created.body.session.room_code;

    await request(app)
      .post("/api/sessions/join")
      .send({ roomCode, nickname: "Player1" });

    const res = await request(app)
      .get(`/api/sessions/code/${roomCode}`);

    expect(res.status).toBe(200);
    expect(res.body.session).toBeDefined();
    expect(Array.isArray(res.body.session.players)).toBe(true);
    expect(res.body.session.players[0]).toMatchObject({
      nickname: "Player1",
    });
  });

  test("Start session", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);

    const created = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ quizId });

    const sessionId = created.body.session.id;

    const res = await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId });

    expect(res.status).toBe(200);
    expect(res.body.session.status).toBe("active");
  });

  test("Player cannot start organizer session", async () => {
    const organizer = await registerAndLogin("organizer");
    const quizId = await createQuiz(organizer.token);
    const created = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ quizId });
    const sessionId = created.body.session.id;
    const player = await registerAndLogin("player");

    const res = await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${player.token}`)
      .send({ sessionId });

    expect(res.status).toBe(403);
  });

  test("Invalid room code", async () => {
    const res = await request(app)
      .post("/api/sessions/join")
      .send({ roomCode: "BAD123", nickname: "Player1" });

    expect(res.status).toBe(404);
  });

  test("Starting already active session", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);

    const created = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${token}`)
      .send({ quizId });

    const sessionId = created.body.session.id;

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId });

    const res = await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId });

    expect(res.status).toBe(400);
  });

  test("Organizer session history returns finished and waiting sessions", async () => {
    const organizer = await registerAndLogin("organizer");
    const quizId = await createQuiz(organizer.token);

    const waitingRes = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ quizId });

    const finishedRes = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ quizId });

    await request(app)
      .post("/api/sessions/join")
      .send({ roomCode: finishedRes.body.session.room_code, nickname: "Alice" });

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ sessionId: finishedRes.body.session.id });

    await request(app)
      .post("/api/sessions/end")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ sessionId: finishedRes.body.session.id });

    const historyRes = await request(app)
      .get("/api/sessions/organizer/history")
      .set("Authorization", `Bearer ${organizer.token}`);

    expect(historyRes.status).toBe(200);
    expect(Array.isArray(historyRes.body.sessions)).toBe(true);
    expect(historyRes.body.sessions.length).toBeGreaterThanOrEqual(2);
    expect(historyRes.body.sessions.some((session) => session.status === "finished")).toBe(true);
    expect(historyRes.body.sessions.some((session) => session.status === "waiting")).toBe(true);
    expect(historyRes.body.sessions.some((session) => session.participants_count >= 1)).toBe(true);
  });
});
