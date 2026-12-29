-- Allow the invitation Edge Function's service-role client to read and assign invited user profiles.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_profiles TO service_role;
