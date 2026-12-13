// admin.html → Chat: the conversations from the website's chat bubble (supabase/add-chat.sql), as in Golfcarts.ph's
// admin. Super admins, sales and marketing read and answer them; the database checks the role on every call.
// Uses admin.html's sb, $, esc and role.
(() => {
  const CHAT_ROLES = ["master", "sales", "marketing"];
  const POLL = 8000;
  const st = { threads: null, messages: {}, settings: null, open: null, filter: "open", error: "", timer: 0 };
  const box = () => $("chatAdmin");
  const unread = (t) => t.last_sender === "visitor" && (!t.staff_read_at || new Date(t.staff_read_at) < new Date(t.last_message_at));
  const time = (iso) => {
    const d = new Date(iso), today = new Date().toDateString() === d.toDateString();
    return today ? d.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  };

  // Tabs: Requests and Chat
  document.querySelector(".adm-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    document.querySelectorAll(".adm-tabs [data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
    $("tabRequests").hidden = b.dataset.tab !== "requests";
    $("tabChat").hidden = b.dataset.tab !== "chat";
    if (b.dataset.tab === "chat") load();
  });

  window.startChatAdmin = () => {
    if (!CHAT_ROLES.includes(role)) return;
    $("chatTabBtn").hidden = false;
    // Marketing has no access to requests: open on Chat for them
    if (role === "marketing") $("chatTabBtn").click();
    load();
    clearInterval(st.timer);
    st.timer = setInterval(() => { if (!document.hidden) load(); }, POLL);
  };

  async function load() {
    const [threads, settings] = await Promise.all([
      sb.from("chat_threads").select("*").order("last_message_at", { ascending: false }).limit(500),
      sb.from("chat_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
    if (threads.error) { st.error = threads.error.message; return paint(); }
    st.error = ""; st.threads = threads.data; st.settings = settings.data;
    if (st.open != null) await loadMessages(st.open);
    paint();
  }
  async function loadMessages(id) {
    const { data, error } = await sb.from("chat_messages").select("*").eq("thread_id", id).order("id");
    if (error) throw error;
    st.messages[id] = data;
    const t = st.threads.find((x) => x.id === id);
    if (t && unread(t)) { await sb.rpc("chat_mark_read", { p_thread: id }); t.staff_read_at = new Date().toISOString(); }
  }

  // Repaints without losing a reply being typed or the scroll position
  function paint() {
    const n = (st.threads || []).filter(unread).length;
    $("chatCount").textContent = n; $("chatCount").hidden = !n;
    if ($("tabChat").hidden) return;
    // Leave the page alone while someone is editing the automatic reply
    if (box().querySelector("#chatAutoForm")?.contains(document.activeElement)) return;
    const typing = box().querySelector("#chatReply")?.value || "";
    const focused = document.activeElement?.id === "chatReply";
    const msgs = box().querySelector("#chatMsgsAdmin");
    const atEnd = !msgs || msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40;
    const prevTop = msgs ? msgs.scrollTop : 0;
    const autoOpen = box().querySelector(".chat-auto")?.open;
    box().innerHTML = render();
    const reply = box().querySelector("#chatReply");
    if (reply) { reply.value = typing; if (focused) reply.focus(); }
    const m = box().querySelector("#chatMsgsAdmin");
    if (m) m.scrollTop = atEnd ? m.scrollHeight : prevTop;
    if (autoOpen) box().querySelector(".chat-auto").open = true;
    $("chatSummary").textContent = st.threads
      ? `${st.threads.filter((t) => t.status === "open").length} open conversation(s), ${n} waiting for a reply.`
      : "Messages from the chat bubble on the website.";
  }

  function contactHtml(c) {
    if (!c) return "No contact given";
    if (/@/.test(c)) return `<a href="mailto:${esc(c)}">${esc(c)}</a>`;
    if (/^[\d\s()+-]{7,}$/.test(c)) return `<a href="tel:${esc(c.replace(/[^\d+]/g, ""))}">${esc(c)}</a>`;
    return esc(c);
  }

  function render() {
    if (st.error) return /chat_threads|does not exist|schema cache/i.test(st.error)
      ? `<p class="empty-list">The chat isn't in the database yet. Run supabase/add-chat.sql in the Supabase SQL Editor.</p>`
      : `<p class="empty-list">Couldn't load chats: ${esc(st.error)}</p>`;
    if (!st.threads) return `<p class="empty-list">Loading…</p>`;
    const s = st.settings || { auto_reply: "", auto_reply_on: false };
    const list = st.threads.filter((t) => st.filter === "all" || t.status === st.filter);
    const count = (f) => st.threads.filter((t) => f === "all" || t.status === f).length;
    const t = st.threads.find((x) => x.id === st.open);
    const messages = t ? st.messages[t.id] || [] : [];
    return `
      <details class="chat-auto">
        <summary>Automatic reply <span>${s.auto_reply_on ? "On" : "Off"}</span></summary>
        <form id="chatAutoForm">
          <p class="sub" style="margin:0">Sent right after a visitor's first message, before anyone on the team answers.</p>
          <label class="chk"><input type="checkbox" name="on"${s.auto_reply_on ? " checked" : ""}> Send the automatic reply</label>
          <textarea name="text" rows="3" maxlength="2000" aria-label="Automatic reply">${esc(s.auto_reply)}</textarea>
          <div><button class="btn" type="submit">Save</button>${s.updated_by ? ` <small class="muted">Last changed by ${esc(s.updated_by)}</small>` : ""}</div>
        </form>
      </details>
      <div class="chat-admin${t ? " is-open" : ""}">
        <div class="chat-side">
          <div class="counts" style="margin:0;padding:10px;border-bottom:1px solid var(--line)">${[["open", "Open"], ["closed", "Closed"], ["all", "All"]].map(([id, label]) =>
            `<button type="button" data-filter="${id}" aria-pressed="${st.filter === id}">${label} (${count(id)})</button>`).join("")}</div>
          <div class="chat-list">${list.length ? list.map((x) => `
            <button type="button" class="chat-item${x.id === st.open ? " on" : ""}${unread(x) ? " unread" : ""}" data-open="${x.id}">
              <span class="ci-top"><strong>${esc(x.name)}</strong><small>${time(x.last_message_at)}</small></span>
              <span class="ci-last">${x.last_sender === "staff" ? "You: " : ""}${esc(x.last_body)}</span>
            </button>`).join("") : `<p class="chat-none">No ${st.filter === "all" ? "" : st.filter + " "}chats.</p>`}</div>
        </div>
        <div class="chat-convo">${t ? `
          <div class="chat-convo-head">
            <button type="button" class="btn ghost chat-back" data-open="">&larr; All chats</button>
            <div class="who-chat"><strong>${esc(t.name)}</strong>${t.status === "closed" ? ` <span class="pill">Closed</span>` : ""}
              <small>${contactHtml(t.contact)}${t.page ? ` · from ${esc(t.page)}` : ""} · started ${new Date(t.created_at).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small></div>
            <button type="button" class="btn ghost" data-status="${t.status === "open" ? "closed" : "open"}">${t.status === "open" ? "Close chat" : "Reopen"}</button>
          </div>
          <div class="chat-msgs-admin" id="chatMsgsAdmin">${messages.map((m) => `
            <div class="cm ${m.sender}">
              <p>${esc(m.body)}</p>
              <small>${m.sender === "auto" ? "Automatic reply" : m.sender === "staff" ? esc(m.staff_email || "Staff") : esc(t.name)} · ${time(m.created_at)}</small>
            </div>`).join("") || `<p class="chat-none">Loading…</p>`}</div>
          <form class="chat-reply" id="chatReplyForm">
            <textarea id="chatReply" name="body" rows="2" maxlength="2000" required placeholder="Write a reply. Enter sends, Shift+Enter adds a line." aria-label="Reply to ${esc(t.name)}"></textarea>
            <button class="btn" type="submit">Send</button>
          </form>` : `<p class="chat-none" style="padding:40px 16px">Pick a chat to read and answer it.</p>`}
        </div>
      </div>`;
  }

  async function open(id) {
    st.open = id;
    paint();
    if (id == null) return;
    try { await loadMessages(id); } catch (err) { alert(`Could not load the chat: ${err.message}`); return; }
    const m = () => box().querySelector("#chatMsgsAdmin");
    paint();
    if (m()) m().scrollTop = m().scrollHeight;
  }

  box().addEventListener("click", async (e) => {
    const f = e.target.closest("[data-filter]");
    if (f) { st.filter = f.dataset.filter; return paint(); }
    const o = e.target.closest("[data-open]");
    if (o) return open(o.dataset.open ? +o.dataset.open : null);
    const s = e.target.closest("[data-status]");
    if (s) {
      const { error } = await sb.rpc("chat_set_status", { p_thread: st.open, p_status: s.dataset.status });
      if (error) return alert(`Not changed: ${error.message}`);
      const t = st.threads.find((x) => x.id === st.open);
      if (t) t.status = s.dataset.status;
      if (s.dataset.status === "closed" && st.filter === "open") st.open = null;
      paint();
    }
  });
  box().addEventListener("keydown", (e) => {
    if (e.target.id === "chatReply" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); }
  });
  box().addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target, button = form.querySelector("button[type=submit]");
    if (form.id === "chatReplyForm") {
      const body = form.body.value.trim();
      if (!body || button.disabled) return;
      button.disabled = true;
      const { error } = await sb.rpc("chat_reply", { p_thread: st.open, p_body: body });
      button.disabled = false;
      if (error) return alert(`Not sent: ${error.message}`);
      form.body.value = "";
      await load();
      const m = box().querySelector("#chatMsgsAdmin");
      if (m) m.scrollTop = m.scrollHeight;
    }
    if (form.id === "chatAutoForm") {
      const { data: u } = await sb.auth.getUser();
      const change = { auto_reply: form.text.value.trim(), auto_reply_on: form.on.checked, updated_by: u.user?.email || "", updated_at: new Date().toISOString() };
      if (change.auto_reply_on && !change.auto_reply) return alert("Write the automatic reply, or turn it off.");
      const { error } = await sb.from("chat_settings").update(change).eq("id", 1);
      if (error) return alert(`Not saved: ${error.message}`);
      st.settings = { ...st.settings, ...change };
      paint();
    }
  });
})();
