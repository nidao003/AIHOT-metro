-- Validate the updated slug check constraint on annual_observations.
ALTER TABLE annual_observations VALIDATE CONSTRAINT annual_observations_slug_check;
