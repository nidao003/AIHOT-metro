-- Annual observations: automated yearly AI narratives paired with live dynamic aggregations.
-- Keyed by (year, slug) where year >= 2026 and slug in ('official', 'business', 'commercial').

CREATE TABLE IF NOT EXISTS annual_observations (
  id              bigserial PRIMARY KEY,
  year            integer NOT NULL CHECK (year >= 2026 AND year <= 2100),
  slug            text NOT NULL CHECK (slug IN ('official', 'business', 'commercial')),
  status          text NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'finalized')),
  window_start    timestamptz NOT NULL,
  window_end      timestamptz NOT NULL,
  source_count    integer NOT NULL DEFAULT 0,
  content         jsonb NOT NULL DEFAULT '{}'::jsonb,
  model           text,
  prompt_version  text,
  revision        integer NOT NULL DEFAULT 1,
  generated_at    timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (year, slug)
);
