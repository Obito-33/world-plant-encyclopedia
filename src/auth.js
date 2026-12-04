import { CONFIG } from "./config.js";

const SESSION_KEY = "worldplants_admin_session";

export function getAdminSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function signInAsAdmin(email, password) {
  const response = await fetch(`${CONFIG.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: CONFIG.supabaseKey
    },
    body: JSON.stringify({ email, password })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.msg || payload.message || payload.error_description || "Sign-in failed. Check your email and password.");
  }

  const verify = await fetch(`${CONFIG.supabaseUrl}/rest/v1/rpc/is_plant_admin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: CONFIG.supabaseKey,
      Authorization: `Bearer ${payload.access_token}`
    },
    body: "{}"
  });
  if (!verify.ok) {
    throw new Error("Could not verify admin permission. Check that the admin SQL setup ran successfully.");
  }
  const isAdmin = await verify.json();
  if (isAdmin !== true) {
    throw new Error("This account does not have World Plants administrator access.");
  }

  const session = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    expires_at: Date.now() + Number(payload.expires_in || 3600) * 1000,
    email: payload.user?.email || email
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}
