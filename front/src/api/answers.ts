import { api } from "./client";

export type SubmitAnswerPayload = {
  playerSessionId: string;
  questionId: string;
  answerIds: string[];
};

export async function submitAnswer(data: SubmitAnswerPayload) {
  const { data: res } = await api.post<any>("/answers/submit", data);
  return res ?? {};
}
