import React, { useEffect, useState } from 'react';
import { CheckCircle, ThumbsDown, ThumbsUp } from 'lucide-react';
import { REPORT_FEEDBACK_REASONS } from '../../constants/reportConstants';
import { FeedbackValue, ProductFeedbackProps } from '../../types/reports';

// Local-only feedback widget — the source app persists this to a Supabase
// `feedback` table; this build keeps it as UI-only optimistic state.
export const ProductFeedback: React.FC<ProductFeedbackProps> = ({ darkMode, variant }) => {
  const [feedbackValue, setFeedbackValue] = useState<FeedbackValue>(null);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  useEffect(() => {
    if (!submitted) return;
    setShowConfirmation(true);
    const timer = setTimeout(() => setShowConfirmation(false), 5000);
    return () => clearTimeout(timer);
  }, [submitted]);

  const handleThumbsUp = () => {
    setFeedbackValue('thumbs_up');
    setSelectedReasons([]);
    setSubmitted(true);
  };

  const handleThumbsDown = () => {
    if (feedbackValue === 'thumbs_down' && submitted) return;
    setFeedbackValue('thumbs_down');
    setSubmitted(false);
  };

  const toggleReason = (code: string) => {
    setSelectedReasons((prev) => (prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]));
  };

  const showReasonPanel = feedbackValue === 'thumbs_down' && !submitted;
  const otherSelected = selectedReasons.includes('other');
  // gray-400 on white is 2.54:1, under the 4.5:1 minimum (WCAG 1.4.3).
  const mutedText = darkMode ? 'text-gray-400' : 'text-gray-600';

  const content = (
    <>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <span className={`text-sm ${mutedText}`}>Was this helpful?</span>

        <div className="flex items-center space-x-2">
          {/* aria-pressed so the chosen vote isn't signalled by background
              colour alone (WCAG 1.4.1) and is readable as state (4.1.2) —
              the reason chips below already did this. */}
          <button
            type="button"
            onClick={handleThumbsUp}
            aria-label="Mark as helpful"
            aria-pressed={feedbackValue === 'thumbs_up'}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              feedbackValue === 'thumbs_up'
                ? darkMode ? 'bg-green-400/10 border-green-800 text-green-400' : 'bg-green-50 border-green-200 text-green-700'
                : darkMode ? 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
          >
            <ThumbsUp aria-hidden="true" className={`w-4 h-4 ${feedbackValue === 'thumbs_up' ? 'fill-green-600 text-green-600' : ''}`} />
            <span>Helpful</span>
          </button>

          <button
            type="button"
            onClick={handleThumbsDown}
            aria-label="Mark as not helpful"
            aria-pressed={feedbackValue === 'thumbs_down'}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              feedbackValue === 'thumbs_down'
                ? darkMode ? 'bg-red-400/10 border-red-800 text-red-400' : 'bg-red-50 border-red-200 text-red-700'
                : darkMode ? 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
          >
            <ThumbsDown aria-hidden="true" className={`w-4 h-4 ${feedbackValue === 'thumbs_down' ? 'fill-red-500 text-red-500' : ''}`} />
            <span>Not helpful</span>
          </button>
        </div>
      </div>

      {showConfirmation && (
        <div role="status" className={`mt-3 flex items-center space-x-2 text-sm animate-in fade-in duration-300 ${mutedText}`}>
          <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
          <span>Thanks for your feedback.</span>
        </div>
      )}

      {showReasonPanel && (
        <div className="mt-4 animate-in fade-in duration-200">
          <p className={`text-xs font-medium mb-2 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Why wasn't this helpful? <span className={mutedText}>(optional)</span>
          </p>

          <div className="flex flex-wrap gap-2 mb-3">
            {REPORT_FEEDBACK_REASONS.map((reason) => (
              <button
                key={reason.code}
                onClick={() => toggleReason(reason.code)}
                aria-pressed={selectedReasons.includes(reason.code)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  selectedReasons.includes(reason.code)
                    ? darkMode ? 'bg-indigo-400/10 border-indigo-700 text-indigo-300' : 'bg-indigo-50 border-indigo-300 text-indigo-700'
                    : darkMode ? 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                {reason.label}
              </button>
            ))}
          </div>

          {otherSelected && (
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              aria-label="Tell us more about the issue"
              placeholder="Tell us more about the issue..."
              rows={2}
              className={`w-full text-sm border rounded-lg p-3 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-200 mb-3 ${
                darkMode ? 'bg-gray-900 border-gray-700 text-gray-200 placeholder-gray-600' : 'border-gray-200 text-gray-700 placeholder-gray-400'
              }`}
            />
          )}

          <button
            onClick={() => setSubmitted(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <span>Submit Feedback</span>
          </button>
        </div>
      )}
    </>
  );

  if (variant === 'dashboard') {
    return <div className="max-w-[480px] mx-auto py-2">{content}</div>;
  }

  return <div className={`mt-6 pt-5 border-t ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>{content}</div>;
};

export default ProductFeedback;
