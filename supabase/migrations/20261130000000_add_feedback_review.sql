-- Product Feedback review notes.
-- Lets internal reviewers mark a feedback record as Reviewed or Actioned and leave one editable note
-- (e.g. "Talked to the customer"). One current note per record, no history, by design.

ALTER TABLE feedback
  ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS review_note   TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by   TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at   TIMESTAMPTZ;

ALTER TABLE feedback
  ADD CONSTRAINT feedback_review_status_check
  CHECK (review_status IN ('new', 'reviewed', 'actioned'));

CREATE INDEX IF NOT EXISTS idx_feedback_review_status ON feedback(review_status);
