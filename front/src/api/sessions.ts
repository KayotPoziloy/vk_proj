import { api } from "./client";
import {
  normalizeLeaderboardPlayer,
  normalizeQuestion,
  normalizeSession,
  type LeaderboardPlayer,
  type Question,
  type Session,
} from "./normalizers";

export type { LeaderboardPlayer, Question, Session } from "./normalizers";

export type CreateSessionResult = Session;

export type JoinSessionResult = {
  playerSessionId: string;
};

export type OrganizerSessionHistoryItem = {
  id: string;
  roomCode?: string;
  status?: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  quizId?: string;
  quizTitle?: string;
  participantsCount?: number;
  winner?: {
    nickname?: string;
    score?: number;
  } | null;
  topPlayers?: Array<{
    rank: number;
    nickname?: string;
    score?: number;
  }>;
};

export async function createSession(quizId: string): Promise<CreateSessionResult> {
  const { data } = await api.post<{ session?: unknown }>("/sessions/create", {
    quizId,
  });
  return normalizeSession(data?.session as any);
}

export async function joinSession(
  roomCode: string,
  nickname: string,
): Promise<JoinSessionResult> {
  const { data } = await api.post<{ playerSessionId?: string }>(
    "/sessions/join",
    { roomCode, nickname },
  );
  return {
    playerSessionId: data?.playerSessionId
      ? String(data.playerSessionId)
      : "",
  };
}

export async function startSession(sessionId: string) {
  await api.post("/sessions/start", { sessionId });
}

export async function nextQuestion(sessionId: string) {
  await api.post("/sessions/next-question", { sessionId });
}

export async function endSession(sessionId: string) {
  await api.post("/sessions/end", { sessionId });
}

export async function getLeaderboard(sessionId: string) {
  const { data } = await api.get<{ players?: unknown[] }>(
    `/sessions/${sessionId}/leaderboard`,
  );
  return Array.isArray(data?.players)
    ? data.players.map((player) => normalizeLeaderboardPlayer(player as any))
    : ([] as LeaderboardPlayer[]);
}

export async function getCurrentQuestion(sessionId: string) {
  const { data } = await api.get<{ question?: unknown | null }>(
    `/sessions/${sessionId}/current-question`,
  );
  return data?.question ? normalizeQuestion(data.question as any) : (null as Question | null);
}

export async function getSession(sessionId: string) {
  const { data } = await api.get<{ session?: unknown }>(`/sessions/${sessionId}`);
  return normalizeSession(data?.session as any);
}

export async function getSessionByCode(roomCode: string) {
  const { data } = await api.get<{ session?: unknown }>(
    `/sessions/code/${roomCode}`,
  );
  return normalizeSession(data?.session as any);
}

function normalizeOrganizerSessionHistoryItem(raw: any): OrganizerSessionHistoryItem {
  return {
    id: String(raw?.id ?? ""),
    roomCode: raw?.room_code,
    status: raw?.status,
    startedAt: raw?.started_at,
    finishedAt: raw?.finished_at,
    quizId: raw?.quiz_id,
    quizTitle: raw?.quiz_title,
    participantsCount:
      typeof raw?.participants_count === "number"
        ? raw.participants_count
        : Number(raw?.participants_count ?? 0),
    winner: raw?.winner
      ? {
          nickname: raw.winner.nickname,
          score:
            typeof raw.winner.score === "number"
              ? raw.winner.score
              : Number(raw.winner.score ?? 0),
        }
      : null,
    topPlayers: Array.isArray(raw?.top_players)
      ? raw.top_players.map((player: any) => ({
          rank: Number(player?.rank ?? 0),
          nickname: player?.nickname,
          score:
            typeof player?.score === "number"
              ? player.score
              : Number(player?.score ?? 0),
        }))
      : [],
  };
}

export async function getOrganizerSessionHistory() {
  const { data } = await api.get<{ sessions?: unknown[] }>(
    "/sessions/organizer/history",
  );

  return Array.isArray(data?.sessions)
    ? data.sessions.map((session) => normalizeOrganizerSessionHistoryItem(session))
    : ([] as OrganizerSessionHistoryItem[]);
}
