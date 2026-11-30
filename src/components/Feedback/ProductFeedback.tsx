import React, { useEffect, useState } from 'react';
import { ThumbsUp, ThumbsDown, Loader2, CheckCircle } from 'lucide-react';
import type {
  FeedbackType,
  SchoolieFeedbackPayload,
  SchoolieFeedbackValue,
  FeedbackContextKey,
  SchoolieSourceEntryPoint,
} from '../../types/feedbackTypes';
import {
  submitFeedback,
  updateFeedback,
  getExistingFeedback,
} from '../../services/feedbackService';
import { FEEDBACK_REASONS } from './feedbackConstants';
import { telemetry } from '../../telemetry';
import { MOCK_CURRENT_USER } from '../../data/mockCurrentUser';

interface ProductFeedbackProps {
  feedbackType: FeedbackType;
  sourceEntryPoint: string;
  analysisIdentifier: string;
  variant: 'drawer' | 'dashboard';
  /** KPI the surface is about (KPI detail drawers, Schoolie KPI analysis). Matches feedbackCatalog KPI keys. */
  kpiIdentifier?: string;
  /** District-level vs single-school drawer */
  drawerType?: 'District' | 'Site';
  /** Version of the Schoolie prompt that produced the response. Omit for non-AI screens. */
  promptVersion?: number | null;
}

type SubmitState = 'idle' | 'submitting' | 'success' | 'error';

/**
 * "Was this helpful?" widget.
 *
 * The vote is saved the moment a thumb is clicked, so every click is counted even if the user
 * goes no further. An optional details section then opens — a comment for either vote, plus
 * reason chips for "not helpful" — and saving it updates the same record.
 */
