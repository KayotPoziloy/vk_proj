import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Users, Play, Copy, Check, Zap } from 'lucide-react';
import { getSessionByCode, startSession } from '../api/sessions';
import { setSessionId as storeSessionIdForRoom } from '../utils/session';
import { useSocket } from '../hooks/useSocket';
import { useSession } from '../hooks/useSession';

interface Player {
  id: string;
  nickname: string;
  joinedAt: string;
}

interface SessionMeta {
  quizTitle?: string | null;
  category?: string | null;
  rules?: string | null;
}

export function LobbyPage() {
  const navigate = useNavigate();
  const { roomCode } = useParams();
  const { socket, connect } = useSocket();
  const { sessionId, setSessionId: setSessionIdState, setRoomCode } = useSession();
  const [copied, setCopied] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [sessionMeta, setSessionMeta] = useState<SessionMeta>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    let active = true;

    setRoomCode(roomCode);
    const load = async () => {
      try {
        const session = await getSessionByCode(roomCode);
        if (!active) return;
        if (session?.id) {
          setSessionIdState(session.id);
          storeSessionIdForRoom(roomCode, session.id);
        }
        setSessionMeta({
          quizTitle: session?.quizTitle,
          category: session?.category,
          rules: session?.rules,
        });
        const rawPlayers = session?.players || [];
        setPlayers(
          rawPlayers.map((p: any) => ({
            id: String(p.id ?? p.userId ?? p.nickname ?? Math.random()),
            nickname: p.nickname ?? p.name ?? 'Player',
            joinedAt: p.joinedAt ?? new Date().toISOString(),
          })),
        );
      } catch (err) {
        if (active) setError('Failed to load session.');
      }
    };

    load();
    const interval = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [roomCode, setRoomCode, setSessionIdState]);

  useEffect(() => {
    if (!roomCode) return;
    connect();
    const handleStarted = (payload: any) => {
      const startedRoom = payload?.roomCode || payload?.code || roomCode;
      if (startedRoom === roomCode) {
        navigate(`/organizer/live-quiz/${roomCode}`);
      }
    };
    socket.on("quiz_started", handleStarted);
    return () => {
      socket.off("quiz_started", handleStarted);
    };
  }, [roomCode, socket, connect, navigate]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartQuiz = async () => {
    if (!sessionId) {
      setError('Session not ready.');
      return;
    }
    try {
      await startSession(sessionId);
      navigate(`/organizer/live-quiz/${roomCode}`);
    } catch (err) {
      setError('Failed to start quiz.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-100 via-pink-50 to-blue-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)]">
              <Zap className="w-5 h-5 text-white" fill="white" />
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] bg-clip-text text-transparent">
              QuizMaster
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="text-center mb-10">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">Waiting for Players...</h2>
          <p className="text-gray-600 text-lg">Share the room code with players to join</p>
        </div>

        {/* Room Code Display */}
        <Card className="p-8 rounded-3xl border-4 border-[var(--quiz-purple)] shadow-2xl mb-8 bg-white">
          <div className="text-center">
            <p className="text-gray-600 mb-2">Room Code</p>
            <div className="flex items-center justify-center gap-4">
              <div className="text-6xl font-bold tracking-widest bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] bg-clip-text text-transparent">
                {roomCode}
              </div>
              <Button
                onClick={handleCopyCode}
                className="h-12 w-12 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity"
              >
                {copied ? (
                  <Check className="w-5 h-5 text-white" />
                ) : (
                  <Copy className="w-5 h-5 text-white" />
                )}
              </Button>
            </div>
            <p className="text-sm text-gray-500 mt-4">
              Players can join at: <span className="font-semibold">quizmaster.app/join</span>
            </p>
          </div>
        </Card>

        {error && (
          <div className="mb-4 text-sm text-red-600 text-center">{error}</div>
        )}
        {(sessionMeta.quizTitle || sessionMeta.category || sessionMeta.rules) && (
          <Card className="mb-8 rounded-2xl border-2 border-gray-200 bg-white p-6 shadow-lg">
            <h3 className="text-xl font-bold text-gray-900">
              {sessionMeta.quizTitle || 'Quiz Details'}
            </h3>
            {sessionMeta.category ? (
              <div className="mt-3">
                <span className="rounded-full bg-purple-50 px-3 py-1 text-sm font-semibold text-[var(--quiz-purple)]">
                  Category: {sessionMeta.category}
                </span>
              </div>
            ) : null}
            {sessionMeta.rules ? (
              <div className="mt-4">
                <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                  Rules
                </p>
                <p className="mt-2 whitespace-pre-line text-gray-700">
                  {sessionMeta.rules}
                </p>
              </div>
            ) : null}
          </Card>
        )}
        {/* Players List */}
        <Card className="p-6 rounded-2xl border-2 border-gray-200 shadow-lg bg-white mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-[var(--quiz-purple)]" />
            <h3 className="text-xl font-bold text-gray-900">
              Connected Players ({players.length})
            </h3>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {players.map((player) => (
              <div
                key={player.id}
                className="p-4 rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 animate-in fade-in slide-in-from-bottom-4"
              >
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)] flex items-center justify-center text-white font-bold">
                    {player.nickname[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{player.nickname}</p>
                    <p className="text-xs text-gray-500">Just joined</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {players.length === 0 && (
            <div className="text-center py-12">
              <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No players yet. Waiting for players to join...</p>
            </div>
          )}
        </Card>

        {/* Start Quiz Button */}
        <Button
          onClick={handleStartQuiz}
          disabled={players.length === 0}
          className="w-full h-16 rounded-2xl bg-gradient-to-r from-[var(--quiz-green)] to-emerald-500 hover:opacity-90 transition-opacity text-white text-xl disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
        >
          <Play className="w-6 h-6 mr-3" fill="white" />
          Start Quiz
        </Button>

        {players.length === 0 && (
          <p className="text-center text-gray-500 mt-4 text-sm">
            At least 1 player must join to start the quiz
          </p>
        )}
      </main>
    </div>
  );
}
