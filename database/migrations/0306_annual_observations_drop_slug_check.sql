-- Drop previous slug check constraint before updating 'official' -> 'overview'.
ALTER TABLE annual_observations DROP CONSTRAINT IF EXISTS annual_observations_slug_check;
