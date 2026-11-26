-- Add docx_r2_key to tailored_cvs for OOXML (.docx) exports
ALTER TABLE public.tailored_cvs
ADD COLUMN IF NOT EXISTS docx_r2_key TEXT;
