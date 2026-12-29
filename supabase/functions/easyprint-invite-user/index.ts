import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowed = origin === "https://easyprint-rust.vercel.app"
    || /^https:\/\/easyprint-[a-z0-9-]+-jnlflrdlz\.vercel\.app$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://easyprint-rust.vercel.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function respond(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return respond(req, { error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return respond(req, { error: "Sign in is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing Supabase server environment configuration.");
    return respond(req, { error: "Invitation service is not configured." }, 500);
  }

  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!anonKey) {
    console.error("Missing Supabase anon key configuration.");
    return respond(req, { error: "Invitation service is not configured." }, 500);
  }

  // Validate the caller with their JWT, then use the admin client for privileged operations.
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) {
    console.error("Invitation auth validation failed:", callerError?.message || "No user returned");
    return respond(req, { error: "Your session is invalid. Please sign in again." }, 401);
  }

  const { data: callerProfile, error: profileError } = await adminClient
    .from("user_profiles")
    .select("role")
    .eq("id", callerData.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Invitation staff profile lookup failed:", profileError.message);
    return respond(req, { error: "Could not verify staff permissions. Please try again." }, 500);
  }
  if (callerProfile?.role !== "staff") {
    console.warn("Invitation denied: caller is not staff", { userId: callerData.user.id, role: callerProfile?.role ?? null });
    return respond(req, { error: "Only authorized printing staff can invite users." }, 403);
  }

  let payload: { email?: string; fullName?: string; role?: string; redirectTo?: string };
  try {
    payload = await req.json();
  } catch {
    return respond(req, { error: "Invalid request body." }, 400);
  }

  const email = String(payload.email || "").trim().toLowerCase();
  const fullName = String(payload.fullName || "").trim().slice(0, 100);
  const role = String(payload.role || "student").trim().toLowerCase();
  if (role !== "student" && role !== "staff") {
    return respond(req, { error: "Choose a valid account role." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return respond(req, { error: "Enter a valid email address." }, 400);
  }

  // Keep redirects pinned to the production EasyPrint origin.
  const requestOrigin = req.headers.get("Origin") || "";
  const appOrigin = requestOrigin === "https://easyprint-rust.vercel.app" || /^https:\/\/easyprint-[a-z0-9-]+-jnlflrdlz\.vercel\.app$/.test(requestOrigin)
    ? requestOrigin
    : "https://easyprint-rust.vercel.app";
  const redirectTo = `${appOrigin}/?auth=update-password`;
  const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: fullName ? { full_name: fullName } : {},
  });

  if (error) {
    const message = /already|registered|exists/i.test(error.message)
      ? "That email address may already have an EasyPrint account."
      : "The invitation could not be sent. Please try again.";
    console.error("Invitation failed:", error.message);
    return respond(req, { error: message }, 400);
  }

  const profileValues: { id: string; role: string; full_name?: string } = {
    id: data.user.id,
    role,
  };
  if (fullName) profileValues.full_name = fullName;

  const { error: roleError } = await adminClient
    .from("user_profiles")
    .upsert(profileValues, { onConflict: "id" });

  if (roleError) {
    console.error("Could not assign invited account role:", roleError.message);
    // Roll back the newly invited auth user so the invitation cannot be accepted with the wrong role.
    await adminClient.auth.admin.deleteUser(data.user.id);
    return respond(req, { error: "The invitation could not be completed because the selected role was not saved." }, 500);
  }

  return respond(req, { success: true, role });
});
