import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FeedbackRecord, FeedbackReviewStatus } from '../../../types/feedbackTypes';
import { updateFeedbackReview } from '../../../services/feedbackService';
import { USER_DISPLAY_NAMES } from '../../../data/mockFeedbackData';
import { MOCK_CURRENT_USER } from '../../../data/mockCurrentUser';
import { REVIEW_STATUSES, REVIEW_STATUS_LABELS, REVIEW_STATUS_STYLES, getReviewStatus } from './feedbackHelpers';

interface Props {
  record: FeedbackRecord;
  onSaved: (record: FeedbackRecord) => void;
}

/**
 * Internal review of one feedback record: a status (New / Reviewed / Actioned) and a single
 * editable note, e.g. "Talked to the customer". Not visible to the person who left the feedback.
 */
const FeedbackReviewPanel: React.FC<Props> = ({ record, onSaved }) => {
  const [status, setStatus] = useState<FeedbackReviewStatus>(getReviewStatus(record));
  const [note, setNote] = useState(record.reviewNote ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Reset when a different record is opened
  useEffect(() => {
    setStatus(getReviewStatus(record));
    setNote(record.reviewNote ?? '');
    setError(false);
    setJustSaved(false);
  }, [record.feedbackId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(false), 3000);
    return () => clearTimeout(t);
  }, [justSaved]);

  const dirty = status !== getReviewStatus(record) || note.trim() !== (record.reviewNote ?? '');

  const handleSave = async () => {
    setSaving(true);
    setError(false);
    try {
      const saved = await updateFeedbackReview(record.feedbackId, {
        status,
        note,
        reviewedBy: MOCK_CURRENT_USER.userId,
      });
      onSaved(saved);
      setJustSaved(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const reviewerName = record.reviewedBy ? (USER_DISPLAY_NAMES[record.reviewedBy] ?? record.reviewedBy) : null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-5 py-3">
      <h4 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Review</h4>

      <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs mb-3" role="radiogroup" aria-label="Review status">
        {REVIEW_STATUSES.map((s, i) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={status === s}
            onClick={() => setStatus(s)}
            disabled={saving}
            className={`flex-1 px-3 py-1.5 font-medium transition-colors ${i > 0 ? 'border-l border-gray-200' : ''} ${
              status === s ? REVIEW_STATUS_STYLES[s] : 'bg-white text-gray-500 hover:bg-gray-50'
            }`}
          >
            {REVIEW_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <label htmlFor={`review-note-${record.feedbackId}`} className="block text-xs font-medium text-gray-500 mb-1">
        Note <span className="font-normal text-gray-400">(internal)</span>
      </label>
      <textarea
        id={`review-note-${record.feedbackId}`}
        value={note}
        onChange={e => setNote(e.target.value)}
        disabled={saving}
        rows={3}
        placeholder="e.g. Talked to the customer, fix planned for next release"
        className="w-full text-sm border border-gray-200 rounded-lg p-3 resize-none text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 disabled:opacity-50"
      />

      <div className="flex items-center justify-between gap-3 mt-2">
        <p className="text-[11px] text-gray-400">
          {justSaved
            ? 'Saved.'
            : reviewerName && record.reviewedAt
              ? `Last updated by ${reviewerName} · ${new Date(record.reviewedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
              : 'Not reviewed yet'}
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {saving && <Loader2 className="w-3 h-3 animate-spin" />}
          Save
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-500">Couldn't save the review — please try again.</p>}
    </div>
  );
};

export default FeedbackReviewPanel;
