import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Trophy, Medal, Star, Home, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { getLeaderboard, getSessionByCode } from '../api/sessions';
import { useSocket } from '../hooks/useSocket';
import { useSession } from '../hooks/useSession';

interface Player {
  id: string;
  nickname: string;
  score: number;
  correctAnswers: number;
  rank: number;
}

export function LeaderboardPage() {
  const navigate = useNavigate();
  const { roomCode } = useParams();
  const { socket, connect } = useSocket();
  const { leaderboard, setLeaderboard, setRoomCode } = useSession();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mapLeaderboardRows = (rows: any[]) =>
    rows.map((p: any, idx: number) => ({
      id: String(p.id ?? p.userId ?? idx),
      nickname: p.nickname ?? p.name ?? 'Player',
      score: Number(p.score ?? 0),
      correctAnswers: Number(
        p.correctAnswers ?? p.correct ?? Math.floor(Number(p.score ?? 0) / 100),
      ),
      rank: Number(p.rank ?? idx + 1),
    }));

  // Fire confetti on mount
  useEffect(() => {
    if (!roomCode) return;
    let active = true;

    setRoomCode(roomCode);
    const load = async () => {
      setIsLoading(true);
      try {
        const session = await getSessionByCode(roomCode);
        if (!session?.id) {
          if (active) {
            setError('Failed to load leaderboard.');
            setIsLoading(false);
          }
          return;
        }
        if (!active) return;
        setSessionId(session.id);
        const data = await getLeaderboard(session.id);
        if (!active) return;
        const rows = Array.isArray(data) ? data : data?.players ?? [];
        setLeaderboard(mapLeaderboardRows(rows));
        setIsLoading(false);
      } catch (err) {
        if (active) setError('Failed to load leaderboard.');
        if (active) setIsLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [roomCode, setLeaderboard, setRoomCode]);

  useEffect(() => {
    if (!roomCode || !sessionId) return;
    connect();
    const handleUpdate = (payload: any) => {
      const rows = Array.isArray(payload) ? payload : payload?.players ?? [];
      setLeaderboard(mapLeaderboardRows(rows));
      setIsLoading(false);
    };
    socket.on("leaderboard_update", handleUpdate);
    return () => {
      socket.off("leaderboard_update", handleUpdate);
    };
  }, [roomCode, sessionId, socket, connect, setLeaderboard]);

  useEffect(() => {
    const duration = 3000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#7C3AED', '#EC4899', '#3B82F6', '#10B981'],
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#7C3AED', '#EC4899', '#3B82F6', '#10B981'],
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };

    if ((leaderboard || []).length > 0) frame();
  }, [leaderboard?.length]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="w-6 h-6 text-yellow-500" fill="currentColor" />;
      case 2:
        return <Medal className="w-6 h-6 text-gray-400" />;
      case 3:
        return <Medal className="w-6 h-6 text-amber-600" />;
      default:
        return <span className="text-xl font-bold text-gray-600">{rank}</span>;
    }
  };

  const getRankColor = (rank: number) => {
    switch (rank) {
      case 1:
        return 'from-yellow-400 to-yellow-600';
      case 2:
        return 'from-gray-300 to-gray-500';
      case 3:
        return 'from-amber-500 to-amber-700';
      default:
        return 'from-purple-500 to-pink-500';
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
          <Button
            variant="outline"
            onClick={() => navigate('/organizer/dashboard')}
            className="rounded-xl"
          >
            <Home className="w-4 h-4 mr-2" />
            Home
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-10">
        {/* Title */}
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 mb-4 shadow-2xl">
            <Trophy className="w-10 h-10 text-white" fill="white" />
          </div>
          <h2 className="text-5xl font-bold text-gray-900 mb-2">Final Results!</h2>
          <p className="text-gray-600 text-lg">Room: {roomCode}</p>
        </motion.div>

        {/* Top 3 Podium */}
        <div className="grid grid-cols-3 gap-4 mb-10 max-w-3xl mx-auto">
          {/* 2nd Place */}
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-col items-center"
          >
            <Card className="w-full p-4 rounded-2xl border-4 border-gray-300 bg-gradient-to-br from-gray-100 to-gray-200 shadow-lg mb-2">
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--quiz-blue)] to-[var(--quiz-purple)] flex items-center justify-center text-white font-bold text-2xl mb-2">
                  {(leaderboard || [])[1]?.nickname[0].toUpperCase()}
                </div>
                <p className="font-bold text-gray-900 text-lg truncate w-full text-center">
                  {(leaderboard || [])[1]?.nickname}
                </p>
                <div className="flex items-center gap-1 mt-2">
                  <Medal className="w-5 h-5 text-gray-500" />
                  <span className="font-bold text-2xl text-gray-900">
                    {(leaderboard || [])[1]?.score}
                  </span>
                </div>
              </div>
            </Card>
            <div className="w-full h-20 bg-gradient-to-br from-gray-300 to-gray-400 rounded-t-xl flex items-center justify-center shadow-lg">
              <span className="text-3xl font-bold text-white">2</span>
            </div>
          </motion.div>

          {/* 1st Place */}
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="flex flex-col items-center -mt-6"
          >
            <Card className="w-full p-4 rounded-2xl border-4 border-yellow-400 bg-gradient-to-br from-yellow-100 to-yellow-200 shadow-2xl mb-2">
              <div className="flex flex-col items-center">
                <div className="relative mb-2">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center text-white font-bold text-3xl">
                    {(leaderboard || [])[0]?.nickname[0].toUpperCase()}
                  </div>
                  <div className="absolute -top-2 -right-2">
                    <Star className="w-8 h-8 text-yellow-500" fill="currentColor" />
                  </div>
                </div>
                <p className="font-bold text-gray-900 text-xl truncate w-full text-center">
                  {(leaderboard || [])[0]?.nickname}
                </p>
                <div className="flex items-center gap-1 mt-2">
                  <Trophy className="w-6 h-6 text-yellow-600" fill="currentColor" />
                  <span className="font-bold text-3xl text-gray-900">
                    {(leaderboard || [])[0]?.score}
                  </span>
                </div>
              </div>
            </Card>
            <div className="w-full h-32 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-t-xl flex items-center justify-center shadow-2xl">
              <span className="text-4xl font-bold text-white">1</span>
            </div>
          </motion.div>

          {/* 3rd Place */}
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col items-center"
          >
            <Card className="w-full p-4 rounded-2xl border-4 border-amber-600 bg-gradient-to-br from-amber-100 to-amber-200 shadow-lg mb-2">
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--quiz-orange)] to-amber-600 flex items-center justify-center text-white font-bold text-2xl mb-2">
                  {(leaderboard || [])[2]?.nickname[0].toUpperCase()}
                </div>
                <p className="font-bold text-gray-900 text-lg truncate w-full text-center">
                  {(leaderboard || [])[2]?.nickname}
                </p>
                <div className="flex items-center gap-1 mt-2">
                  <Medal className="w-5 h-5 text-amber-700" />
                  <span className="font-bold text-2xl text-gray-900">
                    {(leaderboard || [])[2]?.score}
                  </span>
                </div>
              </div>
            </Card>
            <div className="w-full h-16 bg-gradient-to-br from-amber-500 to-amber-700 rounded-t-xl flex items-center justify-center shadow-lg">
              <span className="text-3xl font-bold text-white">3</span>
            </div>
          </motion.div>
        </div>

        {/* Full Leaderboard */}
        <Card className="p-6 rounded-2xl border-2 border-gray-200 shadow-xl bg-white">
          <h3 className="text-2xl font-bold text-gray-900 mb-6">All Players</h3>
          {error && (
            <div className="mb-4 text-sm text-red-600">{error}</div>
          )}
          {isLoading ? (
            <div className="text-sm text-gray-600">Loading leaderboard...</div>
          ) : (leaderboard || []).length === 0 ? (
            <div className="text-sm text-gray-600">No players yet.</div>
          ) : (
            <div className="space-y-3">
              {(leaderboard || []).map((player, index) => (
                <motion.div
                  key={player.id}
                  initial={{ x: -50, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className={`
                    flex items-center gap-4 p-4 rounded-xl transition-all
                    ${
                      player.rank <= 3
                        ? 'bg-gradient-to-r ' + getRankColor(player.rank) + ' text-white shadow-lg'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }
                  `}
                >
                  <div className="flex items-center justify-center w-12 h-12">
                    {getRankIcon(player.rank)}
                  </div>
                  <div
                    className={`
                      w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl
                      ${
                        player.rank <= 3
                          ? 'bg-white/20'
                          : 'bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)]'
                      }
                      ${player.rank <= 3 ? '' : 'text-white'}
                    `}
                  >
                    {player.nickname[0].toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <p className={`font-bold text-lg ${player.rank <= 3 ? '' : 'text-gray-900'}`}>
                      {player.nickname}
                    </p>
                    <p className={`text-sm ${player.rank <= 3 ? 'text-white/80' : 'text-gray-600'}`}>
                      {player.correctAnswers} correct answers
                    </p>
                  </div>
                  <div className={`text-right ${player.rank <= 3 ? '' : 'text-gray-900'}`}>
                    <p className="font-bold text-2xl">{player.score}</p>
                    <p className={`text-sm ${player.rank <= 3 ? 'text-white/80' : 'text-gray-600'}`}>
                      points
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-4 mt-8">
          <Button
            onClick={() => navigate('/organizer/dashboard')}
            className="flex-1 h-14 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white"
          >
            Back to Dashboard
          </Button>
        </div>
      </main>
    </div>
  );
}
