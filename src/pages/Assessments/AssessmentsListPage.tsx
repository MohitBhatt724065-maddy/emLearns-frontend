import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Clock, ArrowRight, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import assessmentService, { getAssessmentErrorMessage } from '../../services/assessmentService';
import type { AttemptSummary, QuizSummary } from '../../types/assessment';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const AssessmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([assessmentService.getQuizzes(), assessmentService.getMyAttempts()])
      .then(([quizList, attemptList]) => {
        if (cancelled) return;
        setQuizzes(quizList);
        setAttempts(attemptList);
      })
      .catch((err) => {
        if (!cancelled) setError(getAssessmentErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs">
        <div className="max-w-3xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] tracking-wide uppercase">
            <Award className="w-4 h-4 text-sky-500" />
            <span>Academic Assessment Engine</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142D4E]">
            Quizzes & Assessments
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Timed quizzes for the courses you are enrolled in. Your answers are graded on the
            server, and each result explains every question by topic.
          </p>
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate-500">Loading quizzes…</p>}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!isLoading && !error && (
        <>
          {/* Available Assessments Grid */}
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#142D4E]">Available Assessments</h2>

            {quizzes.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
                No quizzes yet. Quizzes appear here for the courses you are enrolled in.{' '}
                <Link to="/courses" className="font-semibold text-blue-600 hover:underline">
                  Browse courses
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {quizzes.map((quiz) => (
                  <div
                    key={quiz.id}
                    className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-blue-600">{quiz.course_title}</span>
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-slate-400" /> {quiz.time_limit_minutes} min
                          </span>
                          <span className="font-mono tabular-nums">{quiz.question_count} questions</span>
                        </div>
                      </div>

                      <h3 className="text-base font-semibold text-[#142D4E] leading-snug">{quiz.title}</h3>

                      {quiz.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">{quiz.description}</p>
                      )}

                      {quiz.best_score !== null && (
                        <p className="text-xs text-slate-500">
                          Best score:{' '}
                          <span
                            className={`font-mono font-semibold ${
                              quiz.best_score >= quiz.passing_score ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {quiz.best_score}%
                          </span>{' '}
                          · {quiz.attempt_count} attempt{quiz.attempt_count === 1 ? '' : 's'}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        Pass mark: <span className="font-mono font-semibold text-slate-800">{quiz.passing_score}%</span>
                      </span>
                      <button
                        onClick={() => navigate(`/assessments/${quiz.id}`)}
                        disabled={quiz.question_count === 0}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#142D4E] hover:bg-[#1a3860] rounded-lg shadow-2xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <span>{quiz.attempt_count > 0 ? 'Retake Quiz' : 'Start Quiz'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past attempts */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#142D4E]">Past Attempts</h3>
              <p className="text-xs text-slate-500">Every quiz you have submitted, newest first</p>
            </div>

            {attempts.length === 0 ? (
              <p className="text-xs text-slate-500">No attempts yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-mono uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3">Quiz</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Correct</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attempts.map((attempt) => (
                      <tr key={attempt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-3 font-medium text-slate-900">{attempt.quiz_title}</td>
                        <td className="py-3.5 px-3 text-slate-500 font-mono tabular-nums">
                          {formatDate(attempt.submitted_at)}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 font-mono tabular-nums">
                          {attempt.correct_count} / {attempt.total_questions}
                        </td>
                        <td className="py-3.5 px-3 font-mono font-semibold text-blue-600 tabular-nums">
                          {attempt.score_percent}%
                        </td>
                        <td className="py-3.5 px-3">
                          {attempt.passed ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Passed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                              <XCircle className="w-3.5 h-3.5 text-rose-600" /> Not passed
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <button
                            onClick={() => navigate(`/assessments/${attempt.quiz_id}?attempt=${attempt.id}`)}
                            className="text-xs font-semibold text-blue-600 hover:underline"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AssessmentsListPage;
