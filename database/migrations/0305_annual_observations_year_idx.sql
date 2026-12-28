-- Index annual observations by year descending and slug.
CREATE INDEX CONCURRENTLY IF NOT EXISTS annual_observations_year_idx
  ON annual_observations (year DESC, slug);
