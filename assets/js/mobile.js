// Phone-only helpers (see "Mobile layout" in site.css): a quick-action bar fixed to the foot of the screen
// (Call · Chat · Get quote) and Get a quote / Call / Sign in buttons under the links of the menu sheet.
// Both are hidden by CSS above 639px. The buttons drive the page's own controls, so nothing is duplicated:
// the header's quote button opens the drawer, #chatFab (chat.js) opens the chat, #acctLink (account.js) signs in.
(() => {
  const TEL = "tel:+63277455089";
  const quoteBtn = document.querySelector(".mast-right button[data-open-quote]"); // pages with the quote drawer
  const icon = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PHONE = icon('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>');
  const CHAT = icon('<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.4A7.5 7.5 0 1 1 20 11.5Z"/>');

  // ── Bottom bar ──
  const count = document.getElementById("quoteCount");
  const bar = document.createElement("nav");
  bar.className = "m-bar";
  bar.setAttribute("aria-label", "Quick actions");
  bar.innerHTML = `<a href="${TEL}">${PHONE}<span>Call</span></a>`
    + `<button type="button" data-m="chat">${CHAT}<span>Chat</span><i class="m-dot" hidden></i></button>`
    + (quoteBtn
      ? `<button type="button" class="q" data-m="quote">Get quote <b>${count ? count.textContent : "0"}</b></button>`
      : `<a class="q" href="equipment.html">Get a quote</a>`);
  document.body.appendChild(bar);
  document.body.classList.add("has-mbar");

  const chatBtn = bar.querySelector('[data-m="chat"]');
  const openChat = () => { const fab = document.getElementById("chatFab"); if (fab) fab.click(); else location.href = TEL; };
  chatBtn.addEventListener("click", openChat);
  bar.querySelector('[data-m="quote"]')?.addEventListener("click", () => quoteBtn.click());

  // Keep the bar's count and unread dot in step with the header and the chat bubble.
  if (count) new MutationObserver(() => { bar.querySelector(".q b").textContent = count.textContent; })
    .observe(count, { childList: true, characterData: true, subtree: true });
  addEventListener("load", () => {
    const dot = document.querySelector("#chatFab .chat-fab-dot");
    if (!dot) return;
    const sync = () => { bar.querySelector(".m-dot").hidden = dot.hidden; };
    new MutationObserver(sync).observe(dot, { attributes: true, attributeFilter: ["hidden"] }); sync();
  });

  // ── Menu sheet actions ──
  const sheetNav = document.querySelector("#sheet nav");
  if (sheetNav) {
    const box = document.createElement("div");
    box.className = "m-sheet-actions";
    box.innerHTML = (quoteBtn ? `<button type="button" class="p" data-m="quote">Get a quote</button>` : `<a class="p" href="equipment.html">Get a quote</a>`)
      + `<a href="${TEL}">${PHONE}Call us</a><button type="button" data-m="signin">Sign in</button>`;
    sheetNav.after(box);
    const closeSheet = () => document.getElementById("sheetClose")?.click();
    box.querySelector('[data-m="quote"]')?.addEventListener("click", () => { closeSheet(); quoteBtn.click(); });
    box.querySelector('[data-m="signin"]').addEventListener("click", () => {
      const acct = document.getElementById("acctLink");
      closeSheet();
      if (acct) acct.click(); else location.href = "account.html";
    });
  }
})();
