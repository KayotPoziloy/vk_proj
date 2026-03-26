const request = require("supertest");
const app = require("../src/app");

describe("Auth API", () => {
  const registerEmail = `user_${Date.now()}@test.com`;
  const loginEmail = `login_${Date.now()}@test.com`;
  const password = "secret123";

  test("POST /auth/register", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: registerEmail, password, role: "player" });

    expect(res.status).toBe(201);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(registerEmail);
    expect(res.body.user).toHaveProperty("id");
  });

  test("POST /auth/login", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ email: loginEmail, password, role: "organizer" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: loginEmail, password });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
    expect(typeof res.body.token).toBe("string");
  });
});

describe("Protected routes", () => {
  test("GET /quizzes without token should fail", async () => {
    const res = await request(app).get("/api/quizzes");
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Unauthorized");
  });
});

describe("Participation history", () => {
  function uniqueEmail(prefix) {
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}@test.com`;
  }

  async function registerAndLogin(role = "player") {
    const email = uniqueEmail(role);
    const password = "secret123";

    await request(app)
      .post("/api/auth/register")
      .send({ email, password, role });

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    return { token: loginRes.body.token };
  }

  async function createQuiz(token) {
    const res = await request(app)
      .post("/api/quizzes")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "History Quiz", time_per_question: 15 });

    return res.body.quiz.id;
  }

  async function createQuestion(token, quizId) {
    await request(app)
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
  }

  test("returns empty history for a new player", async () => {
    const { token } = await registerAndLogin("player");

    const res = await request(app)
      .get("/api/auth/me/participation-history")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.history).toEqual([]);
  });

  test("returns participation history with quiz title, score and place", async () => {
    const organizer = await registerAndLogin("organizer");
    const player = await registerAndLogin("player");

    const quizId = await createQuiz(organizer.token);
    await createQuestion(organizer.token, quizId);

    const sessionRes = await request(app)
      .post("/api/sessions/create")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ quizId });
    const session = sessionRes.body.session;

    const joinRes = await request(app)
      .post("/api/sessions/join")
      .set("Authorization", `Bearer ${player.token}`)
      .send({ roomCode: session.room_code, nickname: "Alice" });
    const playerSessionId = joinRes.body.playerSessionId;

    const joinSecondRes = await request(app)
      .post("/api/sessions/join")
      .send({ roomCode: session.room_code, nickname: "Bob" });
    const secondPlayerSessionId = joinSecondRes.body.playerSessionId;

    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ sessionId: session.id });

    const currentQuestionRes = await request(app)
      .get(`/api/sessions/${session.id}/current-question`);
    const question = currentQuestionRes.body.question;
    const correctAnswer = question.answers.find((answer) => answer.text === "4");
    const wrongAnswer = question.answers.find((answer) => answer.text === "3");

    await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId: question.id,
        answerIds: [correctAnswer.id],
      });

    await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId: secondPlayerSessionId,
        questionId: question.id,
        answerIds: [wrongAnswer.id],
      });

    await request(app)
      .post("/api/sessions/end")
      .set("Authorization", `Bearer ${organizer.token}`)
      .send({ sessionId: session.id });

    const res = await request(app)
      .get("/api/auth/me/participation-history")
      .set("Authorization", `Bearer ${player.token}`);

    expect(res.status).toBe(200);
    expect(res.body.history.length).toBe(1);
    expect(res.body.history[0]).toMatchObject({
      quiz_title: "History Quiz",
      score: 100,
      place: 1,
      status: "finished",
    });
  });
});
