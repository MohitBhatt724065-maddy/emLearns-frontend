// Shapes returned by the Django `assessments` API.
// Keep these in sync with assessments/serializers.py.

export interface QuizSummary {
  id: number;
  title: string;
  description: string;
  course_id: number;
  course_title: string;
  time_limit_minutes: number;
  passing_score: number;
  question_count: number;
  best_score: number | null;
  attempt_count: number;
}

export interface QuizChoice {
  id: number;
  text: string;
}

// While taking a quiz the API never says which choice is correct.
export interface QuizQuestion {
  id: number;
  text: string;
  topic: string;
  choices: QuizChoice[];
}

export interface QuizDetail extends QuizSummary {
  questions: QuizQuestion[];
}

// question id -> chosen choice id
export type QuizAnswers = Record<number, number>;

export interface AttemptSummary {
  id: number;
  quiz_id: number;
  quiz_title: string;
  score_percent: number;
  correct_count: number;
  total_questions: number;
  passed: boolean;
  time_spent_seconds: number;
  submitted_at: string;
}

// Returned only after submitting: includes the correct answers.
export interface QuestionReview {
  question_id: number;
  question_text: string;
  topic: string;
  selected_choice_id: number | null;
  correct_choice_id: number | null;
  is_correct: boolean;
  explanation: string;
  choices: QuizChoice[];
}

export interface AttemptResult extends AttemptSummary {
  review: QuestionReview[];
}


export type MasteryStatus = 'strong' | 'developing' | 'needs_work' | 'not_enough_data';

// One row of GET /topic-mastery/ (weakest topic first).
export interface TopicMastery {
  topic_id: number;
  topic: string;
  course_id: number;
  course_title: string;
  correct: number;
  total: number;
  accuracy: number;
  status: MasteryStatus;
  last_answered: string;
}

// One item of GET /recommendations/: a lesson to study next, and why.
export interface Recommendation {
  topic_id: number;
  topic: string;
  accuracy: number;
  status: MasteryStatus;
  lesson_id: number;
  lesson_title: string;
  module_title: string;
  course_id: number;
  course_title: string;
  is_enrolled: boolean;
  is_review: boolean;
  reason: string;
}
