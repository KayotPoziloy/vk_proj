import { createContext, useCallback, useContext, useMemo, useState } from "react";

type SessionContextValue = {
  sessionId: string | null;
  playerSessionId: string | null;
  roomCode: string | null;
  currentQuestion: any | null;
  leaderboard: any[] | null;
  setSessionId: (id: string | null) => void;
  setPlayerSessionId: (id: string | null) => void;
  setRoomCode: (code: string | null) => void;
  setCurrentQuestion: (question: any | null) => void;
  setLeaderboard: (rows: any[] | null) => void;
  resetSession: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessionId, setSessionIdState] = useState<string | null>(null);
  const [playerSessionId, setPlayerSessionIdState] = useState<string | null>(null);
  const [roomCode, setRoomCodeState] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<any | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[] | null>(null);

  const setSessionId = useCallback((id: string | null) => {
    setSessionIdState(id);
  }, []);

  const setPlayerSessionId = useCallback((id: string | null) => {
    setPlayerSessionIdState(id);
  }, []);

  const setRoomCode = useCallback((code: string | null) => {
    setRoomCodeState(code);
    try {
      if (code) {
        localStorage.setItem("current_room_code", code);
      } else {
        localStorage.removeItem("current_room_code");
      }
    } catch {
      // ignore
    }
  }, []);

  const resetSession = useCallback(() => {
    setSessionIdState(null);
    setPlayerSessionIdState(null);
    setRoomCodeState(null);
    setCurrentQuestion(null);
    setLeaderboard(null);
    try {
      localStorage.removeItem("current_room_code");
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(
    () => ({
      sessionId,
      playerSessionId,
      roomCode,
      currentQuestion,
      leaderboard,
      setSessionId,
      setPlayerSessionId,
      setRoomCode,
      setCurrentQuestion,
      setLeaderboard,
      resetSession,
    }),
    [sessionId, playerSessionId, roomCode, currentQuestion, leaderboard],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return ctx;
}
