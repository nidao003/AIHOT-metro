-- Re-add slug check constraint with objective third-party 'overview' slug.
ALTER TABLE annual_observations ADD CONSTRAINT annual_observations_slug_check CHECK (slug IN ('overview', 'business', 'commercial')) NOT VALID;
