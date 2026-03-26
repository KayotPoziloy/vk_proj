import { api } from "./client";

export type ParticipationHistoryItem = {
  playerSessionId: string;
  sessionId: string;
  roomCode?: string;
  status?: string;
  quizId?: string;
  quizTitle?: string;
  participatedAt?: string;
  startedAt?: string | null;
  score?: number;
  place?: number | null;
};

function normalizeParticipation(raw: any): ParticipationHistoryItem {
  return {
    playerSessionId: String(raw?.player_session_id ?? ""),
    sessionId: String(raw?.session_id ?? ""),
    roomCode: raw?.room_code,
    status: raw?.status,
    quizId: raw?.quiz_id,
    quizTitle: raw?.quiz_title,
    participatedAt: raw?.participated_at,
    startedAt: raw?.started_at,
    score: typeof raw?.score === "number" ? raw.score : Number(raw?.score ?? 0),
    place:
      raw?.place === null || raw?.place === undefined
        ? null
        : Number(raw.place),
  };
}

export async function getParticipationHistory() {
  const { data } = await api.get<{ history?: unknown[] }>(
    "/auth/me/participation-history",
  );

  return Array.isArray(data?.history)
    ? data.history.map((item) => normalizeParticipation(item))
    : ([] as ParticipationHistoryItem[]);
}
