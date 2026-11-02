-- API and MCP access, one row per request (kind='api') and per tool call (kind='mcp'). Separate from
-- analytics_events because the reader page and the machine surfaces share no dimensions beyond time
-- and place, and the reader queries must not scan a row for every image proxy hit.
CREATE TABLE api_events (
  id          bigserial PRIMARY KEY,
  kind        text NOT NULL,
  surface     text,
  route       text NOT NULL,
  tool        text,
  method      text,
  status      smallint,
  duration_ms integer,
  client      text,
  user_agent  text,
  is_bot      boolean NOT NULL DEFAULT false,
  ip          text,
  country     text,
  region      text,
  city        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
