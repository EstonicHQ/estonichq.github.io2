import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200, origin = "*") {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Origin": origin,
      "Content-Type": "application/json",
      "Vary": "Origin",
    },
  });
}

function allowedOrigin(origin: string | null): string {
  if (!origin) return "*";
  const allowed =
    origin === "https://estonichq.github.io" ||
    origin === "https://estonichq.lovable.app" ||
    origin === "http://localhost:5173" ||
    origin === "http://localhost:3000" ||
    /^https:\/\/[a-z0-9-]+\.lovable\.app$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin);
  return allowed ? origin : "https://estonichq.github.io";
}

Deno.serve(async (request) => {
  const origin = allowedOrigin(request.headers.get("origin"));

  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }

  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed." }, 405, origin);
  }

  try {
    const body = await request.json();
    const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!/^[a-z0-9_]{3,24}$/.test(username) || password.length < 1 || password.length > 512) {
      return jsonResponse(
        { ok: false, error: "Incorrect email/username or password." },
        400,
        origin,
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Missing required Supabase Edge Function environment variables.");
      return jsonResponse({ ok: false, error: "Username sign-in is not configured yet." }, 500, origin);
    }

    // The service-role client stays inside this Edge Function and never reaches the browser.
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (profileError || !profile) {
      return jsonResponse(
        { ok: false, error: "Incorrect email/username or password." },
        401,
        origin,
      );
    }

    const { data: userResult, error: userError } = await admin.auth.admin.getUserById(profile.id);
    const email = userResult.user?.email;

    if (userError || !email) {
      return jsonResponse(
        { ok: false, error: "Incorrect email/username or password." },
        401,
        origin,
      );
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: signInResult, error: signInError } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !signInResult.session) {
      return jsonResponse(
        { ok: false, error: "Incorrect email/username or password." },
        401,
        origin,
      );
    }

    return jsonResponse({
      ok: true,
      access_token: signInResult.session.access_token,
      refresh_token: signInResult.session.refresh_token,
    }, 200, origin);
  } catch (error) {
    console.error("Username sign-in failed:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ ok: false, error: "Could not sign in right now. Please try again." }, 400, origin);
  }
});
