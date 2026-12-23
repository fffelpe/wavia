-- Match the private base tables in staging/bootstrap.sql. Run with the migration
-- owner after checking the target schema. Do not change public catalog or chat policies.
alter table wavia_private.mb_gate enable row level security;
alter table wavia_private.members enable row level security;
alter table wavia_private.modes enable row level security;
alter table wavia_private.favorites enable row level security;
alter table wavia_private.votes enable row level security;
alter table wavia_private.blocks enable row level security;
alter table wavia_private.pairs enable row level security;
alter table wavia_private.reports enable row level security;
alter table wavia_private.registration enable row level security;
alter table wavia_private.events enable row level security;

revoke all privileges on table
  wavia_private.mb_gate,
  wavia_private.members,
  wavia_private.modes,
  wavia_private.favorites,
  wavia_private.votes,
  wavia_private.blocks,
  wavia_private.pairs,
  wavia_private.reports,
  wavia_private.registration,
  wavia_private.events
from public, anon, authenticated;
