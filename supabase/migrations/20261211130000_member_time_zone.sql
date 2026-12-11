-- Each person's time zone (IANA name, e.g. 'Europe/Berlin'), taken from their
-- device whenever they open the app. The MCP server uses it for "today" on the
-- calendar, since the Edge Function itself runs in UTC.
alter table public.household_members add column time_zone text;
