-- Route ranking and per-surface trends read one kind over a range.
CREATE INDEX CONCURRENTLY IF NOT EXISTS api_events_route_idx
  ON api_events (kind, route, created_at);
