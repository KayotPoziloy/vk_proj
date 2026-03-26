import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Progress } from '../components/progress';
import { Clock, Users, ChevronRight, Zap } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { endSession, getSessionByCode, getCurrentQuestion } from '../api/sessions';
import type { Question } from '../api/sessions';
import { setSessionId as storeSessionIdForRoom } from '../utils/session';
import { useSocket } from '../hooks/useSocket';
import { useSession } from '../hooks/useSession';

interface AnswerStat {
  id: string;
  answer: string;
  count: number;
  percentage: number;
  color: string;
}

const ANSWER_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];

function buildAnswerStats(question: Question | null | undefined): AnswerStat[] {
  return (question?.answers ?? []).map((answer, idx) => ({
    id: String(answer.id ?? idx),
    answer: answer.text ?? `Option ${idx + 1}`,
    count: Number(answer.count ?? 0),
    percentage: Number(answer.percentage ?? 0),
    color: answer.color ?? ANSWER_COLORS[idx % ANSWER_COLORS.length],
  }));
}

function applyQuestionState(
  question: Question | null | undefined,
  setCurrentQuestion: (question: Question | null) => void,
  setCurrentIndex: (value: number | null) => void,
  setTotalQuestions: (value: number | null) => void,
  setAnswerStats: (stats: AnswerStat[]) => void,
  setTotalResponses: (value: number) => void,
) {
  setCurrentQuestion(question ?? null);
  setCurrentIndex(question?.index ?? null);
  setTotalQuestions(question?.total ?? null);
  const stats = buildAnswerStats(question);
  setAnswerStats(stats);
  setTotalResponses(stats.reduce((sum, stat) => sum + stat.count, 0));
}

