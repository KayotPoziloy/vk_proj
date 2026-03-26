import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Plus, FileQuestion, LogOut, Zap, Trophy, Users, Radio } from 'lucide-react';
import { getQuizzes, type Quiz } from '../api/quizzes';
import { createSession, getOrganizerSessionHistory, getSession, type OrganizerSessionHistoryItem } from '../api/sessions';
import { clearAuthToken } from '../utils/auth';

export function OrganizerDashboard() {
  const navigate = useNavigate();
  
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [sessionHistory, setSessionHistory] = useState<OrganizerSessionHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [quizData, historyData] = await Promise.all([
          getQuizzes(),
          getOrganizerSessionHistory(),
        ]);
        setQuizzes(quizData || []);
        setSessionHistory(historyData || []);
      } catch (err) {
        setError('Failed to load quizzes.');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const handleLogout = () => {
    clearAuthToken();
    navigate('/');
  };

  const handleCreateQuiz = () => {
    navigate('/organizer/create-quiz');
  };

  const handleStartQuiz = async (quizId: string) => {
    try {
      // NOTE: createSession lives in api/sessions.ts but we call it here for flow.
      const data = await createSession(quizId);
      let roomCode = data.roomCode;
      if (!roomCode && data.id) {
        const session = await getSession(data.id);
        roomCode = session?.roomCode;
      }
      if (roomCode) {
        navigate(`/organizer/lobby/${roomCode}`);
      } else {
        setError('Failed to create session.');
      }
    } catch (err) {
      setError('Failed to create session.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--quiz-bg)]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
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
            onClick={handleLogout}
            className="rounded-xl gap-2"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">My Quizzes</h2>
            <p className="text-gray-600 mt-1">Create and manage your quiz collection</p>
          </div>
          <Button
            onClick={handleCreateQuiz}
            className="h-12 px-6 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white gap-2"
          >
            <Plus className="w-5 h-5" />
            Create Quiz
          </Button>
        </div>

        {/* Quiz Grid */}
        {error && (
          <div className="mb-6 text-sm text-red-600">{error}</div>
        )}
        {isLoading ? (
          <div className="text-center py-20 text-gray-600">Loading quizzes...</div>
        ) : quizzes.length === 0 ? (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-purple-100 mb-4">
              <FileQuestion className="w-10 h-10 text-[var(--quiz-purple)]" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No quizzes yet</h3>
            <p className="text-gray-600 mb-6">Create your first quiz to get started!</p>
            <Button
              onClick={handleCreateQuiz}
              className="h-12 px-6 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Quiz
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <Card
                  key={quiz.id}
                  className="p-6 rounded-2xl border-2 border-gray-200 hover:border-[var(--quiz-purple)] hover:shadow-lg transition-all cursor-pointer group"
                  onClick={() => handleStartQuiz(quiz.id)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-purple-100 to-pink-100 group-hover:from-[var(--quiz-purple)] group-hover:to-[var(--quiz-pink)] transition-all">
                      <FileQuestion className="w-6 h-6 text-[var(--quiz-purple)] group-hover:text-white transition-colors" />
                    </div>
                  </div>
                  
                  <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-[var(--quiz-purple)] transition-colors">
                    {quiz.title || quiz.name || 'Untitled Quiz'}
                  </h3>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {quiz.category ? (
                      <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-[var(--quiz-purple)]">
                        {quiz.category}
                      </span>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                        No category
                      </span>
                    )}
                  </div>
                  {quiz.rules ? (
                    <p className="mb-4 line-clamp-3 text-sm text-gray-600">
                      {quiz.rules}
                    </p>
                  ) : null}
                  
                  <div className="flex items-center gap-4 text-sm text-gray-600 mb-4">
                    <span className="flex items-center gap-1">
                      <FileQuestion className="w-4 h-4" />
                      {quiz.questionCount ?? 0} questions
                    </span>
                  </div>

                  <div className="text-xs text-gray-500">
                    {quiz.createdAt ? `Created ${new Date(quiz.createdAt).toLocaleDateString()}` : 'Created date unavailable'}
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartQuiz(quiz.id);
                      }}
                      className="w-full rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white"
                    >
                      Start Quiz
                    </Button>
                  </div>
                </Card>
              ))}
            </div>

            <section className="mt-12">
              <div className="flex items-center gap-2 mb-4">
                <Radio className="w-5 h-5 text-[var(--quiz-purple)]" />
                <h3 className="text-2xl font-bold text-gray-900">Session History</h3>
              </div>
              {sessionHistory.length === 0 ? (
                <Card className="p-8 rounded-2xl border-2 border-gray-200">
                  <p className="text-gray-600">
                    No sessions yet. Start a quiz to see its session history here.
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {sessionHistory.map((session) => (
                    <Card
                      key={session.id}
                      className="p-6 rounded-2xl border-2 border-gray-200 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div>
                          <h4 className="text-xl font-bold text-gray-900">
                            {session.quizTitle || 'Untitled Quiz'}
                          </h4>
                          <p className="text-sm text-gray-500">
                            Room code: {session.roomCode || '—'}
                          </p>
                        </div>
                        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-700">
                          {session.status || 'unknown'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-sm text-gray-700 mb-4">
                        <div>
                          <div className="text-gray-500">Started</div>
                          <div>
                            {session.startedAt
                              ? new Date(session.startedAt).toLocaleString()
                              : 'Not started'}
                          </div>
                        </div>
                        <div>
                          <div className="text-gray-500">Finished</div>
                          <div>
                            {session.finishedAt
                              ? new Date(session.finishedAt).toLocaleString()
                              : session.status === 'finished'
                                ? 'Finished'
                                : 'In progress'}
                          </div>
                        </div>
                        <div>
                          <div className="text-gray-500">Participants</div>
                          <div className="flex items-center gap-1">
                            <Users className="w-4 h-4" />
                            {session.participantsCount ?? 0}
                          </div>
                        </div>
                        <div>
                          <div className="text-gray-500">Winner</div>
                          <div className="flex items-center gap-1">
                            <Trophy className="w-4 h-4 text-yellow-500" />
                            {session.winner
                              ? `${session.winner.nickname} (${session.winner.score})`
                              : 'No winner yet'}
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-gray-200 pt-4">
                        <div className="text-sm font-semibold text-gray-800 mb-2">
                          Top players
                        </div>
                        {session.topPlayers && session.topPlayers.length > 0 ? (
                          <div className="space-y-2">
                            {session.topPlayers.map((player) => (
                              <div
                                key={`${session.id}-${player.rank}-${player.nickname}`}
                                className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-sm"
                              >
                                <span>
                                  #{player.rank} {player.nickname}
                                </span>
                                <span className="font-semibold">{player.score}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500">
                            No participants yet.
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
