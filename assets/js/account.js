// Member accounts, as on Golfcarts.ph (supabase/add-members.sql). The header's account button opens one sign-up /
// log-in box for everyone: customers become Members (their requests in account.html, the quote form filled in for
// them), and staff who log in here go to admin.html with their role. A staff email that signs up gets only a password.
(() => {
  const sb = window.gmDB;
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const here = (page) => location.href.replace(/[#?].*$/, "").replace(/[^/]*$/, "") + page;
  const acct = (window.gmAccount = { ready: false, user: null, member: null, staff: null });
  const first = (name) => String(name || "").trim().split(/\s+/)[0];

  // ---------- Header button ----------
  const right = document.querySelector(".mast-right");
  if (right) right.insertAdjacentHTML("afterbegin", `
    <button type="button" class="acct-link" id="acctLink" aria-haspopup="dialog">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>
      <span class="acct-label">Sign in</span>
    </button>`);
  const link = document.getElementById("acctLink");
  function refreshHeader() {
    if (!link) return;
    const label = acct.staff ? "Admin" : acct.member ? `Hi, ${first(acct.member.name)}` : "Sign in";
    link.querySelector(".acct-label").textContent = label;
    link.setAttribute("aria-label", acct.staff ? `Admin (${acct.user.email})` : acct.member ? `Your Member account (${acct.member.name})` : "Sign in or become a Member");
  }
  link?.addEventListener("click", () => {
    if (acct.staff) location.href = "admin.html";
    else if (acct.member) location.href = "account.html";
    else open("signup");
  });

  // ---------- The dialog: signup, login, forgot (email a reset link), reset (choose a new password), sent ----------
  document.body.insertAdjacentHTML("beforeend", `
    <div class="acct-bg" id="acctBg" hidden></div>
    <section class="acct-modal" id="acctModal" role="dialog" aria-modal="true" aria-labelledby="acctTitle" hidden data-lenis-prevent></section>`);
  const modal = document.getElementById("acctModal"), bg = document.getElementById("acctBg");
  let mode = "signup", reason = "", sentText = "", returnFocus = null;

  const pw = (label, auto, extra = "") => `<label><span class="acct-row">${label}${extra}</span>
    <span class="acct-pw"><input name="password" type="password" required minlength="${auto === "new-password" ? 8 : 1}" autocomplete="${auto}"><button type="button" data-showpw aria-pressed="false">Show</button></span>
    ${auto === "new-password" ? `<small>At least 8 characters.</small>` : ""}</label>`;
  const STEPS = {
    signup: { title: "Become a Member", sub: "Free and optional: you can request a quote without an account.", button: "Create account",
      body: () => `<div class="acct-two"><label><span>Full name</span><input name="name" required autocomplete="name" maxlength="120"></label>
        <label><span>Mobile number</span><input name="phone" required type="tel" autocomplete="tel" maxlength="40" placeholder="0917 000 0000"></label></div>
        <label><span>Club / company / agency <em>(optional)</em></span><input name="organization" autocomplete="organization" maxlength="160"></label>
        <label><span>Email</span><input name="email" required type="email" autocomplete="email"></label>
        ${pw("Password", "new-password")}
        <label class="acct-check"><input type="checkbox" name="news" checked> <span>Send me news and offers from Groundmasters.ph</span></label>` },
    login: { title: "Log in", sub: "Members and Groundmasters.ph staff sign in here.", button: "Log in",
      body: () => `<label><span>Email</span><input name="email" required type="email" autocomplete="email"></label>
        ${pw("Password", "current-password", `<button type="button" class="acct-linkbtn" data-mode="forgot">Forgot password?</button>`)}` },
    forgot: { title: "Reset your password", sub: "Enter your account's email and we'll send you a link to choose a new password.", button: "Email me a reset link",
      body: () => `<label><span>Email</span><input name="email" required type="email" autocomplete="email"></label>` },
    reset: { title: "Choose a new password", sub: "You'll stay logged in on this device.", button: "Save new password", body: () => pw("New password", "new-password") },
    sent: { title: "Check your email", sub: "", body: () => `<p class="acct-sent">${esc(sentText)}</p><p class="acct-sub">Nothing after a few minutes? Check your spam folder.</p>` },
  };
  const PERKS = ["Every request and its status in one place", "The quote form filled in for you", "Faster quotations from our sales team", "News and offers, if you want them"];

  function render() {
    const s = STEPS[mode], tabs = mode === "signup" || mode === "login";
    modal.innerHTML = `
      <aside class="acct-side" aria-hidden="true">
        <img src="assets/gm-logo.png" alt="" class="acct-logo">
        <p class="acct-side-title">One account for every machine you're considering.</p>
        <ul>${PERKS.map((p) => `<li>${p}</li>`).join("")}</ul>
      </aside>
      <div class="acct-main">
        <div class="acct-top">
          ${tabs ? `<div class="acct-tabs" role="tablist" aria-label="Sign up or log in">
            <button type="button" role="tab" data-mode="signup" aria-selected="${mode === "signup"}">Sign up</button>
            <button type="button" role="tab" data-mode="login" aria-selected="${mode === "login"}">Log in</button></div>` : "<span></span>"}
          <button type="button" class="acct-close" data-close aria-label="Close"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>
        </div>
        <h2 id="acctTitle" class="acct-title">${s.title}</h2>
        ${s.sub ? `<p class="acct-sub">${s.sub}</p>` : ""}
        ${reason && tabs ? `<p class="acct-reason">${esc(reason)}</p>` : ""}
        ${s.button ? `<form class="acct-form" novalidate>${s.body()}<p class="acct-error" role="alert"></p><button type="submit" class="cta acct-submit">${s.button}</button>
          ${mode === "signup" ? `<p class="acct-foot">Already a member? <button type="button" class="acct-linkbtn" data-mode="login">Log in</button> · <button type="button" class="acct-linkbtn" data-mode="forgot">Forgot password?</button></p>` : ""}
          ${mode === "login" ? `<p class="acct-foot">New here? <button type="button" class="acct-linkbtn" data-mode="signup">Create an account</button></p>` : ""}
          ${mode === "forgot" ? `<p class="acct-foot"><button type="button" class="acct-linkbtn" data-mode="login">Back to log in</button></p>` : ""}
        </form>` : `<div class="acct-form">${s.body()}<button type="button" class="cta acct-submit" data-mode="login">Back to log in</button></div>`}
      </div>`;
    const input = modal.querySelector(".acct-main input");
    if (input && innerWidth >= 768) setTimeout(() => input.focus(), 0);
  }
  function open(m = "signup", why = "") {
    if (!sb) return alert("Accounts aren't available on this page right now. You can still request a quote.");
    if (modal.hidden) returnFocus = document.activeElement;
    mode = m; reason = why; render();
    modal.hidden = bg.hidden = false;
    document.documentElement.classList.add("acct-locked");
    window.lenis?.stop?.();
  }
  function close() {
    if (modal.hidden) return;
    modal.hidden = bg.hidden = true;
    document.documentElement.classList.remove("acct-locked");
    window.lenis?.start?.();
    returnFocus?.focus?.({ preventScroll: true });
  }
  window.openAccount = open;
  bg.addEventListener("click", close);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) close(); });
  modal.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.close !== undefined) return close();
    if (b.dataset.mode) {
      // Keep the email already typed when switching between sign up, log in and forgot password
      const typed = modal.querySelector("input[type=email]")?.value || "";
      open(b.dataset.mode, reason);
      const next = modal.querySelector("input[type=email]");
      if (next && typed && !next.value) next.value = typed;
      return;
    }
    if (b.dataset.showpw !== undefined) {
      const input = b.previousElementSibling, show = input.type === "password";
      input.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-pressed", String(show));
    }
  });

  function authMessage(err) {
    const m = err.message || String(err);
    if (/invalid login credentials/i.test(m)) return "That email and password don't match.";
    if (/email not confirmed/i.test(m)) return "Confirm your email first: open the link we sent to your inbox.";
    if (/already registered/i.test(m)) return "This email already has an account. Log in instead, or reset your password.";
    if (/rate limit|too many/i.test(m)) return "Too many tries. Wait a minute and try again.";
    if (/password/i.test(m) && /least|short|weak/i.test(m)) return "Choose a longer password (8 characters or more).";
    return m;
  }
  function sent(text) { sentText = text; open("sent"); }

  modal.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, err = f.querySelector(".acct-error"), button = f.querySelector(".acct-submit");
    err.textContent = "";
    const email = (f.email?.value || "").trim().toLowerCase(), password = f.password?.value || "";
    button.disabled = true;
    try {
      if (mode === "signup") {
        if (!f.email.reportValidity()) return;
        // A staff email needs only a password: staff get the admin, not a member profile
        const { data: staff } = await sb.rpc("is_staff_email", { check_email: email });
        if (staff) {
          if (!f.password.reportValidity()) return;
          const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: here("admin.html") } });
          if (error) throw error;
          if (data.user && data.user.identities && !data.user.identities.length) throw new Error("already registered");
          return sent(`${email} is a staff email. We sent a link to confirm it; open it, then log in to reach the admin.`);
        }
        if (!f.reportValidity()) return;
        const name = f.name.value.trim();
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: here("account.html"),
          data: { name, phone: f.phone.value.trim(), organization: f.organization.value.trim(), news: f.news.checked } } });
        if (error) throw error;
        if (data.user && data.user.identities && !data.user.identities.length) throw new Error("already registered");
        if (data.session) { await load(data.user); close(); return toast(`Welcome, ${first(name)}. Your Member account is ready.`); }
        return sent(`We sent a link to ${email}. Open it to confirm your account, then log in.`);
      }
      if (mode === "login") {
        if (!f.reportValidity()) return;
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await load(data.user);
        if (acct.staff) { location.href = "admin.html"; return; }
        close();
        toast(acct.member ? `Welcome back, ${first(acct.member.name)}.` : "You are logged in.");
      }
      if (mode === "forgot") {
        if (!f.reportValidity()) return;
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: here("account.html") });
        if (error) throw error;
        sent(`If ${email} has an account, a link to choose a new password is on its way.`);
      }
      if (mode === "reset") {
        if (!f.reportValidity()) return;
        const { data, error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        history.replaceState(null, "", location.pathname + location.search);
        await load(data.user);
        if (acct.staff) { location.href = "admin.html"; return; }
        close(); toast("Your new password is saved.");
      }
    } catch (error) {
      err.textContent = authMessage(error);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });

  function toast(text) {
    let t = document.getElementById("acctToast");
    if (!t) { document.body.insertAdjacentHTML("beforeend", `<p class="acct-toast" id="acctToast" role="status" aria-live="polite"></p>`); t = document.getElementById("acctToast"); }
    t.textContent = text; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3800);
  }
  window.gmToast = toast;

  // ---------- Who is signed in ----------
  async function load(user) {
    acct.user = user || null; acct.member = acct.staff = null;
    if (user) {
      try {
        const { data: role } = await sb.rpc("staff_role");
        if (role) acct.staff = { email: user.email, role };
        else {
          const { data } = await sb.from("gm_members").select("*").eq("id", user.id).maybeSingle();
          acct.member = data || null;
        }
      } catch (e) { /* the tables may not be set up yet */ }
    }
    acct.ready = true;
    refreshHeader(); prefill();
    document.dispatchEvent(new CustomEvent("gm-account", { detail: acct }));
  }
  window.gmRefreshHeader = refreshHeader;
  window.gmReloadAccount = () => sb.auth.getUser().then(({ data }) => load(data.user));
  window.gmSignOut = async () => { await sb.auth.signOut(); await load(null); toast("You are logged out."); };

  // The quote form, filled in for a Member (only empty fields)
  function prefill() {
    const m = acct.member, f = document.getElementById("quoteForm");
    if (!m || !f) return;
    for (const [k, v] of [["name", m.name], ["org", m.organization], ["email", m.email], ["phone", m.phone]]) if (f[k] && !f[k].value && v) f[k].value = v;
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-quote], [data-open-demo], [data-request-type]")) setTimeout(prefill, 0); });

  if (!sb) { refreshHeader(); return; }
  // A password-reset link signs the person in for that one step: ask for the new password
  const recovering = /type=recovery/.test(location.hash);
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") setTimeout(() => open("reset"), 0);
    if (event === "SIGNED_IN" && session && (!acct.user || acct.user.id !== session.user.id)) setTimeout(() => load(session.user), 0);
  });
  sb.auth.getSession().then(({ data }) => { load(data.session ? data.session.user : null); if (recovering) open("reset"); });
})();