export function LiveQuizPage() {
  const navigate = useNavigate();
  const { roomCode } = useParams();
  const { socket, connect } = useSocket();
  const {
    sessionId,
    currentQuestion,
    setSessionId: setSessionIdState,
    setRoomCode,
    setCurrentQuestion,
  } = useSession();
  const [timeLeft, setTimeLeft] = useState(30);
  const [questionTimer, setQuestionTimer] = useState(30);
  const [totalQuestions, setTotalQuestions] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [answerStats, setAnswerStats] = useState<AnswerStat[]>([]);
  const [totalResponses, setTotalResponses] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    setRoomCode(roomCode);
    const loadSession = async () => {
      try {
        const session = await getSessionByCode(roomCode);
        if (session?.id) {
          setSessionIdState(session.id);
          storeSessionIdForRoom(roomCode, session.id);
        }
      } catch (err) {
        setError('Failed to load session.');
      }
    };
    loadSession();
  }, [roomCode, setRoomCode, setSessionIdState]);

  useEffect(() => {
    if (!roomCode) return;
    connect();
  }, [roomCode, connect]);

  useEffect(() => {
    if (!roomCode) return;
    const handleNewQuestion = (payload: any) => {
      const nextQuestion = (payload?.question ?? payload) as Question | null;
      applyQuestionState(
        nextQuestion,
        setCurrentQuestion,
        setCurrentIndex,
        setTotalQuestions,
        setAnswerStats,
        setTotalResponses,
      );
      setIsLoading(false);
      const nextTimer = Number(nextQuestion?.timer ?? payload?.timer ?? 30);
      setQuestionTimer(nextTimer);
      setTimeLeft(nextTimer);
      setError(null);
    };
    const handleAnswerStats = (payload: any) => {
      if (!currentQuestion?.id || payload?.questionId !== currentQuestion.id) {
        return;
      }
      const stats = (payload?.answers ?? []).map((answer: any, idx: number) => ({
        id: String(answer.id ?? idx),
        answer: answer.text ?? `Option ${idx + 1}`,
        count: Number(answer.count ?? 0),
        percentage: Number(answer.percentage ?? 0),
        color: answer.color ?? ANSWER_COLORS[idx % ANSWER_COLORS.length],
      }));
      setAnswerStats(stats);
      setTotalResponses(Number(payload?.totalResponses ?? stats.reduce((sum: number, stat: AnswerStat) => sum + stat.count, 0)));
    };
    const handleFinished = () => {
      navigate(`/leaderboard/${roomCode}`);
    };
    socket.on("new_question", handleNewQuestion);
    socket.on("answer_stats", handleAnswerStats);
    socket.on("quiz_finished", handleFinished);
    return () => {
      socket.off("new_question", handleNewQuestion);
      socket.off("answer_stats", handleAnswerStats);
      socket.off("quiz_finished", handleFinished);
    };
  }, [roomCode, socket, currentQuestion?.id, navigate, setCurrentQuestion]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;

    const load = async () => {
      try {
        const question = await getCurrentQuestion(sessionId);
        if (!active) return;
        applyQuestionState(
          question,
          setCurrentQuestion,
          setCurrentIndex,
          setTotalQuestions,
          setAnswerStats,
          setTotalResponses,
        );
        const nextTimer = Number(question?.timer ?? 30);
        setQuestionTimer(nextTimer);
        setTimeLeft((prev) => (prev > nextTimer ? nextTimer : prev));
      } catch (err) {
        if (active) setError('Failed to load question.');
      }
    };

    load();
    const interval = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sessionId]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const handleNextQuestion = async () => {
    if (!sessionId) return;
    try {
      if (totalQuestions && currentIndex && currentIndex >= totalQuestions) {
        if (socket.connected) {
          socket.emit("end_quiz", { sessionId });
          navigate(`/leaderboard/${roomCode}`);
        } else {
          await endSession(sessionId);
          navigate(`/leaderboard/${roomCode}`);
        }
        return;
      }
      socket.emit("next_question", {
        roomCode,
        sessionId,
      });
      setTimeLeft(questionTimer);
    } catch (err) {
      setError('Failed to load next question.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--quiz-bg)]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)]">
                <Zap className="w-5 h-5 text-white" fill="white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Live Quiz</h1>
                <p className="text-sm text-gray-500">Room: {roomCode}</p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[var(--quiz-purple)]" />
                <span className="font-semibold">{totalResponses} responses</span>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-600">Question</div>
                <div className="font-bold text-lg">
                  {currentIndex ?? '-'} / {totalQuestions ?? '-'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        {error && (
          <div className="mb-6 text-sm text-red-600">{error}</div>
        )}
        {isLoading && (
          <div className="mb-6 text-sm text-gray-600">Loading question...</div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Question and Timer */}
          <div className="lg:col-span-2 space-y-6">
            {/* Timer */}
            <Card className="p-6 rounded-2xl border-2 border-gray-200 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[var(--quiz-purple)]" />
                  <span className="font-bold text-xl">{timeLeft}s</span>
                </div>
                <span className="text-sm text-gray-600">Time Remaining</span>
              </div>
              <Progress
                value={questionTimer > 0 ? (timeLeft / questionTimer) * 100 : 0}
                className="h-4"
              />
            </Card>

            {/* Current Question */}
            <Card className="p-8 rounded-2xl border-4 border-[var(--quiz-purple)] shadow-xl bg-gradient-to-br from-purple-50 to-pink-50">
              <div className="mb-4">
                <span className="inline-block px-4 py-1 rounded-full bg-[var(--quiz-purple)] text-white text-sm font-semibold">
                  Current Question
                </span>
              </div>
              {currentQuestion?.imageUrl && (
                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <img
                    src={currentQuestion.imageUrl}
                    alt={currentQuestion.text ?? 'Question image'}
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              )}
              <h2 className="text-3xl font-bold text-gray-900 mb-6">
                {currentQuestion?.text ?? 'Waiting for question...'}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {answerStats.map((stat) => (
                  <div
                    key={stat.id}
                    className="p-4 rounded-xl bg-white border-2 border-gray-200"
                    style={{ borderColor: stat.color + '40' }}
                  >
                    <div
                      className="w-3 h-3 rounded-full mb-2"
                      style={{ backgroundColor: stat.color }}
                    ></div>
                    <p className="font-semibold text-gray-900">{stat.answer}</p>
                  </div>
                ))}
              </div>
            </Card>

            {/* Answer Statistics Chart */}
            <Card className="p-6 rounded-2xl border-2 border-gray-200 shadow-lg">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Real-time Responses</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={answerStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="answer" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '2px solid #e5e7eb',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {answerStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          {/* Right Column - Stats and Controls */}
          <div className="space-y-6">
            {/* Response Stats */}
            <Card className="p-6 rounded-2xl border-2 border-gray-200 shadow-lg">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Response Breakdown</h3>
              <div className="space-y-3">
                {answerStats.map((stat) => (
                  <div key={stat.answer} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: stat.color }}
                        ></div>
                        <span className="text-sm font-medium text-gray-700">
                          {stat.answer}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-gray-900">
                        {stat.count} ({stat.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${stat.percentage}%`,
                          backgroundColor: stat.color,
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Correct Answer */}
            <Card className="p-6 rounded-2xl border-2 border-green-500 shadow-lg bg-green-50">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Correct Answer</h3>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                <span className="text-xl font-bold text-gray-900">
                  {currentQuestion?.correctAnswer ?? '—'}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-2">
                {answerStats.find((a) => a.answer === currentQuestion?.correctAnswer)?.count ?? 0} responses matched it.
              </p>
            </Card>

            {/* Next Question Button */}
            <Button
              onClick={handleNextQuestion}
              className="w-full h-14 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white"
            >
              {totalQuestions && currentIndex && currentIndex >= totalQuestions ? 'Show Leaderboard' : 'Next Question'}
              <ChevronRight className="w-5 h-5 ml-2" />
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
