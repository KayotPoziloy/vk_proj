import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../components/button';
import { Progress } from '../components/progress';
import { Card } from '../components/card';
import { Clock, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { submitAnswer } from '../api/answers';
import { getSessionByCode, getCurrentQuestion } from '../api/sessions';
import type { Question } from '../api/sessions';
import {
  getQuestionTimerState,
  getSubmittedQuestionId,
  getPlayerSessionId as getStoredPlayerSessionId,
  getSessionId as getStoredSessionId,
  setQuestionTimerState,
  setSubmittedQuestionId,
  setSessionId as storeSessionIdForRoom,
} from '../utils/session';
import { useSocket } from '../hooks/useSocket';
import { useSession } from '../hooks/useSession';

export function QuizQuestionPage() {
  const navigate = useNavigate();
  const { roomCode } = useParams();
  const { socket, connect } = useSocket();
  const {
    sessionId,
    playerSessionId,
    currentQuestion,
    setSessionId: setSessionIdState,
    setPlayerSessionId: setPlayerSessionIdState,
    setRoomCode,
    setCurrentQuestion,
  } = useSession();
  const [timeLeft, setTimeLeft] = useState(30);
  const [questionTimer, setQuestionTimer] = useState(30);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [totalQuestions, setTotalQuestions] = useState<number | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<string[]>([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isRoomJoined, setIsRoomJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const applyQuestionState = (
    question: Question | null | undefined,
    options?: { preserveProgress?: boolean },
  ) => {
    const preserveProgress = options?.preserveProgress ?? false;
    const nextQuestionId = question?.id ?? null;
    const submittedQuestionId =
      roomCode && nextQuestionId ? getSubmittedQuestionId(roomCode) : null;

    setCurrentQuestion(question ?? null);
    setCurrentIndex(question?.index ?? null);
    setTotalQuestions(question?.total ?? null);
    const nextTimer = Number(question?.timer ?? 30);
    setQuestionTimer(nextTimer);
    setIsLoading(false);

    if (!question) {
      setTimeLeft(nextTimer);
      setHasSubmitted(false);
      setIsRoomJoined(false);
      setSelectedAnswers([]);
      return;
    }

    if (preserveProgress && currentQuestion?.id === nextQuestionId) {
      return;
    }

    let nextTimeLeft = nextTimer;
    if (roomCode && nextQuestionId) {
      const timerState = getQuestionTimerState(roomCode);
      if (timerState?.questionId === nextQuestionId) {
        nextTimeLeft = Math.max(
          0,
          Math.ceil((timerState.expiresAt - Date.now()) / 1000),
        );
      } else {
        setQuestionTimerState(roomCode, {
          questionId: nextQuestionId,
          expiresAt: Date.now() + nextTimer * 1000,
        });
      }
    }

    setTimeLeft(nextTimeLeft);
    setSelectedAnswers([]);
    setHasSubmitted(submittedQuestionId === nextQuestionId);
  };

  // Timer countdown
  useEffect(() => {
    if (!roomCode) return;
    setRoomCode(roomCode);
    const existingSessionId = getStoredSessionId(roomCode);
    const existingPlayerSessionId = getStoredPlayerSessionId(roomCode);
    if (existingSessionId) {
      setSessionIdState(existingSessionId);
    }
    if (existingPlayerSessionId) {
      setPlayerSessionIdState(existingPlayerSessionId);
    }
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
    if (!existingSessionId) {
      loadSession();
    }
  }, [roomCode, setRoomCode, setSessionIdState, setPlayerSessionIdState]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;

    const load = async () => {
      try {
        const q = await getCurrentQuestion(sessionId);
        if (!active) return;
        applyQuestionState(q, { preserveProgress: true });
      } catch (err) {
        if (active) {
          setError('Failed to load question.');
          setIsLoading(false);
        }
      }
    };

    load();
    const interval = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sessionId, currentQuestion?.id]);

  useEffect(() => {
    if (!roomCode) return;
    connect();
    const handleRoomJoined = (payload: { sessionId?: string; playerSessionId?: string }) => {
      if (
        payload?.sessionId === sessionId &&
        payload?.playerSessionId === playerSessionId
      ) {
        setIsRoomJoined(true);
      }
    };
    const handleNewQuestion = (payload: any) => {
      const nextQuestion = (payload?.question ?? payload) as Question | null;
      if (roomCode) {
        setSubmittedQuestionId(roomCode, null);
        if (nextQuestion?.id) {
          const nextTimer = Number(nextQuestion.timer ?? payload?.timer ?? 30);
          setQuestionTimerState(roomCode, {
            questionId: nextQuestion.id,
            expiresAt: Date.now() + nextTimer * 1000,
          });
        } else {
          setQuestionTimerState(roomCode, null);
        }
      }
      applyQuestionState(nextQuestion);
    };
    const handleAnswerResult = () => {
      setError(null);
      if (roomCode && currentQuestion?.id) {
        setSubmittedQuestionId(roomCode, currentQuestion.id);
      }
      setHasSubmitted(true);
    };
    const handleFinished = () => {
      navigate(`/leaderboard/${roomCode}`);
    };
    const handleSocketError = (payload: { message?: string }) => {
      setError(payload?.message || 'Failed to submit answer.');
      setHasSubmitted(false);
    };
    const handleDisconnect = () => {
      setIsRoomJoined(false);
    };
    socket.on("room_joined", handleRoomJoined);
    socket.on("new_question", handleNewQuestion);
    socket.on("answer_result", handleAnswerResult);
    socket.on("quiz_finished", handleFinished);
    socket.on("disconnect", handleDisconnect);
    socket.on("error", handleSocketError);
    return () => {
      socket.off("room_joined", handleRoomJoined);
      socket.off("new_question", handleNewQuestion);
      socket.off("answer_result", handleAnswerResult);
      socket.off("quiz_finished", handleFinished);
      socket.off("disconnect", handleDisconnect);
      socket.off("error", handleSocketError);
    };
  }, [roomCode, socket, connect, navigate, currentQuestion?.id, sessionId, playerSessionId]);

  useEffect(() => {
    if (!currentQuestion?.id || isLoading || hasSubmitted) {
      return;
    }

    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }

    if (timeLeft === 0) {
      if (selectedAnswers.length > 0) {
        handleSubmit();
      } else {
        setHasSubmitted(true);
      }
    }
  }, [timeLeft, hasSubmitted, currentQuestion?.id, isLoading, selectedAnswers.length]);

  const handleAnswerClick = (answerId: string) => {
    if (hasSubmitted) return;

    if (currentQuestion?.type === 'single') {
      setSelectedAnswers([answerId]);
    } else {
      if (selectedAnswers.includes(answerId)) {
        setSelectedAnswers(selectedAnswers.filter((id) => id !== answerId));
      } else {
        setSelectedAnswers([...selectedAnswers, answerId]);
      }
    }
  };

  const handleSubmit = async () => {
    if (!roomCode || !currentQuestion?.id || !playerSessionId || selectedAnswers.length === 0) return;
    try {
      setHasSubmitted(true);
      setError(null);
      if (socket.connected && isRoomJoined) {
        socket.emit("submit_answer", {
          roomCode,
          playerSessionId,
          questionId: String(currentQuestion.id),
          answerIds: selectedAnswers,
        });
        return;
      }

      await submitAnswer({
        playerSessionId,
        questionId: String(currentQuestion.id),
        answerIds: selectedAnswers,
      });

      setSubmittedQuestionId(roomCode, currentQuestion.id);
    } catch (err) {
      setError('Failed to submit answer.');
      setHasSubmitted(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-pink-500 to-blue-500 flex flex-col">
      {/* Timer Bar */}
      <div className="bg-white/10 backdrop-blur-sm p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-white">
              <Clock className="w-5 h-5" />
              <span className="font-bold text-xl">{timeLeft}s</span>
            </div>
            <div className="text-white text-sm font-medium">
              Question {currentIndex ?? '-'} of {totalQuestions ?? '-'}
            </div>
          </div>
          <Progress value={questionTimer > 0 ? (timeLeft / questionTimer) * 100 : 0} className="h-3 bg-white/20" />
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-4xl">
          {/* Question Text */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="p-8 rounded-3xl shadow-2xl mb-8 bg-white border-4 border-white/50">
              {!isLoading && currentQuestion?.imageUrl && (
                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
                  <img
                    src={currentQuestion.imageUrl}
                    alt={currentQuestion.text ?? 'Question image'}
                    className="max-h-80 w-full object-contain"
                  />
                </div>
              )}
              <h2 className="text-3xl md:text-4xl font-bold text-center text-gray-900">
                {isLoading ? 'Loading question...' : currentQuestion?.text ?? 'Waiting for question...'}
              </h2>
            </Card>
          </motion.div>

          {/* Answer Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(currentQuestion?.answers ?? []).map((answer: any, index: number) => {
              const isSelected = selectedAnswers.includes(answer.id);
              return (
                <motion.div
                  key={answer.id}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Button
                    onClick={() => handleAnswerClick(answer.id)}
                    disabled={hasSubmitted || isLoading}
                    className={`
                      w-full h-24 rounded-2xl text-xl font-bold text-white shadow-xl
                      transition-all duration-200 border-4
                      ${
                        isSelected
                          ? `bg-gradient-to-r ${answer.color ?? 'from-purple-500 to-pink-500'} border-white scale-95`
                          : `bg-gradient-to-r ${answer.color ?? 'from-purple-500 to-pink-500'} border-transparent hover:scale-105`
                      }
                      ${hasSubmitted ? 'opacity-60 cursor-not-allowed' : ''}
                    `}
                  >
                    <div className="flex items-center justify-between w-full px-4">
                      <span>{answer.text ?? answer.answer ?? 'Answer'}</span>
                      {isSelected && !hasSubmitted && (
                        <Check className="w-6 h-6" />
                      )}
                    </div>
                  </Button>
                </motion.div>
              );
            })}
          </div>

          {/* Submit Button */}
          {selectedAnswers.length > 0 && !hasSubmitted && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="mt-8"
            >
              <Button
                onClick={handleSubmit}
                className="w-full h-16 rounded-2xl bg-white text-purple-600 hover:bg-gray-100 transition-all text-xl font-bold shadow-xl"
              >
                Submit Answer
              </Button>
            </motion.div>
          )}

          {/* Submitted State */}
          {hasSubmitted && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="mt-8 text-center"
            >
              <div className="inline-flex items-center gap-3 px-8 py-4 bg-white rounded-2xl shadow-xl">
                <Check className="w-6 h-6 text-green-500" />
                <span className="text-xl font-bold text-gray-900">Answer Submitted!</span>
              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
