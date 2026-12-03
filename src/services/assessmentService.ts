import axios from 'axios';
import apiClient from './api';
import type {
  AttemptResult,
  AttemptSummary,
  QuizAnswers,
  QuizDetail,
  QuizSummary,
  Recommendation,
  TopicMastery,
} from '../types/assessment';

/** Turn an API error into a sentence a student can read. */
export const getAssessmentErrorMessage = (err: unknown): string => {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Cannot reach the server. Is the backend running?';
    const detail = (err.response.data as { detail?: string } | undefined)?.detail;
    if (detail) return detail;
    if (err.response.status === 404) return 'This quiz does not exist or is not published.';
  }
  return 'Something went wrong. Please try again.';
};

export const assessmentService = {
  async getQuizzes(courseId?: number): Promise<QuizSummary[]> {
    const res = await apiClient.get<QuizSummary[]>('/quizzes/', {
      params: courseId ? { course: courseId } : undefined,
    });
    return res.data;
  },

  async getQuiz(id: string | number): Promise<QuizDetail> {
    const res = await apiClient.get<QuizDetail>(`/quizzes/${id}/`);
    return res.data;
  },

  /** The server grades the answers; the browser never knows them in advance. */
  async submitQuiz(
    id: number,
    answers: QuizAnswers,
    timeSpentSeconds: number
  ): Promise<AttemptResult> {
    const res = await apiClient.post<AttemptResult>(`/quizzes/${id}/submit/`, {
      answers,
      time_spent_seconds: timeSpentSeconds,
    });
    return res.data;
  },

  async getMyAttempts(quizId?: number): Promise<AttemptSummary[]> {
    const res = await apiClient.get<AttemptSummary[]>('/attempts/', {
      params: quizId ? { quiz: quizId } : undefined,
    });
    return res.data;
  },

  async getAttempt(id: number): Promise<AttemptResult> {
    const res = await apiClient.get<AttemptResult>(`/attempts/${id}/`);
    return res.data;
  },
  async getTopicMastery(courseId?: number): Promise<TopicMastery[]> {
    const res = await apiClient.get<TopicMastery[]>('/topic-mastery/', {
      params: courseId ? { course: courseId } : undefined,
    });
    return res.data;
  },

  /** Up to 3 lessons to study next, based on the weakest topics. */
  async getRecommendations(): Promise<Recommendation[]> {
    const res = await apiClient.get<Recommendation[]>('/recommendations/');
    return res.data;
  },
};

export default assessmentService;