export const ProductFeedback: React.FC<ProductFeedbackProps> = ({
  feedbackType,
  sourceEntryPoint,
  analysisIdentifier,
  variant,
  kpiIdentifier,
  drawerType,
  promptVersion = null,
}) => {
  const [feedbackValue, setFeedbackValue] = useState<SchoolieFeedbackValue | null>(null);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [existingFeedbackId, setExistingFeedbackId] = useState<string | null>(null);
  // Transient message after comments are sent (the vote itself is acknowledged in the details header)
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Last saved details, so "Cancel" can restore them
  const [savedDetails, setSavedDetails] = useState<{ reasons: string[]; comment: string }>({ reasons: [], comment: '' });

  const reasons = FEEDBACK_REASONS[feedbackType];

  useEffect(() => {
    if (!confirmation) return;
    const timer = setTimeout(() => setConfirmation(null), 5000);
    return () => clearTimeout(timer);
  }, [confirmation]);

  useEffect(() => {
    const checkExisting = async () => {
      try {
        const key: FeedbackContextKey = {
          userId: MOCK_CURRENT_USER.userId,
          districtId: MOCK_CURRENT_USER.districtId,
          sourceEntryPoint: sourceEntryPoint as SchoolieSourceEntryPoint,
          feedbackType,
          analysisIdentifier,
          kpiIdentifier,
          promptVersion,
        };
        const existing = await getExistingFeedback(key);
        if (existing) {
          setExistingFeedbackId(existing.feedbackId);
          setFeedbackValue(existing.feedbackValue);
          setSelectedReasons(existing.reasonCodes ?? []);
          setComment(existing.comment ?? '');
          setSavedDetails({ reasons: existing.reasonCodes ?? [], comment: existing.comment ?? '' });
          setSubmitState('success');
        }
      } catch {
        // Don't block the UI if the check fails
      }
    };
    checkExisting();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function buildPayload(
    value: SchoolieFeedbackValue,
    reasonCodes: string[],
    userComment: string
  ): SchoolieFeedbackPayload {
    return {
      userId: MOCK_CURRENT_USER.userId,
      districtId: MOCK_CURRENT_USER.districtId,
      platform: MOCK_CURRENT_USER.platform,
      sourceEntryPoint: sourceEntryPoint as SchoolieSourceEntryPoint,
      feedbackType,
      feedbackValue: value,
      analysisIdentifier,
      kpiIdentifier,
      drawerType,
      promptType: 'product_feedback',
      promptVersion,
      promptText: '',
      reasonCodes: reasonCodes.length > 0 ? reasonCodes : undefined,
      comment: userComment.trim() || undefined,
    };
  }

  async function save(
    value: SchoolieFeedbackValue,
    reasonCodes: string[],
    userComment: string,
    stage: 'vote' | 'details',
    voteChanged = false
  ): Promise<boolean> {
    setSubmitState('submitting');
    try {
      const payload = buildPayload(value, reasonCodes, userComment);
      const saved = existingFeedbackId
        // A changed vote goes back to 'new' so reviewers see it again
        ? await updateFeedback(existingFeedbackId, payload, { resetReview: voteChanged })
        : await submitFeedback(payload);
      setExistingFeedbackId(saved.feedbackId);
      setSavedDetails({ reasons: reasonCodes, comment: userComment });
      setSubmitState('success');
      setConfirmation(stage === 'details' ? 'Thanks, we got your comments.' : null);
      telemetry.trackUsage('schoolie_feedback_submitted', {
        module: 'feedback',
        component: 'ProductFeedback',
        userId: MOCK_CURRENT_USER.userId,
        districtId: MOCK_CURRENT_USER.districtId,
        properties: {
          stage,
          feedbackType,
          feedbackValue: value,
          sourceEntryPoint,
          analysisIdentifier,
          kpiIdentifier,
          promptVersion,
          reasonCodes,
          hasComment: userComment.trim().length > 0,
        },
      });
      return true;
    } catch {
      setSubmitState('error');
      return false;
    }
  }

  const handleVote = async (value: SchoolieFeedbackValue) => {
    // Clicking the current vote again just reopens the details
    if (value === feedbackValue && existingFeedbackId) {
      setDetailsOpen(true);
      return;
    }
    const voteChanged = feedbackValue !== null && existingFeedbackId !== null;
    setFeedbackValue(value);
    // Reasons and comments describe a specific vote, so they don't carry over to a new one
    setSelectedReasons([]);
    setComment('');
    setDetailsOpen(true);
    await save(value, [], '', 'vote', voteChanged);
  };

  const handleSaveDetails = async () => {
    if (!feedbackValue) return;
    const reasonCodes = feedbackValue === 'thumbs_down' ? selectedReasons : [];
    const ok = await save(feedbackValue, reasonCodes, comment, 'details');
    if (ok) setDetailsOpen(false);
  };

  const handleCancelDetails = () => {
    setSelectedReasons(savedDetails.reasons);
    setComment(savedDetails.comment);
    setDetailsOpen(false);
  };

  const toggleReason = (code: string) => {
    setSelectedReasons(prev =>
      prev.includes(code) ? prev.filter(r => r !== code) : [...prev, code]
    );
  };

  const isSubmitting = submitState === 'submitting';
  const isDown = feedbackValue === 'thumbs_down';
  const hasSavedDetails = savedDetails.comment.trim().length > 0 || savedDetails.reasons.length > 0;

  const content = (
    <>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <span className="text-sm text-gray-400">Was this helpful?</span>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleVote('thumbs_up')}
            disabled={isSubmitting}
            aria-label="Mark as helpful"
            aria-pressed={feedbackValue === 'thumbs_up'}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              feedbackValue === 'thumbs_up'
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700'
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${feedbackValue === 'thumbs_up' ? 'fill-green-500 text-green-500' : ''}`} />
            <span>Helpful</span>
          </button>

          <button
            onClick={() => handleVote('thumbs_down')}
            disabled={isSubmitting}
            aria-label="Mark as not helpful"
            aria-pressed={feedbackValue === 'thumbs_down'}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              feedbackValue === 'thumbs_down'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700'
            }`}
          >
            <ThumbsDown className={`w-4 h-4 ${feedbackValue === 'thumbs_down' ? 'fill-red-400 text-red-400' : ''}`} />
            <span>Not helpful</span>
          </button>
        </div>
      </div>

      {confirmation && !detailsOpen && (
        <div className="mt-3 flex items-center space-x-2 text-sm text-gray-400 animate-in fade-in duration-300">
          <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
          <span>{confirmation}</span>
        </div>
      )}

      {submitState === 'error' && (
        <p className="mt-2 text-xs text-red-500 animate-in fade-in duration-200">
          Couldn't save your feedback — please try again.
        </p>
      )}

      {/* Collapsed: offer to add or edit details */}
      {feedbackValue && !detailsOpen && existingFeedbackId && (
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-800"
        >
          {hasSavedDetails ? 'Edit your comment' : 'Add a comment'}
        </button>
      )}

      {/* Optional details */}
      {feedbackValue && detailsOpen && (
        <div className="mt-3 animate-in fade-in duration-200">
          {/* The vote is already saved; everything below is optional and sent with "Send" */}
          <div className="flex items-start space-x-2 text-sm mb-3">
            <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
            <p className="text-gray-500">
              Thanks, your vote is saved. Please tell us why.{' '}
              <span className="text-gray-400">(optional)</span>
            </p>
          </div>
          {isDown && (
            <>
              <div className="flex flex-wrap gap-2 mb-3">
                {reasons.map(reason => (
                  <button
                    key={reason.code}
                    onClick={() => toggleReason(reason.code)}
                    disabled={isSubmitting}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-all disabled:opacity-50 ${
                      selectedReasons.includes(reason.code)
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:text-gray-800'
                    }`}
                  >
                    {reason.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <textarea
            aria-label="Comment (optional)"
            value={comment}
            onChange={e => setComment(e.target.value)}
            disabled={isSubmitting}
            placeholder={isDown ? 'Tell us more about the issue...' : 'Tell us what worked well...'}
            rows={2}
            className="w-full text-sm border border-gray-200 rounded-lg p-3 resize-none text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 disabled:opacity-50 mb-3"
          />

          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveDetails}
              disabled={isSubmitting}
              className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <span>Send</span>
              )}
            </button>
            <button
              type="button"
              onClick={handleCancelDetails}
              disabled={isSubmitting}
              className="text-sm font-medium text-gray-500 hover:text-gray-700 disabled:opacity-50"
            >
              {hasSavedDetails ? 'Cancel' : 'Skip'}
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (variant === 'dashboard') {
    return (
      <div className="max-w-[480px] mx-auto py-2">
        {content}
      </div>
    );
  }

  return (
    <div className="mt-6 pt-5 border-t border-gray-100">
      {content}
    </div>
  );
};
