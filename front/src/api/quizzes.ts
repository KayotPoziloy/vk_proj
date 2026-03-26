import { api } from "./client";
import { normalizeQuiz, type Quiz } from "./normalizers";

export type { Quiz } from "./normalizers";

export async function getQuizzes() {
  const { data } = await api.get<{ quizzes?: unknown[] }>("/quizzes");
  return Array.isArray(data?.quizzes)
    ? data.quizzes.map((quiz) => normalizeQuiz(quiz as any))
    : [];
}

export async function createQuiz(data: {
  title: string;
  category?: string;
  rules?: string;
  timePerQuestion?: number;
}) {
  const payload = {
    title: data.title,
    category: data.category?.trim() || undefined,
    rules: data.rules?.trim() || undefined,
    time_per_question: data.timePerQuestion ?? 30,
  };
  const { data: res } = await api.post<{ quiz?: unknown }>("/quizzes", payload);
  return normalizeQuiz(res?.quiz as any);
}

export async function getQuizById(id: string) {
  const { data } = await api.get<{ quiz?: unknown }>(`/quizzes/${id}`);
  return normalizeQuiz(data?.quiz as any);
}

export async function deleteQuiz(id: string) {
  await api.delete(`/quizzes/${id}`);
}
