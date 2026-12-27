-- The read-only login the site's build uses to fetch the Personal Records page's numbers.
-- Apoorva runs this once in Supabase's SQL editor, on the traininglogs production database. It makes one
-- schema, two views and one login, all or nothing, and changes no table and no row. The last line shows the
-- login's new password, once: it goes into Cloudflare as the build secret WEBSITE_READER_PASSWORD, and
-- nowhere else. It is made here so it is never typed into a query, which the editor would save.
--
-- The login can read these two views and nothing else: no table, no note, no account detail and nobody
-- else's training. The views live outside `public`, so Supabase's web API doesn't serve them.
-- A traininglogs schema change that drops a column named here has to drop and remake the views.

create schema website;
revoke all on schema website from public;

do $$
declare
  owner uuid;
  password text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  -- The one person who logs workouts. Stops here if there is ever more than one.
  select distinct user_id into strict owner from public.workout_sessions;

  -- Every working set: which exercise, when, how heavy, how many full reps (the weaker side when each side
  -- was counted). Exercises measured only by time are left out.
  execute format($view$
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
    where ws.user_id = %L
      and ws.kind = 'working'
      and (l.id is null or 'reps' = any (l.measures))
  $view$, owner);

  execute format('create view website.sessions as select date, focus from public.workout_sessions where user_id = %L', owner);

  execute format('create role website_reader with login noinherit connection limit 3 password %L', password);
  perform set_config('website.password', password, true);
end $$;

alter role website_reader set default_transaction_read_only = on;
alter role website_reader set statement_timeout = '15s';
grant usage on schema website to website_reader;
grant select on website.sets, website.sessions to website_reader;

select current_setting('website.password') as website_reader_password;
