type Nullable<T> = T | null | undefined;

type RawQuiz = {
  id?: string;
  title?: string;
  name?: string;
  quiz_id?: string;
  quiz_title?: string;
  category?: string | null;
  rules?: string | null;
  creator_id?: string;
  time_per_question?: number;
  created_at?: string;
  updated_at?: string;
  questionCount?: number;
};

type RawAnswer = {
  id?: string;
  question_id?: string;
  text?: string;
  is_correct?: boolean;
  count?: number;
  percentage?: number;
  color?: string;
};

type RawQuestion = {
  id?: string;
  quiz_id?: string;
  text?: string;
  image_url?: string | null;
  type?: "single" | "multiple";
  order_index?: number;
  answers?: RawAnswer[];
  created_at?: string;
  updated_at?: string;
  timer?: number | null;
  index?: number;
  total?: number;
  correct_answer?: string;
};

type RawPlayer = {
  id?: string;
  nickname?: string;
  score?: number;
  joined_at?: string;
  created_at?: string;
  updated_at?: string;
};

type RawSession = {
  id?: string;
  room_code?: string;
  quiz_id?: string;
  quiz_title?: string | null;
  category?: string | null;
  rules?: string | null;
  status?: string;
  current_question_index?: number;
  started_at?: string | null;
  created_at?: string;
  updated_at?: string;
  players?: RawPlayer[];
};

export type Quiz = {
  id: string;
  title?: string;
  name?: string;
  quizId?: string;
  category?: string | null;
  rules?: string | null;
  questionCount?: number;
  timePerQuestion?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type QuestionAnswer = {
  id: string;
  questionId?: string;
  text?: string;
  isCorrect?: boolean;
  count?: number;
  percentage?: number;
  color?: string;
};

export type Question = {
  id: string;
  quizId?: string;
  text?: string;
  imageUrl?: string | null;
  type?: "single" | "multiple";
  orderIndex?: number;
  createdAt?: string;
  updatedAt?: string;
  answers?: QuestionAnswer[];
  timer?: number | null;
  index?: number;
  total?: number;
  correctAnswer?: string;
};

export type LeaderboardPlayer = {
  id: string;
  nickname?: string;
  score?: number;
  joinedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type Session = {
  id: string;
  roomCode?: string;
  quizId?: string;
  quizTitle?: string | null;
  category?: string | null;
  rules?: string | null;
  status?: string;
  currentQuestionIndex?: number;
  startedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  players?: LeaderboardPlayer[];
};

export function normalizeQuiz(raw: Nullable<RawQuiz>): Quiz {
  return {
    id: String(raw?.id ?? ""),
    title: raw?.title,
    name: raw?.name,
    quizId: raw?.quiz_id,
    category: raw?.category,
    rules: raw?.rules,
    questionCount: raw?.questionCount,
    timePerQuestion: raw?.time_per_question,
    createdAt: raw?.created_at,
    updatedAt: raw?.updated_at,
  };
}

export function normalizeAnswer(raw: Nullable<RawAnswer>): QuestionAnswer {
  return {
    id: String(raw?.id ?? ""),
    questionId: raw?.question_id,
    text: raw?.text,
    isCorrect: raw?.is_correct,
    count: raw?.count,
    percentage: raw?.percentage,
    color: raw?.color,
  };
}

export function normalizeQuestion(raw: Nullable<RawQuestion>): Question {
  return {
    id: String(raw?.id ?? ""),
    quizId: raw?.quiz_id,
    text: raw?.text,
    imageUrl: raw?.image_url,
    type: raw?.type,
    orderIndex: raw?.order_index,
    createdAt: raw?.created_at,
    updatedAt: raw?.updated_at,
    answers: Array.isArray(raw?.answers)
      ? raw.answers.map(normalizeAnswer)
      : [],
    timer: raw?.timer,
    index: raw?.index,
    total: raw?.total,
    correctAnswer: raw?.correct_answer,
  };
}

export function normalizeLeaderboardPlayer(
  raw: Nullable<RawPlayer>,
): LeaderboardPlayer {
  return {
    id: String(raw?.id ?? ""),
    nickname: raw?.nickname,
    score: raw?.score,
    joinedAt: raw?.joined_at,
    createdAt: raw?.created_at,
    updatedAt: raw?.updated_at,
  };
}

export function normalizeSession(raw: Nullable<RawSession>): Session {
  return {
    id: String(raw?.id ?? ""),
    roomCode: raw?.room_code,
    quizId: raw?.quiz_id,
    quizTitle: raw?.quiz_title,
    category: raw?.category,
    rules: raw?.rules,
    status: raw?.status,
    currentQuestionIndex: raw?.current_question_index,
    startedAt: raw?.started_at,
    createdAt: raw?.created_at,
    updatedAt: raw?.updated_at,
    players: Array.isArray(raw?.players)
      ? raw.players.map(normalizeLeaderboardPlayer)
      : undefined,
  };
}
