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

  return {
    questionId: res.body.question.id,
  };
}

async function createSession(token, quizId) {
  const res = await request(app)
    .post("/api/sessions/create")
    .set("Authorization", `Bearer ${token}`)
    .send({ quizId });

  return res.body.session;
}

async function joinSession(roomCode) {
  const res = await request(app)
    .post("/api/sessions/join")
    .send({ roomCode, nickname: "Player1" });

  return res.body.playerSessionId;
}

async function setSessionActive(token, sessionId) {
  await request(app)
    .post("/api/sessions/start")
    .set("Authorization", `Bearer ${token}`)
    .send({ sessionId });

  await request(app)
    .post("/api/sessions/next-question")
    .set("Authorization", `Bearer ${token}`)
    .send({ sessionId });
}

async function getAnswerIds(questionId) {
  const answers = await prisma.answer.findMany({
    where: { question_id: questionId },
    select: { id: true, is_correct: true },
  });
  const correct = answers.find((a) => a.is_correct)?.id;
  const wrong = answers.find((a) => !a.is_correct)?.id;
  return { correct, wrong };
}

describe("Answer submission", () => {
  test("Correct answer -> score increases", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    await setSessionActive(token, session.id);
    const playerSessionId = await joinSession(session.room_code);

    const { correct: correctId } = await getAnswerIds(questionId);

    const submit = await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId,
        answerIds: [correctId],
      });

    expect(submit.status).toBe(200);
    expect(submit.body.isCorrect).toBe(true);
    expect(submit.body.scoreAwarded).toBe(100);
  });

  test("Wrong answer -> no score", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    await setSessionActive(token, session.id);
    const playerSessionId = await joinSession(session.room_code);

    const { wrong: wrongId } = await getAnswerIds(questionId);

    const submit = await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId,
        answerIds: [wrongId],
      });

    expect(submit.status).toBe(200);
    expect(submit.body.isCorrect).toBe(false);
    expect(submit.body.scoreAwarded).toBe(0);
  });

  test("Duplicate answer -> rejected", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    await setSessionActive(token, session.id);
    const playerSessionId = await joinSession(session.room_code);

    const { correct: correctId } = await getAnswerIds(questionId);

    await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId,
        answerIds: [correctId],
      });

    const submit = await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId,
        answerIds: [correctId],
      });

    expect(submit.status).toBe(200);
    expect(submit.body.ignored).toBe(true);
  });

  test("Answer after deadline -> rejected", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const { questionId } = await createQuestion(token, quizId);
    const session = await createSession(token, quizId);
    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });
    const playerSessionId = await joinSession(session.room_code);
    const { correct: correctId } = await getAnswerIds(questionId);

    await prisma.session.update({
      where: { id: session.id },
      data: {
        current_question_started_at: new Date(Date.now() - 25 * 1000),
      },
    });

    const submit = await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId,
        answerIds: [correctId],
      });

    expect(submit.status).toBe(400);
    expect(submit.body.message).toBe("Answer time has expired");
  });

  test("Answer not for current question -> rejected", async () => {
    const { token } = await registerAndLogin("organizer");
    const quizId = await createQuiz(token);
    const first = await createQuestion(token, quizId);
    await request(app)
      .post("/api/questions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        quizId,
        text: "3+3?",
        type: "single",
        answers: [
          { text: "5", isCorrect: false },
          { text: "6", isCorrect: true },
        ],
      });
    const session = await createSession(token, quizId);
    await request(app)
      .post("/api/sessions/start")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });
    await request(app)
      .post("/api/sessions/next-question")
      .set("Authorization", `Bearer ${token}`)
      .send({ sessionId: session.id });
    const playerSessionId = await joinSession(session.room_code);
    const { correct: firstCorrectId } = await getAnswerIds(first.questionId);

    const submit = await request(app)
      .post("/api/answers/submit")
      .send({
        playerSessionId,
        questionId: first.questionId,
        answerIds: [firstCorrectId],
      });

    expect(submit.status).toBe(400);
    expect(submit.body.message).toBe("Not the current question");
  });
});
