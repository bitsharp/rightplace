-- DEV ONLY: removes every fake user created by demo_activity.sql (profiles, declarations and follows cascade).
delete from auth.users where email like '%@demo.rightplace.invalid';
select cron.unschedule(jobid) from cron.job where jobname = 'dev-seed-milano-map';
drop function if exists private.dev_seed_milano_map();
