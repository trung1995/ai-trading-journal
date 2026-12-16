-- Supabase "Before User Created" hook: sign-up requires a valid, unused invite code.
-- It only checks the code; the API redeems it after the user exists (it needs user_id).
CREATE OR REPLACE FUNCTION public.before_user_created_invite(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  invite text := upper(trim(coalesce(event->'user'->'user_metadata'->>'invite_code', '')));
BEGIN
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
GRANT EXECUTE ON FUNCTION public.before_user_created_invite(jsonb) TO supabase_auth_admin;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.before_user_created_invite(jsonb) FROM authenticated, anon, public;