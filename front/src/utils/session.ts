const SESSION_KEY_PREFIX = "session_id:";
const PLAYER_SESSION_KEY_PREFIX = "player_session_id:";
const SUBMITTED_QUESTION_KEY_PREFIX = "submitted_question:";
const QUESTION_TIMER_STATE_KEY_PREFIX = "question_timer_state:";

export function getSessionId(roomCode: string): string | null {
  try {
    return localStorage.getItem(`${SESSION_KEY_PREFIX}${roomCode}`);
  } catch {
    return null;
  }
}

export function setSessionId(roomCode: string, sessionId: string) {
  try {
    localStorage.setItem(`${SESSION_KEY_PREFIX}${roomCode}`, sessionId);
  } catch {
    // ignore
  }
}

export function getPlayerSessionId(roomCode: string): string | null {
  try {
    return localStorage.getItem(`${PLAYER_SESSION_KEY_PREFIX}${roomCode}`);
  } catch {
    return null;
  }
}

export function setPlayerSessionId(roomCode: string, playerSessionId: string) {
  try {
    localStorage.setItem(
      `${PLAYER_SESSION_KEY_PREFIX}${roomCode}`,
      playerSessionId,
    );
  } catch {
    // ignore
  }
}

export function clearSessionId(roomCode: string) {
  try {
    localStorage.removeItem(`${SESSION_KEY_PREFIX}${roomCode}`);
    localStorage.removeItem(`${PLAYER_SESSION_KEY_PREFIX}${roomCode}`);
    localStorage.removeItem(`${SUBMITTED_QUESTION_KEY_PREFIX}${roomCode}`);
    localStorage.removeItem(`${QUESTION_TIMER_STATE_KEY_PREFIX}${roomCode}`);
  } catch {
    // ignore
  }
}

export const clearRoomSessionState = clearSessionId;

export function getSubmittedQuestionId(roomCode: string): string | null {
  try {
    return localStorage.getItem(`${SUBMITTED_QUESTION_KEY_PREFIX}${roomCode}`);
  } catch {
    return null;
  }
}

export function setSubmittedQuestionId(roomCode: string, questionId: string | null) {
  try {
    const key = `${SUBMITTED_QUESTION_KEY_PREFIX}${roomCode}`;
    if (questionId) {
      localStorage.setItem(key, questionId);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

type QuestionTimerState = {
  questionId: string;
  expiresAt: number;
};

export function getQuestionTimerState(roomCode: string): QuestionTimerState | null {
  try {
    const raw = localStorage.getItem(`${QUESTION_TIMER_STATE_KEY_PREFIX}${roomCode}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.questionId !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setQuestionTimerState(
  roomCode: string,
  state: QuestionTimerState | null,
) {
  try {
    const key = `${QUESTION_TIMER_STATE_KEY_PREFIX}${roomCode}`;
    if (!state) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // ignore
  }
}
