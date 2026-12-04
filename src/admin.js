import { CONFIG } from "./config.js";
import { signInAsAdmin, getAdminSession, clearAdminSession } from "./auth.js";

const $ = (selector) => document.querySelector(selector);
const loginForm = $("#adminLoginForm");
const recoveryForm = $("#passwordRecoveryForm");

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const button = $("#adminLoginButton");
    const status = $("#adminStatus");
    const email = $("#adminEmail").value.trim();
    const password = $("#adminPassword").value;
    if (!email || !password) {
      status.dataset.state = "error";
      status.textContent = "Enter your email address and password.";
      return;
    }
    button.disabled = true;
    button.textContent = "Verifying access…";
    status.dataset.state = "info";
    status.textContent = "Connecting to Supabase securely…";
    try {
      const session = await signInAsAdmin(email, password);
      status.dataset.state = "success";
      status.textContent = "Administrator verified: " + session.email;
      loginForm.reset();
    } catch (error) {
      status.dataset.state = "error";
      status.textContent = error.message || "Sign-in failed. Please try again.";
      console.error("Admin sign-in failed:", error);
    } finally {
      button.disabled = false;
      button.textContent = "Sign in securely";
    }
  });
}

const existing = getAdminSession();
if (existing?.access_token && existing.expires_at > Date.now()) {
  const status = $("#adminStatus");
  if (status) {
    status.dataset.state = "success";
    status.textContent = "Administrator session available: " + existing.email;
  }
} else if (existing) {
  clearAdminSession();
}

/* Supabase recovery links may return tokens in the URL hash. */
const hashParams = new URLSearchParams(location.hash.slice(1));
if (hashParams.get("type") === "recovery" && hashParams.get("access_token") && loginForm && recoveryForm) {
  recoveryForm.hidden = false;
  loginForm.hidden = true;
  const heading = $("#admin-title");
  if (heading) heading.textContent = "Reset administrator password";
  $("#admin").scrollIntoView({ behavior: "smooth", block: "start" });
  recoveryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const password = $("#newAdminPassword").value;
    const confirmation = $("#confirmAdminPassword").value;
    const status = $("#passwordRecoveryStatus");
    const button = $("#passwordRecoveryButton");
    if (password !== confirmation) {
      status.dataset.state = "error";
      status.textContent = "The passwords do not match.";
      return;
    }
    button.disabled = true;
    button.textContent = "Updating password…";
    try {
      const response = await fetch(CONFIG.supabaseUrl + "/auth/v1/user", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          apikey: CONFIG.supabaseKey,
          Authorization: "Bearer " + hashParams.get("access_token")
        },
        body: JSON.stringify({ password })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.msg || payload.message || "Password update failed. Request a fresh recovery email.");
      status.dataset.state = "success";
      status.textContent = "Password updated. You can now sign in with your new password.";
      recoveryForm.reset();
      recoveryForm.hidden = true;
      loginForm.hidden = false;
      history.replaceState(null, "", location.pathname + "#admin");
    } catch (error) {
      status.dataset.state = "error";
      status.textContent = error.message || "Password update failed.";
    } finally {
      button.disabled = false;
      button.textContent = "Update password";
    }
  });
}
