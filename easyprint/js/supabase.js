import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Supabase publishable key: safe to expose in browser code when RLS is enabled.
const SUPABASE_URL = "https://ihulvgfuhzynthafjfay.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_IYw1ZujLv44V0ovTqL0ieg_EUePVMWb";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
