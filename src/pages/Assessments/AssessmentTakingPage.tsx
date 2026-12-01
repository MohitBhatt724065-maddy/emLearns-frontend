import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Clock,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Award,
  RotateCcw,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import assessmentService, { getAssessmentErrorMessage } from '../../services/assessmentService';
import type { AttemptResult, QuizAnswers, QuizDetail } from '../../types/assessment';

const formatTimer = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/** Accuracy per topic, weakest first. Used for the revision recommendation. */
const topicBreakdown = (result: AttemptResult) => {
  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const item of result.review) {
    const entry = byTopic.get(item.topic) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (item.is_correct) entry.correct += 1;
    byTopic.set(item.topic, entry);
  }
  return [...byTopic.entries()]
    .map(([topic, { correct, total }]) => ({ topic, correct, total, percent: Math.round((correct * 100) / total) }))
    .sort((a, b) => a.percent - b.percent);
};

export const AssessmentTakingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const attemptId = searchParams.get('attempt');
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<QuizAnswers>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<number[]>([]);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);

  // Refs always hold the latest values, so the timer's auto-submit
  // sends the current answers rather than the ones from when it started.
  const answersRef = useRef<QuizAnswers>({});
  const startedAtRef = useRef<number>(Date.now());
  const submittingRef = useRef(false);

  // Load the quiz, and a past attempt if the URL has ?attempt=<id>
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    Promise.all([
      assessmentService.getQuiz(id),
      attemptId ? assessmentService.getAttempt(Number(attemptId)) : Promise.resolve(null),
    ])
      .then(([quizData, attempt]) => {
        if (cancelled) return;
        setQuiz(quizData);
        setResult(attempt);
        setTimeLeftSeconds(quizData.time_limit_minutes * 60);
        startedAtRef.current = Date.now();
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
  }, [id, attemptId]);

  const handleSubmitExam = useCallback(async () => {
    if (!quiz || submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    const timeSpent = Math.round((Date.now() - startedAtRef.current) / 1000);
    try {
      const res = await assessmentService.submitQuiz(quiz.id, answersRef.current, timeSpent);
      setResult(res);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setSubmitError(getAssessmentErrorMessage(err));
      submittingRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  }, [quiz]);

  // Countdown; submits automatically when time runs out
  useEffect(() => {
    if (!quiz || result) return;
    const interval = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [quiz, result, handleSubmitExam]);

  const weakTopics = useMemo(() => (result ? topicBreakdown(result) : []), [result]);

  const handleSelectChoice = (questionId: number, choiceId: number) => {
    if (result) return;
    const next = { ...answersRef.current, [questionId]: choiceId };
    answersRef.current = next;
    setSelectedAnswers(next);
  };

  const toggleFlagQuestion = (qId: number) => {
    setFlaggedQuestions((prev) => (prev.includes(qId) ? prev.filter((x) => x !== qId) : [...prev, qId]));
  };

    // Manual submit asks first if questions are unanswered.
  // (When the timer runs out, the quiz is submitted without asking.)
  const handleSubmitClick = () => {
    if (!quiz) return;
    const unanswered = quiz.questions.length - Object.keys(answersRef.current).length;
    if (
      unanswered > 0 &&
      !window.confirm(
        `You have ${unanswered} unanswered question${unanswered === 1 ? '' : 's'}. ` +
          'Unanswered questions count as wrong. Submit anyway?'
      )
    ) {
      return;
    }
    void handleSubmitExam();
  };
  const handleRetake = () => {
    if (!quiz) return;
    answersRef.current = {};
    submittingRef.current = false;
    startedAtRef.current = Date.now();
    setSelectedAnswers({});
    setFlaggedQuestions([]);
    setCurrentQuestionIndex(0);
    setTimeLeftSeconds(quiz.time_limit_minutes * 60);
    setSubmitError(null);
    setResult(null);
    if (attemptId) navigate(`/assessments/${quiz.id}`, { replace: true });
  };

  // ----------------------------------------------------
  // LOADING / ERROR
  // ----------------------------------------------------
  if (isLoading) {
    return <p className="max-w-4xl mx-auto py-8 text-sm text-slate-500">Loading quiz…</p>;
  }

  if (error || !quiz) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-4">
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error ?? 'Quiz unavailable.'}</span>
        </div>
        <Link to="/assessments" className="text-sm font-semibold text-blue-600 hover:underline">
          ← Back to quizzes
        </Link>
      </div>
    );
  }

  if (quiz.questions.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-8 text-sm text-slate-600">
        This quiz has no questions yet.{' '}
        <Link to="/assessments" className="font-semibold text-blue-600 hover:underline">
          Back to quizzes
        </Link>
      </div>
    );
  }

  // ----------------------------------------------------
  // RESULT VIEW
  // ----------------------------------------------------
  if (result) {
    const weakest = weakTopics[0];
    return (
      <div className="max-w-4xl mx-auto space-y-8 py-4">
        {/* Result Score Banner */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 shadow-xs text-center space-y-4">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
              result.passed ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
            }`}
          >
            {result.passed ? <Award className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
          </div>

          <div>
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                result.passed ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {result.passed ? 'Passed' : 'Not passed yet'}
            </span>
            <h1 className="text-3xl font-bold text-[#142D4E] tracking-tight mt-1">
              {quiz.title}: {result.score_percent}%
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Pass mark: {quiz.passing_score}% · Time: {Math.floor(result.time_spent_seconds / 60)}m{' '}
              {result.time_spent_seconds % 60}s
            </p>
          </div>

          <div className="max-w-md mx-auto grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div className="p-3 bg-[#F5F8FC] rounded-lg border border-slate-200/80">
              <span className="text-slate-400 block font-medium">Total Questions</span>
              <span className="text-slate-800 font-bold text-base font-mono tabular-nums">{result.total_questions}</span>
            </div>
            <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-100">
              <span className="text-emerald-700 block font-medium">Correct</span>
              <span className="text-emerald-800 font-bold text-base font-mono tabular-nums">{result.correct_count}</span>
            </div>
            <div className="p-3 bg-rose-50/60 rounded-lg border border-rose-100">
              <span className="text-rose-700 block font-medium">Incorrect</span>
              <span className="text-rose-800 font-bold text-base font-mono tabular-nums">
                {result.total_questions - result.correct_count}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={handleRetake}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" />
              <span>Retake Quiz</span>
            </button>
            <button
              onClick={() => navigate(`/learning/${quiz.course_id}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#142D4E] hover:bg-[#1a3860] rounded-lg shadow-2xs transition-colors"
            >
              <BookOpen className="w-4 h-4 text-sky-400" />
              <span>Return to Learning Room</span>
            </button>
          </div>
        </div>

        {/* Results by topic */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-3">
          <h2 className="text-base font-semibold text-[#142D4E]">Results by Topic</h2>
          <div className="space-y-2">
            {weakTopics.map((t) => (
              <div key={t.topic} className="flex items-center gap-3 text-xs">
                <span className="w-40 shrink-0 text-slate-700">{t.topic}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full ${t.percent >= quiz.passing_score ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${t.percent}%` }}
                  />
                </div>
                <span className="w-20 text-right font-mono tabular-nums text-slate-600">
                  {t.correct}/{t.total} ({t.percent}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Question-by-question review */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="pb-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-[#142D4E]">Question Review</h2>
            <p className="text-xs text-slate-500">Your answer, the correct answer and the explanation for each question</p>
          </div>

          <div className="space-y-6">
            {result.review.map((rev, idx) => (
              <div
                key={rev.question_id}
                className={`p-5 rounded-xl border ${
                  rev.is_correct ? 'bg-emerald-50/20 border-emerald-200' : 'bg-rose-50/20 border-rose-200'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-700">Question {idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500">{rev.topic}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      rev.is_correct ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {rev.is_correct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />{' '}
                        {rev.selected_choice_id === null ? 'Not answered' : 'Incorrect'}
                      </>
                    )}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900 leading-snug mb-3">{rev.question_text}</h3>

                <ul className="space-y-1.5 text-xs">
                  {rev.choices.map((choice) => {
                    const isCorrect = choice.id === rev.correct_choice_id;
                    const isChosen = choice.id === rev.selected_choice_id;
                    return (
                      <li
                        key={choice.id}
                        className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : isChosen
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <span>{choice.text}</span>
                        <span className="font-semibold shrink-0">
                          {isCorrect ? 'Correct answer' : isChosen ? 'Your answer' : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {rev.explanation && (
                  <div className="mt-3 p-3.5 rounded-lg bg-white border border-slate-200/80 text-xs text-slate-700 space-y-1">
                    <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Explanation:
                    </p>
                    <p className="leading-relaxed text-slate-600">{rev.explanation}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Revision recommendation, from the weakest topic in this attempt */}
        {weakest && weakest.percent < 100 && (
          <div className="bg-[#142D4E] text-white rounded-xl p-6 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center sm:text-left">
              <span className="text-xs uppercase font-mono tracking-wider text-sky-400">Suggested revision</span>
              <h3 className="text-base font-semibold text-white">{weakest.topic}</h3>
              <p className="text-xs text-slate-300">
                Your weakest topic in this attempt: {weakest.correct} of {weakest.total} correct. Review it before
                your next try.
              </p>
            </div>
            <button
              onClick={() => navigate(`/learning/${quiz.course_id}`)}
              className="px-4 py-2.5 text-xs font-semibold text-[#142D4E] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Open Course
            </button>
          </div>
        )}
      </div>
    );
  }

  // ----------------------------------------------------
  // TEST TAKING VIEW
  // ----------------------------------------------------
  const currentQuestion = quiz.questions[currentQuestionIndex];
  const answeredCount = Object.keys(selectedAnswers).length;
  const isLastQuestion = currentQuestionIndex === quiz.questions.length - 1;

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2">
      {/* Top Test Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="font-medium text-blue-600">{quiz.course_title}</span>
            <span aria-hidden="true">·</span>
            <span>Pass mark {quiz.passing_score}%</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-[#142D4E] tracking-tight">{quiz.title}</h1>
        </div>

        {/* Timer Box */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`px-3.5 py-1.5 rounded-lg text-white flex items-center gap-2 shadow-xs ${
              timeLeftSeconds <= 60 ? 'bg-rose-600' : 'bg-slate-900'
            }`}
          >
            <Clock className="w-4 h-4 text-sky-300" />
            <span className="font-mono text-sm font-semibold tabular-nums">{formatTimer(timeLeftSeconds)}</span>
          </div>

          <button
            onClick={() => {
              if (window.confirm('Exit the quiz? Your answers will not be saved.')) {
                navigate('/assessments');
              }
            }}
            className="text-xs text-slate-500 hover:text-slate-800 p-2"
          >
            Exit Quiz
          </button>
        </div>
      </div>

      {/* Question Jumper Navigation Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between gap-4 overflow-x-auto">
        <div className="flex items-center gap-2">
          {quiz.questions.map((q, idx) => {
            const isSelected = selectedAnswers[q.id] !== undefined;
            const isCurrent = idx === currentQuestionIndex;
            const isFlagged = flaggedQuestions.includes(q.id);

            return (
              <button
                key={q.id}
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`w-8 h-8 rounded-lg text-xs font-mono font-medium transition-colors relative shrink-0 ${
                  isCurrent
                    ? 'bg-[#142D4E] text-white'
                    : isSelected
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {idx + 1}
                {isFlagged && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border border-white" />
                )}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 font-mono shrink-0">
          Answered: {answeredCount}/{quiz.questions.length}
        </div>
      </div>

      {/* Main Question Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-mono font-semibold text-blue-600 uppercase">
            Question {currentQuestionIndex + 1} of {quiz.questions.length} · {currentQuestion.topic}
          </span>
          <button
            onClick={() => toggleFlagQuestion(currentQuestion.id)}
            className={`text-xs font-medium hover:underline ${
              flaggedQuestions.includes(currentQuestion.id) ? 'text-amber-600 font-semibold' : 'text-slate-500'
            }`}
          >
            {flaggedQuestions.includes(currentQuestion.id) ? '★ Flagged for Review' : '☆ Flag for Review'}
          </button>
        </div>

        <h2 className="text-base sm:text-lg font-bold text-[#142D4E] leading-relaxed">{currentQuestion.text}</h2>

        <div className="space-y-3 pt-2">
          {currentQuestion.choices.map((choice, optIdx) => {
            const isSelected = selectedAnswers[currentQuestion.id] === choice.id;
            return (
              <button
                key={choice.id}
                onClick={() => handleSelectChoice(currentQuestion.id, choice.id)}
                className={`w-full p-4 rounded-xl border text-left text-xs sm:text-sm transition-all flex items-start gap-3.5 ${
                  isSelected
                    ? 'bg-blue-50/70 border-blue-600 text-blue-900 shadow-2xs'
                    : 'bg-[#F5F8FC] border-slate-200/90 text-slate-800 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 text-xs font-mono ${
                    isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-500'
                  }`}
                >
                  {String.fromCharCode(65 + optIdx)}
                </div>
                <span className="leading-relaxed flex-1">{choice.text}</span>
              </button>
            );
          })}
        </div>
      </div>

      {submitError && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Could not submit: {submitError}</span>
        </div>
      )}

      {/* Bottom Question Controls */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex items-center justify-between gap-4">
        <button
          onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentQuestionIndex === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        {isLastQuestion ? (
          <button
            onClick={handleSubmitClick}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Grading…' : 'Submit Quiz'}</span>
          </button>
        ) : (
          <button
            onClick={() => setCurrentQuestionIndex((prev) => Math.min(quiz.questions.length - 1, prev + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#142D4E] hover:bg-[#1a3860] rounded-lg shadow-2xs transition-colors"
          >
            <span>Next Question</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default AssessmentTakingPage;
