-- The read-only login the site's build uses to fetch the Personal Records page's numbers.
-- Run once on the traininglogs production database, with Apoorva's yes, as the postgres role:
--   psql -v owner="'<their users.id>'" -f scripts/website-reader.sql
-- It makes one schema, two views and one login. It changes no table and no row.
--
-- The login can read these two views and nothing else: no table, no note, no account detail and nobody
-- else's training. The views live outside `public`, so Supabase's web API doesn't serve them.
-- A traininglogs schema change that drops a column named here has to drop and remake the views.

begin;

create schema website;
revoke all on schema website from public;

-- Every working set: which exercise, when, how heavy, how many full reps (the weaker side when each side
-- was counted). Exercises measured only by time are left out.
create view website.sets as
select
  coalesce(l.name, c.name) as exercise,
  coalesce(l.equipment, c.equipment) as equipment,
  s.date,
  ws.weight_kg,
  coalesce(ws.reps_full, least(ws.left_reps_full, ws.right_reps_full)) as reps
from public.workout_session_sets ws
join public.workout_session_exercises e on e.user_id = ws.user_id and e.id = ws.session_exercise_id
join public.workout_sessions s on s.user_id = e.user_id and s.id = e.session_id
left join public.custom_exercises c on c.user_id = e.user_id and c.id = e.custom_exercise_id
left join public.library_exercises l on l.id = coalesce(e.library_exercise_id, c.linked_library_exercise_id)
where ws.user_id = :owner
  and ws.kind = 'working'
  and (l.id is null or 'reps' = any (l.measures));

create view website.sessions as
select s.date, s.focus from public.workout_sessions s where s.user_id = :owner;

-- No password yet, so nobody can sign in with it until Apoorva sets one.
create role website_reader with login noinherit connection limit 3;
alter role website_reader set default_transaction_read_only = on;
alter role website_reader set statement_timeout = '15s';
grant usage on schema website to website_reader;
grant select on website.sets, website.sessions to website_reader;

commit;
