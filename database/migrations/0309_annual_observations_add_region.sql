ALTER TABLE annual_observations ADD COLUMN IF NOT EXISTS region text NOT NULL DEFAULT 'all';
