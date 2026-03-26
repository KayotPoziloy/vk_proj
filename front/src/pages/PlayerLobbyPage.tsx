import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Card } from "../components/card";
import { Button } from "../components/button";
import { Clock3, Users, Zap } from "lucide-react";
import { getSessionByCode } from "../api/sessions";
import { useSocket } from "../hooks/useSocket";
import { useSession } from "../hooks/useSession";
import {
  setSessionId as storeSessionIdForRoom,
  getSessionId as getStoredSessionId,
} from "../utils/session";

interface PlayerItem {
  id: string;
  nickname: string;
}

export function PlayerLobbyPage() {
  const navigate = useNavigate();
  const { roomCode } = useParams();
  const { socket, connect } = useSocket();
  const { setRoomCode, setSessionId: setSessionIdState } = useSession();
  const [quizTitle, setQuizTitle] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [rules, setRules] = useState<string | null>(null);
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    setRoomCode(roomCode);

    const hydrateSession = async () => {
      try {
        const session = await getSessionByCode(roomCode);
        if (session?.id) {
          setSessionIdState(session.id);
          storeSessionIdForRoom(roomCode, session.id);
        }
      } catch {
        // ignore here, the polling effect below will surface errors
      }
    };

    const storedSessionId = getStoredSessionId(roomCode);
    if (!storedSessionId) {
      hydrateSession();
    }
  }, [roomCode, setRoomCode, setSessionIdState]);

  useEffect(() => {
    if (!roomCode) return;
    let active = true;

    const load = async () => {
      try {
        const session = await getSessionByCode(roomCode);
        if (!active) return;

        if (session?.id) {
          setSessionIdState(session.id);
          storeSessionIdForRoom(roomCode, session.id);
        }

        setQuizTitle(session?.quizTitle ?? null);
        setCategory(session?.category ?? null);
        setRules(session?.rules ?? null);
        setPlayers(
          (session?.players ?? []).map((player: any, index: number) => ({
            id: String(player?.id ?? `${player?.nickname ?? "player"}-${index}`),
            nickname: player?.nickname ?? "Player",
          })),
        );

        if (session?.status === "active") {
          navigate(`/player/quiz/${roomCode}`);
          return;
        }

        if (session?.status === "finished") {
          navigate(`/leaderboard/${roomCode}`);
          return;
        }

        setError(null);
      } catch {
        if (!active) return;
        setError("Failed to load lobby.");
      }
    };

    load();
    const interval = window.setInterval(load, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [roomCode, navigate, setSessionIdState]);

  useEffect(() => {
    if (!roomCode) return;
    connect();

    const handleStarted = () => {
      navigate(`/player/quiz/${roomCode}`);
    };

    socket.on("quiz_started", handleStarted);
    return () => {
      socket.off("quiz_started", handleStarted);
    };
  }, [roomCode, socket, connect, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-purple-50 to-pink-100">
      <header className="bg-white/80 border-b border-gray-200 shadow-sm backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--quiz-blue)] to-[var(--quiz-purple)]">
            <Zap className="h-5 w-5 text-white" fill="white" />
          </div>
          <h1 className="bg-gradient-to-r from-[var(--quiz-blue)] to-[var(--quiz-purple)] bg-clip-text text-2xl font-bold text-transparent">
            QuizMaster
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-8 text-center">
          <h2 className="text-4xl font-bold text-gray-900">Waiting for Quiz Start</h2>
          <p className="mt-3 text-lg text-gray-600">
            The host will start the quiz soon. Stay on this screen.
          </p>
        </div>

        {error ? (
          <Card className="rounded-2xl border-2 border-red-200 bg-white p-6 text-red-600">
            {error}
          </Card>
        ) : null}

        <Card className="mb-6 rounded-3xl border-2 border-gray-200 bg-white p-8 shadow-xl">
          <div className="flex items-center gap-3">
            <Clock3 className="h-6 w-6 text-[var(--quiz-blue)]" />
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                Quiz
              </p>
              <h3 className="text-3xl font-bold text-gray-900">
                {quizTitle || "Quiz Lobby"}
              </h3>
            </div>
          </div>

          {category ? (
            <div className="mt-5">
              <span className="rounded-full bg-purple-50 px-4 py-2 text-sm font-semibold text-[var(--quiz-purple)]">
                Category: {category}
              </span>
            </div>
          ) : null}

          {rules ? (
            <div className="mt-6">
              <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                Rules
              </p>
              <p className="mt-2 whitespace-pre-line text-gray-700">{rules}</p>
            </div>
          ) : (
            <div className="mt-6 text-gray-500">No special rules for this quiz.</div>
          )}
        </Card>

        <Card className="rounded-2xl border-2 border-gray-200 bg-white p-6 shadow-lg">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--quiz-purple)]" />
            <h4 className="text-xl font-bold text-gray-900">
              Players in Room ({players.length})
            </h4>
          </div>

          {players.length === 0 ? (
            <p className="text-gray-500">No players connected yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {players.map((player) => (
                <div
                  key={player.id}
                  className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 px-4 py-3 text-gray-900"
                >
                  {player.nickname}
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="mt-8 text-center">
          <Button
            variant="outline"
            onClick={() => navigate("/player/join")}
            className="rounded-xl"
          >
            Back to Join
          </Button>
        </div>
      </main>
    </div>
  );
}
