const prisma = require("./prismaClient");

function normalizeOptionalText(value, maxLength) {
  if (value == null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    const err = new Error("Optional text fields must be strings");
    err.status = 400;
    throw err;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > maxLength) {
    const err = new Error(`Text field must be at most ${maxLength} characters`);
    err.status = 400;
    throw err;
  }

  return trimmed;
}

function validateQuizInput({ title, category, rules, time_per_question }) {
  // Basic input guardrails to avoid invalid data at the DB layer.
  if (!title || typeof title !== "string" || !title.trim()) {
    const err = new Error("Title is required");
    err.status = 400;
    throw err;
  }

  const time = Number(time_per_question);
  if (!Number.isInteger(time) || time <= 0) {
    const err = new Error("time_per_question must be a positive integer");
    err.status = 400;
    throw err;
  }

  return {
    title: title.trim(),
    category: normalizeOptionalText(category, 100),
    rules: normalizeOptionalText(rules, 2000),
    time_per_question: time,
  };
}

async function createQuiz({ userId, data }) {
  const validated = validateQuizInput(data);

  // Only the authenticated user can be the creator.
  const quiz = await prisma.quiz.create({
    data: {
      title: validated.title,
      category: validated.category,
      rules: validated.rules,
      time_per_question: validated.time_per_question,
      creator_id: userId,
    },
    select: {
      id: true,
      title: true,
      category: true,
      rules: true,
      creator_id: true,
      time_per_question: true,
      created_at: true,
      _count: {
        select: {
          questions: true,
        },
      },
    },
  });

  return {
    ...quiz,
    questionCount: quiz._count?.questions ?? 0,
  };
}

async function getUserQuizzes(userId) {
  // Return only quizzes created by the current user.
  const quizzes = await prisma.quiz.findMany({
    where: { creator_id: userId },
    orderBy: { created_at: "desc" },
    select: {
      id: true,
      title: true,
      category: true,
      rules: true,
      creator_id: true,
      time_per_question: true,
      created_at: true,
      _count: {
        select: {
          questions: true,
        },
      },
    },
  });

  return quizzes.map((quiz) => ({
    ...quiz,
    questionCount: quiz._count?.questions ?? 0,
  }));
}

async function getUserQuizById({ userId, quizId }) {
  // Ensure the quiz belongs to the user.
  const quiz = await prisma.quiz.findFirst({
    where: {
      id: quizId,
      creator_id: userId,
    },
    select: {
      id: true,
      title: true,
      category: true,
      rules: true,
      creator_id: true,
      time_per_question: true,
      created_at: true,
      _count: {
        select: {
          questions: true,
        },
      },
    },
  });

  if (!quiz) {
    const err = new Error("Quiz not found");
    err.status = 404;
    throw err;
  }

  return {
    ...quiz,
    questionCount: quiz._count?.questions ?? 0,
  };
}

async function deleteUserQuiz({ userId, quizId }) {
  // Verify ownership before deleting.
  const existing = await prisma.quiz.findFirst({
    where: {
      id: quizId,
      creator_id: userId,
    },
    select: { id: true },
  });

  if (!existing) {
    const err = new Error("Quiz not found");
    err.status = 404;
    throw err;
  }

  await prisma.quiz.delete({
    where: { id: quizId },
  });

  return { id: quizId };
}

module.exports = {
  createQuiz,
  getUserQuizzes,
  getUserQuizById,
  deleteUserQuiz,
};
