import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BarChart3, Target } from 'lucide-react';
import { useCourseProgress } from '../../context/CourseProgressContext';
import assessmentService, { getAssessmentErrorMessage } from '../../services/assessmentService';
import type { AttemptSummary, MasteryStatus, TopicMastery } from '../../types/assessment';

const STATUS_LABEL: Record<MasteryStatus, string> = {
  strong: 'Strong',
  developing: 'Developing',
  needs_work: 'Needs work',
  not_enough_data: 'Not enough data',
};

const STATUS_BADGE: Record<MasteryStatus, string> = {
  strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  developing: 'bg-amber-50 text-amber-700 border-amber-200',
  needs_work: 'bg-rose-50 text-rose-700 border-rose-200',
  not_enough_data: 'bg-slate-50 text-slate-500 border-slate-200',
};

const STATUS_BAR: Record<MasteryStatus, string> = {
  strong: 'bg-emerald-500',
  developing: 'bg-amber-500',
  needs_work: 'bg-rose-500',
  not_enough_data: 'bg-slate-300',
};

const StatCard: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="text-2xl font-bold text-[#142D4E] font-mono tabular-nums mt-1">{value}</p>
    {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
  </div>
);

export const PerformanceAnalyticsPage: React.FC = () => {
  const { enrollments } = useCourseProgress();
  const totalLessons = enrollments.reduce((a, e) => a + e.total_lessons, 0);
  const doneLessons = enrollments.reduce((a, e) => a + e.completed_lessons, 0);

  const [mastery, setMastery] = useState<TopicMastery[]>([]);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([assessmentService.getTopicMastery(), assessmentService.getMyAttempts()])
      .then(([masteryRows, attemptRows]) => {
        if (cancelled) return;
        setMastery(masteryRows);
        setAttempts(attemptRows);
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

  const averageScore = attempts.length
    ? Math.round(attempts.reduce((a, t) => a + t.score_percent, 0) / attempts.length)
    : null;
  const passedCount = attempts.filter((a) => a.passed).length;

  // The API returns topics weakest first; keep that order inside each course.
  const byCourse = useMemo(() => {
    const groups = new Map<string, TopicMastery[]>();
    for (const row of mastery) {
      groups.set(row.course_title, [...(groups.get(row.course_title) ?? []), row]);
    }
    return [...groups.entries()];
  }, [mastery]);

  const focusTopics = mastery.filter((m) => m.status === 'needs_work' || m.status === 'developing').slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] uppercase">
          <BarChart3 className="w-4 h-4" /> Performance
        </div>
        <h1 className="text-2xl font-bold text-[#142D4E]">Your Progress</h1>
        <p className="text-sm text-slate-600">
          Lesson progress and how well you know each topic, based on every quiz answer you have submitted.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Lessons completed" value={`${doneLessons} / ${totalLessons}`} hint="Across enrolled courses" />
        <StatCard label="Quiz attempts" value={String(attempts.length)} hint={`${passedCount} passed`} />
        <StatCard label="Average score" value={averageScore === null ? '–' : `${averageScore}%`} />
        <StatCard label="Topics practised" value={String(mastery.length)} />
      </div>

      {isLoading && <p className="text-sm text-slate-500">Loading your results…</p>}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!isLoading && !error && mastery.length === 0 && (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          No quiz answers yet. Take a quiz and your mastery of each topic will appear here.{' '}
          <Link to="/assessments" className="font-semibold text-blue-600 hover:underline">
            Go to quizzes
          </Link>
        </div>
      )}

      {!isLoading && !error && mastery.length > 0 && (
        <>
          {/* Focus next */}
          {focusTopics.length > 0 && (
            <div className="bg-[#142D4E] text-white rounded-xl p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-xs uppercase font-mono tracking-wider text-sky-400">
                <Target className="w-4 h-4" /> Focus next
              </div>
              <ul className="space-y-1.5 text-sm">
                {focusTopics.map((t) => (
                  <li key={t.topic_id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      <span className="font-semibold">{t.topic}</span>
                      <span className="text-slate-300"> · {t.course_title}</span>
                    </span>
                    <span className="font-mono text-xs text-slate-300">
                      {t.correct}/{t.total} correct ({t.accuracy}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Mastery by topic */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-6">
            <div>
              <h2 className="text-base font-semibold text-[#142D4E]">Mastery by Topic</h2>
              <p className="text-xs text-slate-500">
                Accuracy across all your attempts. Strong is 80% or more; at least 3 answers are needed for a rating.
              </p>
            </div>

            {byCourse.map(([courseTitle, rows]) => (
              <div key={courseTitle} className="space-y-3">
                <h3 className="text-xs font-semibold text-blue-600">{courseTitle}</h3>
                {rows.map((t) => (
                  <div key={t.topic_id} className="flex items-center gap-3 text-xs">
                    <span className="w-44 shrink-0 text-slate-700 truncate" title={t.topic}>
                      {t.topic}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full ${STATUS_BAR[t.status]}`} style={{ width: `${t.accuracy}%` }} />
                    </div>
                    <span className="w-24 text-right font-mono tabular-nums text-slate-600">
                      {t.correct}/{t.total} ({t.accuracy}%)
                    </span>
                    <span
                      className={`w-28 shrink-0 text-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${
                        STATUS_BADGE[t.status]
                      }`}
                    >
                      {STATUS_LABEL[t.status]}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default PerformanceAnalyticsPage;