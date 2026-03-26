import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/button';
import { Input } from '../components/input';
import { Label } from '../components/label';
import { Zap, Users } from 'lucide-react';
import { joinSession, getSessionByCode } from '../api/sessions';
import {
  setPlayerSessionId as storePlayerSessionIdForRoom,
  setSessionId as storeSessionIdForRoom,
} from '../utils/session';
import { useSocket } from '../hooks/useSocket';
import { useSession } from '../hooks/useSession';

export function PlayerJoinPage() {
  const navigate = useNavigate();
  const { socket, connect } = useSocket();
  const { setSessionId: setSessionIdState, setPlayerSessionId: setPlayerSessionIdState, setRoomCode } = useSession();
  const [roomCode, setRoomCodeInput] = useState('');
  const [nickname, setNickname] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAuthenticatedPlayer =
    typeof localStorage !== "undefined" &&
    localStorage.getItem("auth_token") &&
    localStorage.getItem("auth_role") === "player";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const code = roomCode.toUpperCase();
      setRoomCode(code);
      try {
        localStorage.setItem("player_nickname", nickname);
      } catch {
        // ignore
      }
      const joinResult = await joinSession(code, nickname);
      const playerSessionId = joinResult.playerSessionId;
      if (playerSessionId) {
        storePlayerSessionIdForRoom(code, playerSessionId);
        setPlayerSessionIdState(playerSessionId);
      }
      const session = await getSessionByCode(code);
      if (session?.id) {
        storeSessionIdForRoom(code, session.id);
        setSessionIdState(session.id);
      }

      const handleRoomJoined = (payload: {
        sessionId?: string;
        playerSessionId?: string;
      }) => {
        if (
          payload?.sessionId === session?.id &&
          payload?.playerSessionId === playerSessionId
        ) {
          cleanupListeners();
          setIsSubmitting(false);
          if (session?.status === "active") {
            navigate(`/player/quiz/${code}`);
            return;
          }

          if (session?.status === "finished") {
            navigate(`/leaderboard/${code}`);
            return;
          }

          navigate(`/player/lobby/${code}`);
        }
      };

      const handleSocketError = (payload: { message?: string }) => {
        cleanupListeners();
        setError(payload?.message || 'Failed to join room.');
        setIsSubmitting(false);
      };

      const joinTimeout = window.setTimeout(() => {
        cleanupListeners();
        setError("Join request timed out. Please try again.");
        setIsSubmitting(false);
      }, 5000);

      const cleanupListeners = () => {
        window.clearTimeout(joinTimeout);
        socket.off("room_joined", handleRoomJoined);
        socket.off("error", handleSocketError);
      };

      socket.on("room_joined", handleRoomJoined);
      socket.on("error", handleSocketError);
      connect();
      socket.emit("join_room", {
        roomCode: code,
        sessionId: session?.id,
        playerSessionId: playerSessionId || undefined,
        nickname,
      });
    } catch (err) {
      setError('Failed to join room. Please check the code.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-50 to-pink-100">
      <div className="w-full max-w-lg px-6">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-[var(--quiz-blue)] to-[var(--quiz-purple)] mb-6 shadow-2xl">
            <Zap className="w-10 h-10 text-white" fill="white" />
          </div>
          <h1 className="text-5xl font-bold bg-gradient-to-r from-[var(--quiz-blue)] to-[var(--quiz-purple)] bg-clip-text text-transparent mb-2">
            Join Quiz
          </h1>
          <p className="text-gray-600 text-lg">Enter the room code to start playing!</p>
        </div>

        {/* Join Form */}
        <div className="bg-white rounded-3xl shadow-2xl p-8 border-4 border-transparent hover:border-[var(--quiz-blue)] transition-all">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="roomCode" className="text-lg">Room Code</Label>
              <Input
                id="roomCode"
                type="text"
                placeholder="ABC123"
                value={roomCode}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                className="h-16 rounded-2xl border-4 focus:border-[var(--quiz-blue)] transition-colors text-center text-3xl font-bold tracking-widest uppercase"
                maxLength={6}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nickname" className="text-lg">Your Nickname</Label>
              <div className="relative">
                <Users className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="nickname"
                  type="text"
                  placeholder="Enter your name"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="h-14 rounded-2xl border-4 focus:border-[var(--quiz-blue)] transition-colors pl-12 text-lg"
                  maxLength={20}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-600 text-center">{error}</div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-16 rounded-2xl bg-gradient-to-r from-[var(--quiz-blue)] to-[var(--quiz-purple)] hover:opacity-90 transition-opacity text-white text-xl shadow-lg"
            >
              {isSubmitting ? 'Joining...' : 'Join Game'}
            </Button>
          </form>

          <div className="mt-6 p-4 bg-blue-50 rounded-2xl">
            <p className="text-sm text-gray-600 text-center">
              💡 Ask the quiz host for the room code
            </p>
          </div>
        </div>

        {/* Fun Decorative Elements */}
        <div className="mt-8 flex justify-center gap-4">
          <div className="w-4 h-4 rounded-full bg-[var(--quiz-purple)] animate-pulse"></div>
          <div className="w-4 h-4 rounded-full bg-[var(--quiz-pink)] animate-pulse" style={{ animationDelay: '0.2s' }}></div>
          <div className="w-4 h-4 rounded-full bg-[var(--quiz-blue)] animate-pulse" style={{ animationDelay: '0.4s' }}></div>
        </div>
        {isAuthenticatedPlayer && (
          <div className="mt-6 text-center">
            <Button
              variant="outline"
              onClick={() => navigate("/player/dashboard")}
              className="rounded-xl"
            >
              Open My History
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
