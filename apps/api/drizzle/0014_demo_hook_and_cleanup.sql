-- Custom SQL migration file, put your code below! --
-- Anonymous sign-ins (the demo sandbox) need no invite code; every other sign-up still does.
CREATE OR REPLACE FUNCTION public.before_user_created_invite(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  invite text := upper(trim(coalesce(event->'user'->'user_metadata'->>'invite_code', '')));
BEGIN
  IF coalesce((event->'user'->>'is_anonymous')::boolean, false) THEN
    RETURN '{}'::jsonb;
  END IF;

  IF invite = '' THEN
    RETURN jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'invite_required'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.invite_codes WHERE code = invite AND used_count < max_uses
  ) THEN
    RETURN jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'invite_invalid'));
  END IF;

  RETURN '{}'::jsonb;
END;
$$;
--> statement-breakpoint
-- Hourly: delete anonymous users older than 24 hours; their plan, diary, reviews, budget and usage go with them (ON DELETE CASCADE).
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
--> statement-breakpoint
SELECT cron.schedule(
  'delete-expired-demo-users',
  '17 * * * *',
  $$DELETE FROM auth.users WHERE is_anonymous AND created_at < now() - interval '24 hours'$$
);