// Chat bubble, bottom right of every page (the same as Golfcarts.ph's). A visitor writes to the team, gets the
// automatic reply, and sees staff answers here (admin.html → Chat). Their browser keeps the conversation's id and
// secret token, so it carries on across pages and visits; the database (supabase/add-chat.sql) checks the token.
(() => {
  const sb = window.gmDB;
  if (!sb) return;
  const KEY = "gm-chat";
  const chat = { id: null, token: null, seen: 0, messages: [], open: false, sending: false, polled: 0 };
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wide = () => innerWidth >= 768;
  try { Object.assign(chat, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* starts empty */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ id: chat.id, token: chat.token, seen: chat.seen })); } catch (e) { /* not kept */ } };

  document.body.insertAdjacentHTML("beforeend", `
    <button type="button" id="chatFab" class="chat-fab" aria-expanded="false" aria-controls="chatPanel" aria-label="Chat with us">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.4A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke-width="2.6"/></svg>
      <span class="chat-fab-dot" hidden></span>
    </button>
    <section id="chatPanel" class="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chatTitle" hidden data-lenis-prevent>
      <header class="chat-head">
        <div><h2 id="chatTitle" class="chat-title">Chat with us</h2><p class="chat-sub">The Groundmasters.ph team</p></div>
        <button type="button" class="chat-close" aria-label="Close the chat"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>
      </header>
      <div id="chatBody" class="chat-body"></div>
    </section>`);
  const fab = document.getElementById("chatFab"), panel = document.getElementById("chatPanel"), body = document.getElementById("chatBody");

  function toggle(open) {
    chat.open = open === undefined ? panel.hidden : open;
    panel.hidden = !chat.open;
    fab.setAttribute("aria-expanded", String(chat.open));
    document.body.classList.toggle("chat-open", chat.open);
    if (!chat.open) { fab.focus({ preventScroll: true }); return; }
    render();
    if (chat.id) poll();
    const first = panel.querySelector("textarea, input");
    if (first && wide()) first.focus({ preventScroll: true });
  }
  fab.addEventListener("click", () => toggle());
  panel.querySelector(".chat-close").addEventListener("click", () => toggle(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.open) toggle(false); });

  function messagesHtml() {
    if (!chat.messages.length) return `<p class="chat-note" role="status">Loading…</p>`;
    return chat.messages.map((m) => `<div class="chat-msg ${m.sender === "visitor" ? "us" : "them"}">
      <p class="chat-msg-body">${esc(m.body)}</p>
      <p class="chat-msg-meta">${m.sender === "auto" ? "Automatic reply · " : m.sender === "staff" ? "Groundmasters.ph · " : ""}${new Date(m.created_at).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })}</p>
    </div>`).join("");
  }

  function render() {
    body.classList.toggle("is-start", !chat.id);
    if (!chat.id) {
      body.innerHTML = `
        <div class="chat-msgs"><div class="chat-msg them"><p class="chat-msg-body">Hi! Ask us anything about our equipment, prices, demos, parts or service, and our team will answer you here.</p></div></div>
        <form class="chat-start" novalidate>
          <label><span>Your name</span><input name="name" required maxlength="80" autocomplete="name"></label>
          <label><span>Email or mobile <em>(optional)</em></span><input name="contact" maxlength="120" autocomplete="email"></label>
          <label><span>Message</span><textarea name="body" required rows="3" maxlength="2000"></textarea></label>
          <p class="chat-error" role="alert"></p>
          <button type="submit" class="chat-btn">Start chat</button>
        </form>`;
      body.querySelector("form").addEventListener("submit", start);
      return;
    }
    body.innerHTML = `
      <div class="chat-msgs" id="chatMsgs" aria-live="polite">${messagesHtml()}</div>
      <form class="chat-compose">
        <textarea name="body" rows="1" maxlength="2000" required placeholder="Write a message" aria-label="Your message"></textarea>
        <button type="submit" class="chat-send" aria-label="Send"><svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3.4 2.6a.75.75 0 0 0-1 .9L4.3 10l-1.9 6.5a.75.75 0 0 0 1 .9l14-6.7a.75.75 0 0 0 0-1.4l-14-6.7ZM5.6 10.75h5.65a.75.75 0 0 0 0-1.5H5.6L4.3 4.6 15.4 10 4.3 15.4l1.3-4.65Z"/></svg></button>
      </form>
      <p class="chat-error" role="alert"></p>`;
    const form = body.querySelector(".chat-compose");
    form.addEventListener("submit", send);
    form.body.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    const box = document.getElementById("chatMsgs");
    box.scrollTop = box.scrollHeight;
  }

  // Reads the conversation: new messages when the chat is open, or the dot on the bubble when a reply came in
  async function poll() {
    chat.polled = Date.now();
    const { data, error } = await sb.rpc("chat_fetch", { p_id: chat.id, p_token: chat.token });
    if (error) return;
    if (!data.length) { Object.assign(chat, { id: null, token: null, seen: 0, messages: [] }); save(); if (chat.open) render(); return; } // removed by the team
    const changed = data.length !== chat.messages.length;
    chat.messages = data;
    const last = data[data.length - 1].id;
    if (chat.open && last !== chat.seen) { chat.seen = last; save(); }
    fab.querySelector(".chat-fab-dot").hidden = chat.open || !data.some((m) => m.sender === "staff" && m.id > chat.seen);
    const box = document.getElementById("chatMsgs");
    if (box && changed) {
      const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      box.innerHTML = messagesHtml();
      if (atEnd) box.scrollTop = box.scrollHeight;
    }
  }

  async function start(e) {
    e.preventDefault();
    const form = e.target, error = form.querySelector(".chat-error"), button = form.querySelector("button");
    const name = form.name.value.trim(), contact = form.contact.value.trim(), text = form.body.value.trim();
    if (!name) { error.textContent = "Enter your name."; form.name.focus(); return; }
    if (!text) { error.textContent = "Write your message."; form.body.focus(); return; }
    if (chat.sending) return;
    chat.sending = true; button.disabled = true; error.textContent = "";
    const { data, error: failed } = await sb.rpc("chat_start", { p_name: name, p_contact: contact, p_page: location.pathname + location.search, p_body: text });
    chat.sending = false; button.disabled = false;
    if (failed || !data || !data[0]) {
      error.textContent = failed && /enter|too many/i.test(failed.message) ? failed.message : "Your message could not be sent. Please try again, or call (02) 7745-5089.";
      return;
    }
    Object.assign(chat, { id: data[0].id, token: data[0].token, messages: [] });
    save(); render(); await poll();
    const box = body.querySelector(".chat-compose textarea");
    if (box && wide()) box.focus({ preventScroll: true });
  }

  async function send(e) {
    e.preventDefault();
    const form = e.target, text = form.body.value.trim(), error = body.querySelector(".chat-error");
    if (!text || chat.sending) return;
    chat.sending = true; error.textContent = "";
    const { error: failed } = await sb.rpc("chat_send", { p_id: chat.id, p_token: chat.token, p_body: text });
    chat.sending = false;
    if (failed) { error.textContent = /too fast|enter/i.test(failed.message) ? failed.message : "Your message could not be sent. Please try again."; return; }
    form.body.value = "";
    await poll();
    const box = document.getElementById("chatMsgs");
    if (box) box.scrollTop = box.scrollHeight;
  }

  if (chat.id) poll();
  // Every 5 seconds while the chat is open; every 30 while it's closed, for the dot on the bubble
  setInterval(() => { if (chat.id && !document.hidden && (chat.open || Date.now() - chat.polled > 30000)) poll(); }, 5000);
})();
