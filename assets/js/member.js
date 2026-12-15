// account.html: a Member's page (supabase/add-members.sql) — their requests and their status, and their details.
// Who is signed in comes from account.js (window.gmAccount and its "gm-account" event).
(() => {
  const sb = window.gmDB, box = document.getElementById("memberPage"), intro = document.getElementById("acctIntro");
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const day = (iso) => new Date(iso).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  const STATUS = { New: "Received", Contacted: "We've contacted you", Quoted: "Quotation sent", Sold: "Ordered", Lost: "Closed" };

  async function paint(acct) {
    if (!sb) { intro.textContent = "Accounts aren't available on this page right now."; return; }
    if (acct.staff) {
      intro.textContent = `You're signed in as Groundmasters.ph staff (${acct.staff.email}).`;
      box.innerHTML = `<div class="member-actions"><a class="cta" href="admin.html">Go to the admin</a> <button type="button" class="member-out" data-out>Log out</button></div>`;
      return;
    }
    if (!acct.user) {
      intro.textContent = "Log in or become a Member to see your requests and their status, and to have the quote form filled in for you.";
      box.innerHTML = `<div class="member-actions"><button type="button" class="cta" data-open="signup">Become a Member</button> <button type="button" class="member-out" data-open="login">Log in</button></div>`;
      return;
    }
    if (!acct.member) {
      intro.textContent = `You're signed in as ${acct.user.email}, but this account has no Member profile yet.`;
      box.innerHTML = `<p class="member-note">Accounts made before Member sign-up existed have no profile. Contact us at <a href="mailto:info@sjkguahan.com">info@sjkguahan.com</a> and we'll sort it out.</p>
        <div class="member-actions"><button type="button" class="member-out" data-out>Log out</button></div>`;
      return;
    }
    const m = acct.member;
    intro.textContent = `Hi, ${m.name.split(/\s+/)[0]}. Your requests and your details, in one place.`;
    box.innerHTML = `<div class="member-grid">
      <div><h2 class="member-h">Your requests</h2><div id="memberReqs"><p class="member-note">Loading…</p></div>
        <p class="member-actions"><a class="cta" href="equipment.html">Request a quote</a></p></div>
      <form class="member-card" id="memberForm">
        <h2 class="member-h">Your details</h2>
        <label><span>Full name</span><input name="name" required maxlength="120" value="${esc(m.name)}" autocomplete="name"></label>
        <label><span>Club / company / agency</span><input name="organization" maxlength="160" value="${esc(m.organization)}" autocomplete="organization"></label>
        <label><span>Mobile number</span><input name="phone" maxlength="40" value="${esc(m.phone)}" autocomplete="tel"></label>
        <label><span>Email</span><input value="${esc(m.email)}" disabled></label>
        <label class="acct-check"><input type="checkbox" name="news"${m.news ? " checked" : ""}> <span>Send me news and offers</span></label>
        <p class="form-status" id="memberStatus" role="status" aria-live="polite"></p>
        <button class="cta" type="submit">Save details</button>
        <button type="button" class="member-out" data-out>Log out</button>
        <p class="member-note">Member since ${day(m.joined_at)}.</p>
      </form>
    </div>`;
    const { data, error } = await sb.from("gm_inquiries").select("reference, type, items, notes, status, created_at").eq("member_id", m.id).order("created_at", { ascending: false });
    const reqs = document.getElementById("memberReqs");
    if (!reqs) return;
    if (error) { reqs.innerHTML = `<p class="member-note">Your requests couldn't be loaded: ${esc(error.message)}</p>`; return; }
    reqs.innerHTML = data.length ? `<ul class="member-reqs">${data.map((r) => `<li>
        <div class="mr-top"><strong>${esc(r.type)}</strong><span class="mr-status s-${esc(r.status)}">${esc(STATUS[r.status] || r.status)}</span></div>
        <p>${(r.items || []).length ? r.items.map((i) => `${esc(i.qty)} × ${esc(i.brand)} ${esc(i.model)}`).join(", ") : "No equipment selected"}</p>
        <small>${esc(r.reference)} · sent ${day(r.created_at)}</small>
      </li>`).join("")}</ul>`
      : `<p class="member-note">No requests yet. Requests you send while logged in show here, with their status.</p>`;
  }

  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.open) window.openAccount?.(b.dataset.open);
    if (b.dataset.out !== undefined) await window.gmSignOut?.();
  });
  box.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, status = document.getElementById("memberStatus"), button = f.querySelector("[type=submit]");
    if (!f.reportValidity()) return;
    button.disabled = true; status.className = "form-status"; status.textContent = "";
    const change = { name: f.name.value.trim(), organization: f.organization.value.trim(), phone: f.phone.value.trim(), news: f.news.checked };
    const { error } = await sb.from("gm_members").update(change).eq("id", window.gmAccount.member.id);
    button.disabled = false;
    if (error) { status.className = "form-status err"; status.textContent = `Not saved: ${error.message}`; return; }
    Object.assign(window.gmAccount.member, change);
    status.className = "form-status ok"; status.textContent = "Saved.";
    window.gmRefreshHeader?.();
  });

  document.addEventListener("gm-account", (e) => paint(e.detail));
  if (window.gmAccount?.ready) paint(window.gmAccount);
  else if (!sb) paint({});
})();
