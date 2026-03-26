import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/button';
import { Input } from '../components/input';
import { Label } from '../components/label';
import { Card } from '../components/card';
import { Checkbox } from '../components/checkbox';
import { RadioGroup, RadioGroupItem } from '../components/radio-group';
import { ArrowLeft, Plus, Trash2, Image, Save, Zap } from 'lucide-react';
import { createQuiz } from '../api/quizzes';
import { createQuestion } from '../api/questions';

const DEFAULT_TIME_PER_QUESTION_SECONDS = 30;
const MIN_TIME_PER_QUESTION_SECONDS = 5;
const MAX_TIME_PER_QUESTION_SECONDS = 300;

interface Answer {
  id: string;
  text: string;
  isCorrect: boolean;
}

interface Question {
  id: string;
  text: string;
  type: 'single' | 'multiple';
  imageUrl: string;
  answers: Answer[];
}

export function CreateQuizPage() {
  const navigate = useNavigate();
  const [quizTitle, setQuizTitle] = useState('');
  const [quizCategory, setQuizCategory] = useState('');
  const [quizRules, setQuizRules] = useState('');
  const [timePerQuestion, setTimePerQuestion] = useState(
    String(DEFAULT_TIME_PER_QUESTION_SECONDS),
  );
  const [questions, setQuestions] = useState<Question[]>([
    {
      id: '1',
      text: '',
      type: 'single',
      imageUrl: '',
      answers: [
        { id: '1a', text: '', isCorrect: false },
        { id: '1b', text: '', isCorrect: false },
      ],
    },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddQuestion = () => {
    const newQuestion: Question = {
      id: Date.now().toString(),
      text: '',
      type: 'single',
      imageUrl: '',
      answers: [
        { id: `${Date.now()}a`, text: '', isCorrect: false },
        { id: `${Date.now()}b`, text: '', isCorrect: false },
      ],
    };
    setQuestions([...questions, newQuestion]);
  };

  const handleDeleteQuestion = (questionId: string) => {
    setQuestions(questions.filter((q) => q.id !== questionId));
  };

  const handleQuestionChange = (questionId: string, text: string) => {
    setQuestions(
      questions.map((q) => (q.id === questionId ? { ...q, text } : q))
    );
  };

  const handleQuestionTypeChange = (questionId: string, type: 'single' | 'multiple') => {
    setQuestions(
      questions.map((q) => (q.id === questionId ? { ...q, type } : q))
    );
  };

  const handleQuestionImageChange = (questionId: string, imageUrl: string) => {
    setQuestions(
      questions.map((q) => (q.id === questionId ? { ...q, imageUrl } : q))
    );
  };

  const handleAddAnswer = (questionId: string) => {
    setQuestions(
      questions.map((q) => {
        if (q.id === questionId) {
          return {
            ...q,
            answers: [
              ...q.answers,
              { id: `${Date.now()}`, text: '', isCorrect: false },
            ],
          };
        }
        return q;
      })
    );
  };

  const handleDeleteAnswer = (questionId: string, answerId: string) => {
    setQuestions(
      questions.map((q) => {
        if (q.id === questionId) {
          return {
            ...q,
            answers: q.answers.filter((a) => a.id !== answerId),
          };
        }
        return q;
      })
    );
  };

  const handleAnswerChange = (questionId: string, answerId: string, text: string) => {
    setQuestions(
      questions.map((q) => {
        if (q.id === questionId) {
          return {
            ...q,
            answers: q.answers.map((a) =>
              a.id === answerId ? { ...a, text } : a
            ),
          };
        }
        return q;
      })
    );
  };

  const handleAnswerCorrectChange = (
    questionId: string,
    answerId: string,
    isCorrect: boolean
  ) => {
    setQuestions(
      questions.map((q) => {
        if (q.id === questionId) {
          if (q.type === 'single') {
            // For single choice, only one answer can be correct
            return {
              ...q,
              answers: q.answers.map((a) => ({
                ...a,
                isCorrect: a.id === answerId ? isCorrect : false,
              })),
            };
          } else {
            // For multiple choice, multiple answers can be correct
            return {
              ...q,
              answers: q.answers.map((a) =>
                a.id === answerId ? { ...a, isCorrect } : a
              ),
            };
          }
        }
        return q;
      })
    );
  };

  const handleSaveQuiz = async () => {
    setIsSaving(true);
    setError(null);
    try {
      if (!quizTitle.trim()) {
        setError('Quiz title is required.');
        return;
      }

      const normalizedTimeInput = timePerQuestion.trim();
      const parsedTime = normalizedTimeInput
        ? Number(normalizedTimeInput)
        : DEFAULT_TIME_PER_QUESTION_SECONDS;
      if (!Number.isInteger(parsedTime)) {
        setError('Time per question must be a whole number.');
        return;
      }
      if (
        parsedTime < MIN_TIME_PER_QUESTION_SECONDS ||
        parsedTime > MAX_TIME_PER_QUESTION_SECONDS
      ) {
        setError(
          `Time per question must be between ${MIN_TIME_PER_QUESTION_SECONDS} and ${MAX_TIME_PER_QUESTION_SECONDS} seconds.`,
        );
        return;
      }

      const quizRes = await createQuiz({
        title: quizTitle.trim(),
        category: quizCategory.trim(),
        rules: quizRules.trim(),
        timePerQuestion: parsedTime || DEFAULT_TIME_PER_QUESTION_SECONDS,
      });
      const quizId = quizRes.id;
      if (!quizId) {
        setError('Failed to create quiz.');
        return;
      }
      const validQuestions = questions
        .map((q) => ({
          ...q,
          text: q.text.trim(),
          imageUrl: q.imageUrl.trim(),
          answers: q.answers
            .map((a) => ({ ...a, text: a.text.trim() }))
            .filter((a) => a.text.length > 0),
        }))
        .filter((q) => q.text.length > 0 && q.answers.length >= 2);

      await Promise.all(
        validQuestions.map((q) =>
          createQuestion({
            quizId,
            text: q.text,
            type: q.type,
            imageUrl: q.imageUrl,
            answers: q.answers.map((a) => ({
              text: a.text,
              isCorrect: a.isCorrect,
            })),
          }),
        ),
      );

      navigate('/organizer/dashboard');
    } catch (err) {
      setError('Failed to save quiz.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--quiz-bg)]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => navigate('/organizer/dashboard')}
              className="rounded-xl"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)]">
                <Zap className="w-5 h-5 text-white" fill="white" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Create Quiz</h1>
            </div>
          </div>
          <Button
            onClick={handleSaveQuiz}
            disabled={isSaving}
            className="h-10 px-6 rounded-xl bg-gradient-to-r from-[var(--quiz-green)] to-emerald-500 hover:opacity-90 transition-opacity text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Quiz'}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-10">
        {/* Quiz Title */}
        <Card className="p-6 rounded-2xl border-2 border-gray-200 mb-6">
          <Label htmlFor="quiz-title">Quiz Title</Label>
          <Input
            id="quiz-title"
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="Enter your quiz title..."
            className="mt-2 h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors text-xl"
          />
          <div className="mt-4">
            <Label htmlFor="quiz-category">Category</Label>
            <Input
              id="quiz-category"
              value={quizCategory}
              onChange={(e) => setQuizCategory(e.target.value)}
              placeholder="e.g. General Knowledge"
              className="mt-2 h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
            />
            <p className="mt-2 text-sm text-gray-500">
              Optional single category for the whole quiz.
            </p>
          </div>
          <div className="mt-4">
            <Label htmlFor="quiz-rules">Rules</Label>
            <textarea
              id="quiz-rules"
              value={quizRules}
              onChange={(e) => setQuizRules(e.target.value)}
              placeholder="e.g. One answer per question. No external help."
              rows={4}
              className="mt-2 w-full rounded-xl border-2 border-input bg-transparent px-3 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            <p className="mt-2 text-sm text-gray-500">
              Optional rules shown to participants in the lobby before the quiz starts.
            </p>
          </div>
          <div className="mt-4">
            <Label htmlFor="time-per-question">Time Per Question (seconds)</Label>
            <Input
              id="time-per-question"
              type="number"
              min={MIN_TIME_PER_QUESTION_SECONDS}
              max={MAX_TIME_PER_QUESTION_SECONDS}
              step={1}
              inputMode="numeric"
              value={timePerQuestion}
              onChange={(e) => setTimePerQuestion(e.target.value)}
              onBlur={() => {
                if (!timePerQuestion.trim()) {
                  setTimePerQuestion(String(DEFAULT_TIME_PER_QUESTION_SECONDS));
                }
              }}
              placeholder={String(DEFAULT_TIME_PER_QUESTION_SECONDS)}
              className="mt-2 h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
            />
            <p className="mt-2 text-sm text-gray-500">
              Recommended range: {MIN_TIME_PER_QUESTION_SECONDS}-{MAX_TIME_PER_QUESTION_SECONDS} seconds.
              Empty value falls back to {DEFAULT_TIME_PER_QUESTION_SECONDS} seconds.
            </p>
          </div>
        </Card>
        {error && (
          <div className="mb-6 text-sm text-red-600">{error}</div>
        )}

        {/* Questions */}
        <div className="space-y-6">
          {questions.map((question, index) => (
            <Card
              key={question.id}
              className="p-6 rounded-2xl border-2 border-gray-200 hover:border-[var(--quiz-purple)] transition-colors"
            >
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Question {index + 1}
                </h3>
                {questions.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteQuestion(question.id)}
                    className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>

              {/* Question Type */}
              <div className="mb-4">
                <Label className="mb-2 block">Question Type</Label>
                <RadioGroup
                  value={question.type}
                  onValueChange={(val) =>
                    handleQuestionTypeChange(question.id, val as 'single' | 'multiple')
                  }
                  className="flex gap-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="single" id={`single-${question.id}`} />
                    <Label htmlFor={`single-${question.id}`} className="cursor-pointer">
                      Single Choice
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="multiple" id={`multiple-${question.id}`} />
                    <Label htmlFor={`multiple-${question.id}`} className="cursor-pointer">
                      Multiple Choice
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* Question Text */}
              <div className="mb-4">
                <Label htmlFor={`question-${question.id}`}>Question Text</Label>
                <Input
                  id={`question-${question.id}`}
                  value={question.text}
                  onChange={(e) => handleQuestionChange(question.id, e.target.value)}
                  placeholder="Enter your question..."
                  className="mt-2 h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
                />
              </div>

              {/* Image URL */}
              <div className="mb-4">
                <Label htmlFor={`question-image-${question.id}`}>Image URL (Optional)</Label>
                <div className="mt-2 relative">
                  <Image className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id={`question-image-${question.id}`}
                    value={question.imageUrl}
                    onChange={(e) =>
                      handleQuestionImageChange(question.id, e.target.value)
                    }
                    placeholder="https://example.com/image.png"
                    className="pl-10 h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
                  />
                </div>
                {question.imageUrl.trim() && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
                    <img
                      src={question.imageUrl}
                      alt={`Preview for question ${index + 1}`}
                      className="max-h-56 w-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Answers */}
              <div className="space-y-3">
                <Label>Answer Options</Label>
                {question.answers.map((answer, answerIndex) => (
                  <div key={answer.id} className="flex items-center gap-3">
                    {question.type === 'single' ? (
                      <RadioGroup
                        value={answer.isCorrect ? answer.id : ''}
                        onValueChange={() =>
                          handleAnswerCorrectChange(question.id, answer.id, true)
                        }
                      >
                        <RadioGroupItem
                          value={answer.id}
                          id={`correct-${answer.id}`}
                          className="data-[state=checked]:bg-[var(--quiz-green)] data-[state=checked]:border-[var(--quiz-green)]"
                        />
                      </RadioGroup>
                    ) : (
                      <Checkbox
                        id={`correct-${answer.id}`}
                        checked={answer.isCorrect}
                        onCheckedChange={(checked) =>
                          handleAnswerCorrectChange(
                            question.id,
                            answer.id,
                            checked as boolean
                          )
                        }
                        className="data-[state=checked]:bg-[var(--quiz-green)] data-[state=checked]:border-[var(--quiz-green)]"
                      />
                    )}
                    <Input
                      value={answer.text}
                      onChange={(e) =>
                        handleAnswerChange(question.id, answer.id, e.target.value)
                      }
                      placeholder={`Answer ${answerIndex + 1}`}
                      className="flex-1 h-10 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
                    />
                    {question.answers.length > 2 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteAnswer(question.id, answer.id)}
                        className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddAnswer(question.id)}
                  className="rounded-xl border-2 border-dashed hover:border-[var(--quiz-purple)] hover:bg-purple-50"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Answer
                </Button>
              </div>
            </Card>
          ))}
        </div>

        {/* Add Question Button */}
        <Button
          onClick={handleAddQuestion}
          className="w-full mt-6 h-14 rounded-xl border-2 border-dashed border-gray-300 bg-white hover:border-[var(--quiz-purple)] hover:bg-purple-50 text-gray-700 hover:text-[var(--quiz-purple)]"
          variant="outline"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Question
        </Button>
      </main>
    </div>
  );
}
