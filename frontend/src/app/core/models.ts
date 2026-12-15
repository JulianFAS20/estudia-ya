export type SessionMode = 'REINFORCEMENT' | 'EXAM' | 'MISTAKES';

export interface AppConfig {
  aiEnabled: boolean;
  reinforcementRounds: number;
}

export interface MaterialSummary {
  id: number;
  name: string;
  description: string | null;
  questionCount: number;
  completedRounds: number;
  requiredRounds: number;
  examUnlocked: boolean;
  bestExamScore: number | null;
  createdAt: string;
}

export interface Progress {
  completedRounds: number;
  requiredRounds: number;
  examUnlocked: boolean;
  nextRoundNumber: number;
  bestExamScore: number | null;
  lastScore: number | null;
}

export interface ActiveSession {
  id: number;
  mode: SessionMode;
  roundNumber: number | null;
  answered: number;
  total: number;
}

export interface SessionHistory {
  id: number;
  mode: SessionMode;
  roundNumber: number | null;
  correct: number;
  total: number;
  scorePercent: number;
  startedAt: string;
  finishedAt: string;
}

export interface WeakQuestion {
  id: number;
  statement: string;
  topic: string | null;
  failures: number;
  attempts: number;
}

export interface MaterialDetail {
  id: number;
  name: string;
  description: string | null;
  sourceFiles: string[];
  questionCount: number;
  topics: string[];
  progress: Progress;
  activeSession: ActiveSession | null;
  /** Repaso de falladas en curso (no interrumpe la ronda activa). */
  activeReview: ActiveSession | null;
  /** Preguntas cuya última respuesta fue incorrecta. */
  pendingMistakes: number;
  history: SessionHistory[];
  weakQuestions: WeakQuestion[];
  createdAt: string;
}

export interface BankQuestion {
  id: number;
  topic: string | null;
  statement: string;
  options: string[];
  correctIndex: number;
  justification: string;
}

export interface OptionView {
  id: number;
  text: string;
}

export interface AnswerFeedback {
  questionId: number;
  selectedOptionId: number;
  correct: boolean | null;
  correctOptionId: number | null;
  justification: string | null;
}

export interface QuestionView {
  id: number;
  number: number;
  topic: string | null;
  statement: string;
  options: OptionView[];
  answer: AnswerFeedback | null;
}

export interface SessionView {
  id: number;
  materialId: number;
  materialName: string;
  mode: SessionMode;
  roundNumber: number | null;
  requiredRounds: number;
  total: number;
  answered: number;
  correct: number | null;
  finished: boolean;
  questions: QuestionView[];
}

export interface ReviewItem {
  questionId: number;
  number: number;
  topic: string | null;
  statement: string;
  selectedOption: string | null;
  correctOption: string;
  correct: boolean;
  unanswered: boolean;
  justification: string;
}

export interface SessionResult {
  id: number;
  materialId: number;
  materialName: string;
  mode: SessionMode;
  roundNumber: number | null;
  requiredRounds: number;
  total: number;
  answered: number;
  correct: number;
  scorePercent: number;
  durationSeconds: number;
  examUnlocked: boolean;
  pendingMistakes: number;
  review: ReviewItem[];
}
