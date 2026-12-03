import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lightbulb, RotateCcw } from 'lucide-react';
import assessmentService from '../../services/assessmentService';
import type { Recommendation } from '../../types/assessment';

/**
 * "Recommended for you": lessons for the student's weakest quiz topics.
 * Loads its own data so the Dashboard only has to render <RecommendationsCard />.
 */
export const RecommendationsCard: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    assessmentService
      .getRecommendations()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (item: Recommendation) => {
    // Not enrolled yet: go to the course page to enroll first.
    if (!item.is_enrolled) return navigate(`/courses/${item.course_id}`);
    navigate(`/learning/${item.course_id}?lesson=${item.lesson_id}`);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#142D4E] flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-500" /> Recommended for You
        </h2>
        <Link to="/performance" className="text-xs font-medium text-blue-600 hover:underline">
          See all topics
        </Link>
      </div>

      {isLoading && <p className="text-xs text-slate-500">Loading recommendations…</p>}

      {!isLoading && failed && (
        <p className="text-xs text-slate-500">Recommendations are unavailable right now.</p>
      )}

      {!isLoading && !failed && items.length === 0 && (
        <p className="text-xs text-slate-500">
          No weak topics found. Take a few{' '}
          <Link to="/assessments" className="font-semibold text-blue-600 hover:underline">
            quizzes
          </Link>{' '}
          and suggestions based on your answers will appear here.
        </p>
      )}

      {!isLoading && !failed && items.length > 0 && (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.lesson_id}
              className="p-4 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-[11px] text-slate-500">
                  {item.course_title} · {item.module_title}
                </div>
                <div className="text-sm font-semibold text-[#142D4E]">{item.lesson_title}</div>
                <p className="text-xs text-slate-600">{item.reason}</p>
              </div>
              <button
                onClick={() => open(item)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#142D4E] hover:bg-[#1a3860] rounded-lg shrink-0"
              >
                {item.is_review ? <RotateCcw className="w-3.5 h-3.5" /> : null}
                <span>{!item.is_enrolled ? 'View Course' : item.is_review ? 'Review' : 'Study'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default RecommendationsCard;
