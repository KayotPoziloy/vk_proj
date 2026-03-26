import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "../components/button";
import { Card } from "../components/card";
import { getParticipationHistory, type ParticipationHistoryItem } from "../api/player";
import { useAuth } from "../hooks/useAuth";
import { Home, Trophy, Zap } from "lucide-react";

export function PlayerDashboardPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [history, setHistory] = useState<ParticipationHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getParticipationHistory();
        if (!active) return;
        setHistory(data);
      } catch (err) {
        if (!active) return;
        setError("Failed to load participation history.");
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--quiz-bg)]">
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--quiz-blue)] to-[var(--quiz-purple)]">
              <Zap className="w-5 h-5 text-white" fill="white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Player Cabinet</h1>
              <p className="text-sm text-gray-500">Participation history</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => navigate("/join")}
              className="rounded-xl"
            >
              <Home className="w-4 h-4 mr-2" />
              Join Quiz
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="rounded-xl"
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">My Quiz History</h2>
          <p className="text-gray-600 mt-1">
            Completed or joined quiz sessions linked to your account.
          </p>
        </div>

        {error && <div className="mb-6 text-sm text-red-600">{error}</div>}

        {isLoading ? (
          <div className="text-sm text-gray-600">Loading history...</div>
        ) : history.length === 0 ? (
          <Card className="p-10 rounded-2xl border-2 border-gray-200 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mb-4">
              <Trophy className="w-8 h-8 text-[var(--quiz-blue)]" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              No participation history yet
            </h3>
            <p className="text-gray-600 mb-6">
              Join a live quiz to see your results here.
            </p>
            <Button
              onClick={() => navigate("/join")}
              className="rounded-xl bg-gradient-to-r from-[var(--quiz-blue)] to-[var(--quiz-purple)] text-white"
            >
              Go To Join Page
            </Button>
          </Card>
        ) : (
          <Card className="overflow-hidden rounded-2xl border-2 border-gray-200">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Quiz
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Participated
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Score
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Place
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {history.map((item) => (
                    <tr key={item.playerSessionId}>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">
                          {item.quizTitle || "Untitled Quiz"}
                        </div>
                        {item.roomCode && (
                          <div className="text-xs text-gray-500">
                            Room: {item.roomCode}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {item.participatedAt
                          ? new Date(item.participatedAt).toLocaleString()
                          : "Unknown"}
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                        {item.score ?? 0}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {item.place ?? "—"}
                      </td>
                      <td className="px-6 py-4 text-sm capitalize text-gray-700">
                        {item.status ?? "unknown"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
