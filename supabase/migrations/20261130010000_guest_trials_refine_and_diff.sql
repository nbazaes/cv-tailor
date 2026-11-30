-- Add profile_data, job_description, and refinement_count to public.guest_trials
-- so guest visitors can inspect a real CV diff and try the skill-addition refinement flow (1x).

ALTER TABLE public.guest_trials
  ADD COLUMN IF NOT EXISTS profile_data JSONB,
  ADD COLUMN IF NOT EXISTS job_description TEXT,
  ADD COLUMN IF NOT EXISTS refinement_count INTEGER NOT NULL DEFAULT 0;
