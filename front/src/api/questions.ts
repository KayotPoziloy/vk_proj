import { api } from "./client";
import { normalizeQuestion, type Question } from "./normalizers";

export type { Question } from "./normalizers";

export interface QuestionPayload {
  quizId: string;
  text: string;
  imageUrl?: string;
  type: "single" | "multiple";
  answers: { text: string; isCorrect: boolean }[];
}

export async function createQuestion(data: QuestionPayload) {
  const payload = {
    quizId: data.quizId,
    text: data.text,
    image_url: data.imageUrl?.trim() || "",
    type: data.type,
    answers: data.answers,
  };
  const { data: res } = await api.post<any>("/questions", payload);
  return res ?? {};
}

export async function getQuizQuestions(quizId: string) {
  const { data } = await api.get<{ questions?: unknown[] }>(
    `/quizzes/${quizId}/questions`,
  );
  return Array.isArray(data?.questions)
    ? data.questions.map((question) => normalizeQuestion(question as any))
    : ([] as Question[]);
}
