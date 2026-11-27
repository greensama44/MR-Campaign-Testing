/* =====================================================================
   MEGA REWARDS · 12 DAYS OF CHRISTMAS — LOGIN-AWARE ENTRY SYSTEM
   ---------------------------------------------------------------------
   What it does
   • Checks whether the visitor is already logged in to Mega Rewards.
   • Logged in  → no sign-up form. They see "Welcome back" and enter the
                  giveaway with one tap (or see their entries if already in).
   • Logged out → they see the registration form, plus a "Log in" link that
                  brings them straight back to the same giveaway afterwards.
   • Logged in but email not verified → they can still enter, but are told
                  to verify (T&Cs: only verified subscribers can win).

   How to connect it to the real Mega Rewards backend
   1. Fill in API below with your real endpoints (same-site cookies are sent
      with every request via credentials:"include").
   2. Set MODE to "live" (or leave "auto": live on megarewards.au, demo
      everywhere else, e.g. the Vercel test link).
   Expected responses (adapt the 4 small mappers in `adapt` if yours differ):
     GET  API.me                → { loggedIn, firstName, email, emailVerified }
     GET  API.entry(day)        → { entered, entries, maxEntries }
     POST API.enter(day)        → { entered, entries, maxEntries }
     POST API.register  (JSON)  → { ok, firstName, email }   (sets session cookie)
   ===================================================================== */
(function (global) {
  "use strict";

  /* ---------------- CONFIG: edit these ---------------- */
  const MODE = "auto"; // "auto" | "live" | "demo"
  const API = {
    me:       "https://megarewards.au/api/me",
    entry:    day => `https://megarewards.au/api/giveaways/12-days-2026/day-${day}/entry`,
    enter:    day => `https://megarewards.au/api/giveaways/12-days-2026/day-${day}/entries`,
    register: "https://megarewards.au/api/register",
    logout:   "https://megarewards.au/logout",
    login:    "https://megarewards.au/login",
    loginReturnParam: "redirect", // megarewards.au/login?redirect=<this page>
  };
  const MAX_ENTRIES = 4;
  /* ---------------------------------------------------- */

  const live = MODE === "live" || (MODE === "auto" && /(^|\.)megarewards\.au$/.test(location.hostname));

  /* map your API's field names here if they differ */
  const adapt = {
    user:  r => r && r.loggedIn ? { first: r.firstName, email: r.email, verified: !!r.emailVerified } : null,
    entry: r => ({ entered: !!(r && r.entered), entries: (r && r.entries) || 0, max: (r && r.maxEntries) || MAX_ENTRIES }),
  };

  async function call(url, opts = {}) {
    const res = await fetch(url, { credentials: "include", headers: { "Accept": "application/json", ...(opts.body ? { "Content-Type": "application/json" } : {}) }, ...opts });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`Mega Rewards API ${res.status}`);
    return res.json();
  }

  /* ---------- demo backend (localStorage) for the test link ---------- */
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem("mmx_" + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("mmx_" + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem("mmx_" + k); } catch (e) {} },
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const demo = {
    async me() { await wait(250); const u = ls.get("user"); return u ? { loggedIn: true, firstName: u.first, email: u.email, emailVerified: u.verified !== false } : { loggedIn: false }; },
    async entry(day) { await wait(150); const e = ls.get("entries_" + day) || (ls.get("entered_" + day) ? 1 : 0); return { entered: e > 0, entries: e, maxEntries: MAX_ENTRIES }; },
    async enter(day) { await wait(400); if (!ls.get("user")) return null; const e = Math.max(1, ls.get("entries_" + day) || 0); ls.set("entries_" + day, e); ls.set("entered_" + day, true); return { entered: true, entries: e, maxEntries: MAX_ENTRIES }; },
    async register(d) { await wait(500); ls.set("user", { first: d.first, email: d.email, verified: false }); return { ok: true, firstName: d.first, email: d.email }; },
    async logout() { ls.del("user"); },
  };

  const MegaAuth = {
    isLive: live,
    async getUser() { return adapt.user(live ? await call(API.me) : await demo.me()); },
    async getEntry(day) { return adapt.entry(live ? await call(API.entry(day)) : await demo.entry(day)); },
    async enter(day) { const r = live ? await call(API.enter(day), { method: "POST", body: "{}" }) : await demo.enter(day); if (!r) throw new Error("not-logged-in"); return adapt.entry(r); },
    async register(data) { return live ? call(API.register, { method: "POST", body: JSON.stringify(data) }) : demo.register(data); },
    async logout() { if (live) location.href = API.logout + "?" + API.loginReturnParam + "=" + encodeURIComponent(location.href); else await demo.logout(); },
    loginUrl() { return `${API.login}?${API.loginReturnParam}=${encodeURIComponent(location.href)}`; },
    /* demo-only helpers for the preview bar */
    demoLogin(first = "Sarah", email = "sarah@example.com", verified = true) { ls.set("user", { first, email, verified }); },
    demoLogout() { ls.del("user"); },
  };

  global.MegaAuth = MegaAuth;
})(window);
