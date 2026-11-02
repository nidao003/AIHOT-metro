-- MCP tool calls are ranked by tool name.
CREATE INDEX CONCURRENTLY IF NOT EXISTS api_events_tool_idx
  ON api_events (kind, tool, created_at) WHERE tool IS NOT NULL;
