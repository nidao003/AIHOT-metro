-- Every admin read is a calendar-day range over time.
CREATE INDEX CONCURRENTLY IF NOT EXISTS api_events_created_idx
  ON api_events (created_at);
