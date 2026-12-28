CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS annual_observations_year_slug_region_key ON annual_observations (year, slug, region);
