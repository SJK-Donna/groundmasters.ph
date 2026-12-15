// admin.html → Quotations and Price book (supabase/add-quotations.sql), as in Golfcarts.ph's admin: sales build a
// priced quotation from the price book, it is approved by its gross profit, and it is printed to PDF for the
// customer. The database checks every role and every step; this page only hides what a role can't use.
// Uses admin.html's sb, $, esc, when and role.
(() => {
  const st = {
    me: "", parts: [], brands: {}, pricing: null, quotes: [], loaded: false, error: "",
    filter: "open", q: null, saved: "", find: { brand: "", text: "" },
    book: { brand: "", kind: "", text: "", edit: null, limit: 100 },
  };
  const STATUS = { draft: "Draft", submitted: "Waiting for approval", approved: "Approved", returned: "Returned", sent: "Sent" };
  const canPrepare = () => role === "master" || role === "sales";
  const canPrice = () => role === "master" || role === "pricing";
  const n = (v) => (v === "" || v == null || isNaN(+v) ? 0 : +v);
  const r2 = (v) => Math.round(v * 100) / 100;
  const peso = (v) => "₱" + n(v).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v) => `${(Math.round(v * 100) / 100).toFixed(2)}%`;
  const day = (iso) => new Date(iso).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  // ---------- Pricing math (the same as supabase/add-quotations.sql and the SJK App's brand tools) ----------
  const brandOf = (b) => st.brands[b] || { landed_pct: 0, gp_pct: 25, round_unit: 1000 };
  function landed(line, rates) {
    const rate = line.currency === "PHP" ? 1 : n((rates || {})[line.currency]);
    return r2(n(line.cost) * rate * (1 + n(line.landed_pct) / 100) + n(line.local_php));
  }
  function targetPrice(line, rates, vat, gp) {
    const l = landed(line, rates);
    if (!l) return 0;
    const raw = (l * (1 + vat / 100)) / (1 - Math.min(gp, 99) / 100);
    const step = line.kind === "unit" ? n(brandOf(line.brand).round_unit) || 1000 : 10;
    return Math.ceil(raw / step) * step;
  }
  const lineGp = (price, cost, vat) => (price > 0 ? ((price / (1 + vat / 100) - cost) / (price / (1 + vat / 100))) * 100 : 0);
  function totals(q) {
    const lines = q.lines || [];
    const sub = lines.reduce((s, l) => s + n(l.price_php) * n(l.qty || 1), 0);
    const cost = lines.reduce((s, l) => s + landed(l, q.rates) * n(l.qty || 1), 0);
    const total = sub - n(q.discount_php);
    const net = total / (1 + n(q.vat_pct) / 100);
    return { sub, cost, total, vat: total - net, net, gp: total > 0 ? ((net - cost) / net) * 100 : 0 };
  }
  function approvalFor(gp) {
    const p = st.pricing;
    if (!p) return "";
    const g = Math.round(gp * 100) / 100;
    if (g < n(p.gp_floor)) return `Under ${p.gp_floor}% GP: needs approval from ${(p.approvers_low || []).join(" or ")}.`;
    if (g <= n(p.gp_review)) return `${p.gp_floor}–${p.gp_review}% GP: needs approval from ${(p.approvers_mid || []).join(" or ")}.`;
    return `Over ${p.gp_review}% GP: approved when you submit it.`;
  }
  // A price-book item as a quotation line, priced at its target GP
  function lineFrom(part, qty, q) {
    const b = brandOf(part.brand);
    const line = { part_id: part.id, brand: part.brand, pn: part.pn, description: part.description, kind: part.kind, qty: qty || 1,
      currency: part.currency, cost: part.cost, landed_pct: n(b.landed_pct), local_php: n(part.local_php), manual: false };
    line.gp_target = part.gp_pct != null ? n(part.gp_pct) : n(b.gp_pct);
    line.price_php = targetPrice(line, q.rates, n(q.vat_pct), line.gp_target);
    return line;
  }

  // ---------- Loading ----------
  async function allParts() {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("gm_parts").select("*").order("brand").order("kind", { ascending: false }).order("description").range(from, from + 999);
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }
  async function load() {
    try {
      const [parts, brands, pricing, quotes] = await Promise.all([
        allParts(),
        sb.from("gm_brand_pricing").select("*").order("brand"),
        sb.from("gm_pricing").select("*").eq("id", 1).maybeSingle(),
        sb.from("gm_quotations").select("*").order("created_at", { ascending: false }).limit(500),
      ]);
      for (const r of [brands, pricing, quotes]) if (r.error) throw r.error;
      st.parts = parts; st.brands = Object.fromEntries(brands.data.map((b) => [b.brand, b])); st.pricing = pricing.data; st.quotes = quotes.data;
      st.error = ""; st.loaded = true;
    } catch (err) {
      st.error = err.message || String(err);
    }
  }
  const missing = () => /gm_parts|gm_quotations|gm_pricing|does not exist|schema cache/i.test(st.error);
  const errorHtml = () => (missing()
    ? `<p class="empty-list">Quotations aren't in the database yet. Run supabase/add-quotations.sql in the Supabase SQL Editor, then the price book file (see scripts/import-price-books.js).</p>`
    : `<p class="empty-list">Couldn't load: ${esc(st.error)}</p>`);

  window.startQuotesAdmin = async (user) => {
    st.me = (user.email || "").toLowerCase();
    if (!["master", "pricing", "sales"].includes(role)) return;
    $("quotesTabBtn").hidden = false; $("bookTabBtn").hidden = false;
    await load();
    paintQuotes(); paintBook();
    if (role === "pricing") window.showTab("quotes");
  };
  document.addEventListener("admtab", async (e) => {
    if (e.detail !== "quotes" && e.detail !== "book") return;
    if (!st.loaded || !st.q) await load();
    e.detail === "quotes" ? paintQuotes() : paintBook();
  });

  // =====================================================================
  // Quotations: the list, and the editor for one
  // =====================================================================
  const box = () => $("quotesAdmin");
  function paintQuotes() {
    if (st.error) { box().innerHTML = errorHtml(); return; }
    if (!st.loaded) { box().innerHTML = `<p class="empty-list">Loading…</p>`; return; }
    if (st.q) return paintEditor();
    const waiting = st.quotes.filter((q) => q.status === "submitted" && (q.approvers || []).includes(st.me)).length;
    $("quotesCount").textContent = waiting; $("quotesCount").hidden = !waiting;
    const groups = { open: ["draft", "returned", "submitted", "approved"], mine: null, sent: ["sent"], all: null };
    const list = st.quotes.filter((q) => st.filter === "all" || (st.filter === "mine" ? (q.approvers || []).includes(st.me) && q.status === "submitted" : groups[st.filter].includes(q.status)));
    const count = (f) => st.quotes.filter((q) => f === "all" || (f === "mine" ? (q.approvers || []).includes(st.me) && q.status === "submitted" : groups[f].includes(q.status))).length;
    box().innerHTML = `
      <div class="tools">
        <div class="counts" style="margin:0;flex:1">${[["open", "Open"], ["mine", "For my approval"], ["sent", "Sent"], ["all", "All"]].map(([id, label]) =>
          `<button type="button" data-qfilter="${id}" aria-pressed="${st.filter === id}">${label} (${count(id)})</button>`).join("")}</div>
        ${canPrepare() ? `<button class="btn" type="button" data-new>New quotation</button>` : ""}
      </div>
      ${list.length ? `<div class="qt-list">${list.map((q) => {
        const t = totals(q);
        return `<button type="button" class="qt-row" data-qopen="${q.id}">
          <span class="ref">${esc(q.reference)}</span>
          <span class="nm"><strong>${esc(q.customer.name || "No customer yet")}</strong><small>${esc(q.title || q.customer.organization || "")}</small></span>
          <span class="num">${peso(t.total)}</span>
          <span class="num ${t.gp < n(st.pricing?.gp_floor) ? "low" : ""}">${pct(t.gp)} GP</span>
          <span><span class="pill q-${q.status}">${STATUS[q.status]}</span></span>
          <span class="dt">${when(q.updated_at || q.created_at)}</span>
        </button>`;
      }).join("")}</div>` : `<p class="empty-list">No quotations here yet.${canPrepare() ? " Start one with New quotation, or from a request's Create quotation button." : ""}</p>`}`;
  }

  async function createQuote(fields) {
    const { data, error } = await sb.from("gm_quotations").insert({
      customer: {}, terms: st.pricing?.terms || "", warranty: st.pricing?.warranty || "", validity_days: st.pricing?.validity_days || 30, ...fields,
    }).select().single();
    if (error) { alert(`Quotation not created: ${error.message}`); return null; }
    st.quotes.unshift(data);
    return data;
  }
  function openQuote(q) {
    st.q = JSON.parse(JSON.stringify(q));
    st.saved = JSON.stringify(st.q);
    st.find = { brand: "", text: "" };
    window.showTab("quotes");
    paintQuotes();
    scrollTo({ top: 0 });
  }
  const dirty = () => st.q && JSON.stringify(st.q) !== st.saved;

  // From a request on the Requests tab: the customer, and its machines matched to the price book
  window.newQuotationFor = async (inq) => {
    if (!st.loaded) await load();
    if (st.error) { window.showTab("quotes"); return paintQuotes(); }
    const fields = {
      inquiry_id: inq.id,
      customer: { name: inq.name || "", organization: inq.organization || "", email: inq.email || "", phone: inq.phone || "", address: inq.location || "" },
      title: (inq.items || []).map((i) => `${i.brand} ${i.model}`).join(", ").slice(0, 200),
    };
    const q = await createQuote(fields);
    if (!q) return;
    q.lines = [];
    for (const it of inq.items || []) {
      const part = bestMatch(it.brand, it.model);
      if (part) q.lines.push({ ...lineFrom(part, it.qty, q), matched: `${it.brand} ${it.model}` });
    }
    openQuote(q);
    if (q.lines.length) st.saved = ""; // unsaved: the matched lines
    paintEditor();
  };
  function bestMatch(brand, model) {
    const m = norm(model), words = m.split(" ").filter(Boolean);
    const scored = st.parts.filter((p) => norm(p.brand) === norm(brand) && p.kind === "unit" && p.active).map((p) => {
      const hay = ` ${norm(p.description)} ${norm(p.models.join(" "))} ${norm(p.pn)} `;
      const hits = words.filter((w) => hay.includes(` ${w} `) || hay.includes(` ${w}`)).length;
      return { p, score: hits / words.length - p.description.length / 10000 + (hay.includes(` ${m} `) ? 1 : 0) };
    }).filter((x) => x.score >= 0.99).sort((a, b) => b.score - a.score);
    return scored[0] ? scored[0].p : null;
  }

  // ---------- Editor ----------
  function editable() {
    const q = st.q;
    return q.status !== "sent" && canPrepare();
  }
  function paintEditor() {
    const q = st.q, ed = editable(), t = totals(q), vat = n(q.vat_pct);
    const inq = q.inquiry_id && window.adminRows ? window.adminRows().find((r) => r.id === q.inquiry_id) : null;
    const amApprover = q.status === "submitted" && (q.approvers || []).includes(st.me);
    const dis = ed ? "" : " disabled";
    const keep = document.activeElement?.dataset?.k, caret = document.activeElement?.selectionStart;
    box().innerHTML = `
      <div class="qt-head">
        <button type="button" class="btn ghost" data-back>&larr; All quotations</button>
        <h2>${esc(q.reference)} <span class="pill q-${q.status}">${STATUS[q.status]}</span></h2>
        <span class="muted qt-saved">${dirty() ? "Unsaved changes" : q.updated_at ? `Saved ${when(q.updated_at)}` : ""}</span>
      </div>
      ${q.status === "returned" && q.review_note ? `<p class="qt-note warn"><strong>Returned by ${esc(q.reviewed_by)}:</strong> ${esc(q.review_note)}</p>` : ""}
      ${q.status === "submitted" ? `<p class="qt-note">Submitted by ${esc(q.submitted_by)} ${when(q.submitted_at)}. Waiting for ${esc((q.approvers || []).join(" or "))}.${ed ? " Changing it now takes it back to draft." : ""}</p>` : ""}
      ${q.status === "approved" ? `<p class="qt-note ok">Approved by ${esc(q.reviewed_by)} ${when(q.reviewed_at)}${q.review_note ? `: ${esc(q.review_note)}` : ""}. Print it, send it to the customer, then mark it sent.${ed ? " Changing it takes it back to draft." : ""}</p>` : ""}
      ${q.status === "sent" ? `<p class="qt-note ok">Sent by ${esc(q.sent_by)} ${when(q.sent_at)}. A sent quotation no longer changes; make a copy to revise it.</p>` : ""}

      <div class="qt-grid">
        <fieldset class="qt-card"${dis}>
          <legend>Customer</legend>
          ${["name|Name", "organization|Club / company / agency", "email|Email", "phone|Mobile", "address|Address"].map((f) => {
            const [k, label] = f.split("|");
            return `<label><span>${label}</span><input data-k="c.${k}" value="${esc(q.customer[k] || "")}"></label>`;
          }).join("")}
        </fieldset>
        <fieldset class="qt-card"${dis}>
          <legend>Quotation</legend>
          <label><span>Title</span><input data-k="title" value="${esc(q.title)}" placeholder="e.g. Smithco Sand Star I for Manila Golf"></label>
          <label><span>Valid for (days)</span><input data-k="validity_days" type="number" min="1" value="${esc(q.validity_days)}"></label>
          ${inq ? `<p class="muted" style="margin:4px 0 0;font-size:13px">From request ${esc(inq.reference)}: ${esc((inq.items || []).map((i) => `${i.qty} × ${i.brand} ${i.model}`).join(", ") || "no equipment selected")}</p>` : ""}
          <p class="muted" style="margin:4px 0 0;font-size:13px">Priced at ${Object.entries(q.rates || {}).map(([c, r]) => `${c} ${r}`).join(" · ")} · VAT ${vat}%</p>
        </fieldset>
      </div>

      <h3 class="qt-h">Items</h3>
      <div class="qt-table-wrap"><table class="qt-table">
        <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Landed / unit</th><th class="num">Unit price (VAT inc.)</th><th class="num">GP</th><th class="num">Amount</th><th></th></tr></thead>
        <tbody>${(q.lines || []).map((l, i) => {
          const c = landed(l, q.rates), g = lineGp(n(l.price_php), c, vat);
          return `<tr>
            <td><strong>${esc(l.brand)}</strong> ${esc(l.description)}<small>${l.pn ? esc(l.pn) + " · " : ""}${l.cost == null ? `<b class="low">no cost: ask the supplier</b>` : `${esc(l.currency)} ${n(l.cost).toLocaleString("en-PH")}${n(l.local_php) ? ` + ₱${n(l.local_php).toLocaleString("en-PH")} local` : ""}`}${l.matched ? ` · <b class="low">matched to “${esc(l.matched)}”: check it</b>` : ""}</small></td>
            <td class="num"><input data-k="l.${i}.qty" type="number" min="1" value="${esc(l.qty)}"${dis} aria-label="Quantity"></td>
            <td class="num">${peso(c)}</td>
            <td class="num"><input data-k="l.${i}.price_php" type="number" min="0" step="0.01" value="${esc(l.price_php)}"${dis} aria-label="Unit price">${ed && l.manual && l.gp_target != null ? `<button type="button" class="linkish" data-reprice="${i}">Back to ${l.gp_target}% GP</button>` : ""}</td>
            <td class="num ${g < n(st.pricing?.gp_floor) ? "low" : ""}">${pct(g)}</td>
            <td class="num">${peso(n(l.price_php) * n(l.qty))}</td>
            <td>${ed ? `<button type="button" class="x-btn" data-rmline="${i}" aria-label="Remove line">&times;</button>` : ""}</td>
          </tr>`;
        }).join("") || `<tr><td colspan="7" class="muted" style="padding:18px">No items yet. Find them in the price book below.</td></tr>`}</tbody>
      </table></div>

      ${ed ? `<div class="qt-find">
        <div class="tools" style="margin:0">
          <select data-find="brand" aria-label="Brand"><option value="">All brands</option>${Object.keys(st.brands).map((b) => `<option${b === st.find.brand ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>
          <input type="search" data-find="text" value="${esc(st.find.text)}" placeholder="Find in the price book: model, part number, description">
          <button class="btn ghost" type="button" data-custom>Add a custom line</button>
        </div>
        <div id="qtFound">${foundHtml()}</div>
      </div>` : ""}

      <div class="qt-grid">
        <fieldset class="qt-card"${dis}>
          <legend>For the customer</legend>
          <label><span>Notes on the quotation</span><textarea data-k="notes" rows="3">${esc(q.notes)}</textarea></label>
          <label><span>Terms</span><textarea data-k="terms" rows="5">${esc(q.terms)}</textarea></label>
          <label><span>Warranty</span><textarea data-k="warranty" rows="2">${esc(q.warranty)}</textarea></label>
        </fieldset>
        <div class="qt-card qt-totals">
          <div><span>Subtotal</span><b>${peso(t.sub)}</b></div>
          <div><span>Discount</span><input data-k="discount_php" type="number" min="0" step="0.01" value="${esc(q.discount_php)}"${dis} aria-label="Discount in pesos"></div>
          <div class="grand"><span>Total, VAT inclusive</span><b>${peso(t.total)}</b></div>
          <div class="muted"><span>VAT (${vat}%) included</span><span>${peso(t.vat)}</span></div>
          <hr>
          <div class="muted"><span>Landed cost (staff only)</span><span>${peso(t.cost)}</span></div>
          <div class="${t.gp < n(st.pricing?.gp_floor) ? "low" : ""}"><span>Gross profit</span><b>${peso(t.net - t.cost)} · ${pct(t.gp)}</b></div>
          <p class="muted" style="font-size:13px;margin:6px 0 0">${["draft", "returned"].includes(q.status) ? esc(approvalFor(t.gp)) : ""}</p>
        </div>
      </div>

      <div class="qt-actions">
        ${ed ? `<button class="btn" type="button" data-act="save"${dirty() ? "" : " disabled"}>Save</button>` : ""}
        ${ed && ["draft", "returned"].includes(q.status) ? `<button class="btn" type="button" data-act="submit">Save and submit for approval</button>` : ""}
        ${amApprover && !dirty() ? `<button class="btn" type="button" data-act="approve">Approve</button><button class="btn ghost" type="button" data-act="return">Return with a note</button>` : ""}
        ${q.status === "approved" && canPrepare() && !dirty() ? `<button class="btn" type="button" data-act="sent">Mark as sent to customer</button>` : ""}
        <button class="btn ghost" type="button" data-act="print">${["approved", "sent"].includes(q.status) ? "Print / save PDF" : "Preview PDF (draft)"}</button>
        ${canPrepare() ? `<button class="btn ghost" type="button" data-act="copy">Make a copy</button>` : ""}
        ${role === "master" ? `<button class="btn danger" type="button" data-act="delete">Delete</button>` : ""}
      </div>`;
    if (keep) {
      const el = box().querySelector(`[data-k="${keep}"]`);
      if (el) { el.focus(); try { if (caret != null) el.setSelectionRange(caret, caret); } catch (e) { /* number inputs */ } }
    }
  }

  function foundHtml() {
    const words = norm(st.find.text).split(" ").filter(Boolean);
    if (!words.length && !st.find.brand) return "";
    const hits = st.parts.filter((p) => p.active && (!st.find.brand || p.brand === st.find.brand) &&
      words.every((w) => ` ${norm(p.description)} ${norm(p.pn)} ${norm(p.models.join(" "))} ${norm(p.category)}`.includes(w)));
    const shown = hits.slice(0, 40);
    return `<div class="qt-found">${shown.map((p) => {
      const line = lineFrom(p, 1, st.q);
      return `<button type="button" class="qt-hit" data-addpart="${p.id}">
        <span><strong>${esc(p.brand)}</strong> ${esc(p.description)}<small>${esc(p.pn)}${p.kind === "unit" ? " · machine" : ""}${p.models.length ? ` · ${esc(p.models.slice(0, 3).join(", "))}` : ""}</small></span>
        <span class="num">${p.cost == null ? `<b class="low">no cost</b>` : peso(line.price_php)}</span>
        <span class="add-plus">+ Add</span>
      </button>`;
    }).join("") || `<p class="muted" style="padding:12px;margin:0">Nothing in the price book matches. Add a custom line instead.</p>`}
    ${hits.length > shown.length ? `<p class="muted" style="padding:8px 12px;margin:0;font-size:13px">${hits.length - shown.length} more: narrow the search.</p>` : ""}</div>`;
  }

  // Typing in the editor: change the quotation, then repaint the numbers
  box().addEventListener("input", (e) => {
    const f = e.target.dataset.find;
    if (f) { st.find[f] = e.target.value; $("qtFound").innerHTML = foundHtml(); return; }
    const k = e.target.dataset.k;
    if (!k || !st.q) return;
    const q = st.q, v = e.target.value;
    if (k.startsWith("c.")) q.customer = { ...q.customer, [k.slice(2)]: v };
    else if (k.startsWith("l.")) {
      const [, i, field] = k.split(".");
      const l = q.lines[+i];
      if (field === "qty") l.qty = Math.max(1, parseInt(v, 10) || 1);
      if (field === "price_php") { l.price_php = n(v); l.manual = true; }
    } else if (k === "discount_php") q.discount_php = n(v);
    else if (k === "validity_days") q.validity_days = Math.max(1, parseInt(v, 10) || 1);
    else q[k] = v;
    // Mark it unsaved now; numbers repaint the totals when the field is left (change, below), so typing isn't interrupted
    box().querySelector(".qt-saved").textContent = "Unsaved changes";
    const save = box().querySelector('[data-act="save"]'); if (save) save.disabled = false;
  });
  box().addEventListener("change", (e) => {
    if (e.target.dataset.find === "brand") { st.find.brand = e.target.value; $("qtFound").innerHTML = foundHtml(); return; }
    const k = e.target.dataset.k;
    if (k && st.q && (k.startsWith("l.") || k === "discount_php" || k === "validity_days")) {
      // Leaving the field by clicking a button: repaint after that click, or the button would be gone before it lands
      if (pointerDown) repaintAfterClick = true; else setTimeout(() => st.q && paintEditor());
    }
  });
  let pointerDown = false, repaintAfterClick = false;
  document.addEventListener("pointerdown", () => { pointerDown = true; }, true);
  document.addEventListener("pointerup", () => {
    pointerDown = false;
    if (repaintAfterClick) setTimeout(() => { repaintAfterClick = false; if (st.q && $("tabQuotes") && !$("tabQuotes").hidden) paintEditor(); });
  }, true);

  box().addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.qfilter) { st.filter = d.qfilter; return paintQuotes(); }
    if (d.qopen) return openQuote(st.quotes.find((q) => q.id === +d.qopen));
    if (d.new !== undefined) { const q = await createQuote({}); if (q) openQuote(q); return; }
    if (d.back !== undefined) {
      if (dirty() && !confirm("Leave without saving your changes?")) return;
      st.q = null; return paintQuotes();
    }
    if (d.addpart) {
      const part = st.parts.find((p) => p.id === +d.addpart);
      st.q.lines = [...(st.q.lines || []), lineFrom(part, 1, st.q)];
      return paintEditor();
    }
    if (d.rmline) { st.q.lines.splice(+d.rmline, 1); return paintEditor(); }
    if (d.reprice) {
      const l = st.q.lines[+d.reprice];
      l.price_php = targetPrice(l, st.q.rates, n(st.q.vat_pct), l.gp_target); l.manual = false;
      return paintEditor();
    }
    if (d.custom !== undefined) return customLine();
    if (d.act) return act(d.act, b);
  });

  function customLine() {
    const description = prompt("Describe the item (e.g. Delivery to Cebu, or a part not in the price book):");
    if (!description) return;
    const cost = prompt("Its cost to us in pesos, net of VAT (0 if free):", "0");
    if (cost === null) return;
    const price = prompt("Unit price to the customer in pesos, VAT inclusive:", "0");
    if (price === null) return;
    st.q.lines.push({ part_id: null, brand: "", pn: "", description, kind: "service", qty: 1, currency: "PHP", cost: n(cost),
      landed_pct: 0, local_php: 0, price_php: n(price), manual: true, gp_target: null });
    paintEditor();
  }

  const clean = (q) => ({
    customer: q.customer, title: q.title, discount_php: n(q.discount_php), notes: q.notes, terms: q.terms, warranty: q.warranty,
    validity_days: n(q.validity_days) || 30, lines: (q.lines || []).map(({ matched, ...l }) => l),
  });
  async function save(extra) {
    const q = st.q;
    const { data, error } = await sb.from("gm_quotations").update({ ...clean(q), ...extra }).eq("id", q.id).select().single();
    if (error) { alert(error.message); return false; }
    st.q = data; st.saved = JSON.stringify(data);
    const i = st.quotes.findIndex((x) => x.id === data.id);
    if (i >= 0) st.quotes[i] = data; else st.quotes.unshift(data);
    paintEditor();
    return true;
  }
  async function act(a, button) {
    const q = st.q;
    if (a === "print") return printQuote(q);
    button.disabled = true;
    try {
      if (a === "save") await save({});
      if (a === "submit") {
        const t = totals(q);
        if (!q.customer.name) return alert("Add the customer's name first.");
        if (!confirm(`Submit ${q.reference} at ${pct(t.gp)} GP?\n\n${approvalFor(t.gp)}`)) return;
        await save({ status: "submitted" });
      }
      if (a === "approve") {
        const note = prompt("Approve this quotation. A note for sales (optional):", "");
        if (note === null) return;
        await save({ status: "approved", review_note: note });
      }
      if (a === "return") {
        const note = prompt("What should sales change?");
        if (!note) return;
        await save({ status: "returned", review_note: note });
      }
      if (a === "sent") {
        if (!confirm("Mark as sent? After this the quotation can no longer change.")) return;
        if (await save({ status: "sent" }) && q.inquiry_id) {
          // Its request moves to Quoted, unless it is already further along
          const r = window.adminRows?.().find((x) => x.id === q.inquiry_id);
          if (r && ["New", "Contacted"].includes(r.status)) await sb.from("gm_inquiries").update({ status: "Quoted" }).eq("id", r.id);
          window.reloadRequests?.();
        }
      }
      if (a === "copy") {
        const copy = await createQuote({ ...clean(q), inquiry_id: q.inquiry_id, title: q.title });
        if (copy) { openQuote(copy); alert(`Copied to ${copy.reference}, a new draft at today's exchange rates.`); }
      }
      if (a === "delete") {
        if (!confirm(`Delete ${q.reference} permanently?`)) return;
        const { error } = await sb.from("gm_quotations").delete().eq("id", q.id);
        if (error) return alert(`Not deleted: ${error.message}`);
        st.quotes = st.quotes.filter((x) => x.id !== q.id); st.q = null; paintQuotes();
      }
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  }

  // ---------- The PDF: a printable page for the customer (no costs, no GP) ----------
  function printQuote(q) {
    const t = totals(q), final = ["approved", "sent"].includes(q.status);
    const date = q.submitted_at || q.created_at;
    const until = new Date(new Date(date).getTime() + n(q.validity_days) * 864e5);
    const c = q.customer || {};
    const base = location.href.replace(/[^/]*$/, "");
    const w = window.open("", "_blank");
    if (!w) return alert("Allow pop-ups for this page to print the quotation.");
    w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(q.reference)} · Groundmasters.ph quotation</title>
<base href="${esc(base)}">
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Space Grotesk", system-ui, sans-serif; color: #10231a; font-size: 12.5px; line-height: 1.45; margin: 0; }
  .page { max-width: 780px; margin: 0 auto; padding: 24px; position: relative; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 3px solid #0f3d2a; padding-bottom: 14px; }
  .logo { display: flex; align-items: center; gap: 10px; font-family: Oswald, sans-serif; font-size: 22px; letter-spacing: .02em; }
  .logo img { height: 46px; }
  .co { text-align: right; font-size: 11.5px; color: #44594e; }
  h1 { font-family: Oswald, sans-serif; font-size: 30px; letter-spacing: .04em; margin: 22px 0 4px; text-transform: uppercase; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 14px 0 20px; }
  .meta h4 { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #6b7d73; margin: 0 0 4px; font-weight: 500; }
  .meta p { margin: 0; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #fff; background: #0f3d2a; padding: 8px; font-weight: 500; }
  td { padding: 9px 8px; border-bottom: 1px solid #dfe6e1; vertical-align: top; }
  td small { display: block; color: #6b7d73; font-size: 11px; }
  .num { text-align: right; white-space: nowrap; }
  .sum { margin-left: auto; width: 320px; margin-top: 12px; }
  .sum div { display: flex; justify-content: space-between; padding: 4px 8px; }
  .sum .grand { font-family: Oswald, sans-serif; font-size: 18px; border-top: 2px solid #0f3d2a; margin-top: 4px; padding-top: 8px; }
  .sum .muted { color: #6b7d73; font-size: 11.5px; }
  h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; margin: 22px 0 6px; color: #0f3d2a; }
  .pre { white-space: pre-wrap; margin: 0; }
  .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 46px; }
  .sign div { border-top: 1px solid #10231a; padding-top: 6px; font-size: 11.5px; }
  .draft { position: fixed; top: 40%; left: 0; right: 0; text-align: center; font-family: Oswald, sans-serif; font-size: 90px; color: rgba(200, 40, 40, .12); transform: rotate(-24deg); pointer-events: none; }
  .bar { text-align: center; padding: 12px; background: #f1f5f2; font-size: 13px; }
  .bar button { font: inherit; padding: 8px 16px; background: #0f3d2a; color: #fff; border: 0; cursor: pointer; }
  @media print { .bar { display: none; } .page { padding: 0; } }
</style></head><body>
<div class="bar"><button onclick="print()">Print / Save as PDF</button> ${final ? "" : "&nbsp; This is a draft preview: the PDF for the customer is available once the quotation is approved."}</div>
${final ? "" : `<div class="draft">DRAFT · NOT APPROVED</div>`}
<div class="page">
  <header>
    <div class="logo"><img src="assets/gm-mark.png" alt=""><span>GROUND<b>MASTERS</b>.PH</span></div>
    <div class="co"><strong>SJK-Guahan Inc.</strong><br>1877 Honda Cars Manila Building, Paz M. Guazon St.<br>cor. Pres. Quirino Ave., Paco, Manila<br>(02) 7745-5089 · info@sjkguahan.com</div>
  </header>
  <h1>Quotation</h1>
  <div class="meta">
    <div><h4>Prepared for</h4><p><strong>${esc(c.name)}</strong>${c.organization ? `<br>${esc(c.organization)}` : ""}${c.address ? `<br>${esc(c.address)}` : ""}${c.email ? `<br>${esc(c.email)}` : ""}${c.phone ? `<br>${esc(c.phone)}` : ""}</p></div>
    <div><h4>Quotation</h4><p><strong>${esc(q.reference)}</strong><br>Date: ${day(date)}<br>Valid until: ${day(until.toISOString())}${q.title ? `<br>${esc(q.title)}` : ""}</p></div>
  </div>
  <table>
    <thead><tr><th style="width:28px">#</th><th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
    <tbody>${(q.lines || []).map((l, i) => `<tr><td>${i + 1}</td><td><strong>${esc(l.brand)}</strong> ${esc(l.description)}${l.pn ? `<small>Part no. ${esc(l.pn)}</small>` : ""}</td>
      <td class="num">${esc(l.qty)}</td><td class="num">${peso(l.price_php)}</td><td class="num">${peso(n(l.price_php) * n(l.qty))}</td></tr>`).join("")}</tbody>
  </table>
  <div class="sum">
    ${n(q.discount_php) ? `<div><span>Subtotal</span><span>${peso(t.sub)}</span></div><div><span>Discount</span><span>−${peso(q.discount_php)}</span></div>` : ""}
    <div class="grand"><span>TOTAL</span><span>${peso(t.total)}</span></div>
    <div class="muted"><span>Inclusive of ${n(q.vat_pct)}% VAT</span><span>${peso(t.vat)}</span></div>
  </div>
  ${q.notes ? `<h3>Notes</h3><p class="pre">${esc(q.notes)}</p>` : ""}
  ${q.terms ? `<h3>Terms and conditions</h3><p class="pre">${esc(q.terms)}</p>` : ""}
  ${q.warranty ? `<h3>Warranty</h3><p class="pre">${esc(q.warranty)}</p>` : ""}
  <div class="sign">
    <div>Prepared by<br><strong>${esc(q.prepared_by || "")}</strong><br>SJK-Guahan Inc. · Groundmasters.ph</div>
    <div>Conforme<br><br>Signature over printed name and date</div>
  </div>
</div></body></html>`);
    w.document.close();
  }

  // =====================================================================
  // Price book: brand pricing, settings, and the parts
  // =====================================================================
  const bookBox = () => $("bookAdmin");
  function paintBook() {
    if (st.error) { bookBox().innerHTML = errorHtml(); return; }
    if (!st.loaded) { bookBox().innerHTML = `<p class="empty-list">Loading…</p>`; return; }
    const p = st.pricing || {}, edit = canPrice(), b = st.book, dis = edit ? "" : " disabled";
    const words = norm(b.text).split(" ").filter(Boolean);
    const hits = st.parts.filter((x) => (!b.brand || x.brand === b.brand) && (!b.kind || x.kind === b.kind) &&
      words.every((w) => ` ${norm(x.description)} ${norm(x.pn)} ${norm(x.models.join(" "))} ${norm(x.category)}`.includes(w)));
    const rates = p.rates || {}, vat = n(p.vat_pct);
    bookBox().innerHTML = `
      <details class="chat-auto"${b.settingsOpen ? " open" : ""} data-settings>
        <summary>Exchange rates, approvals and standard terms <span>${Object.entries(rates).map(([c, r]) => `${c} ${r}`).join(" · ")}</span></summary>
        <form id="pricingForm" class="bk-form">
          <fieldset${dis}><legend>Exchange rates (₱ per unit)</legend>
            ${["USD", "EUR", "GBP"].map((c) => `<label><span>${c}</span><input name="rate_${c}" type="number" step="0.0001" min="0" value="${esc(rates[c] ?? "")}"></label>`).join("")}
            <label><span>VAT %</span><input name="vat_pct" type="number" step="0.01" min="0" value="${esc(p.vat_pct)}"></label>
          </fieldset>
          <fieldset${dis}><legend>Approval by gross profit</legend>
            <label><span>Under this GP %…</span><input name="gp_floor" type="number" step="0.01" value="${esc(p.gp_floor)}"></label>
            <label class="wide"><span>…approved by (emails, comma separated)</span><input name="approvers_low" value="${esc((p.approvers_low || []).join(", "))}"></label>
            <label><span>Up to this GP %…</span><input name="gp_review" type="number" step="0.01" value="${esc(p.gp_review)}"></label>
            <label class="wide"><span>…approved by</span><input name="approvers_mid" value="${esc((p.approvers_mid || []).join(", "))}"></label>
            <p class="muted wide" style="margin:0;font-size:13px">Above it, a quotation is approved when sales submits it.</p>
          </fieldset>
          <fieldset${dis}><legend>Standard terms for new quotations</legend>
            <label><span>Valid for (days)</span><input name="validity_days" type="number" min="1" value="${esc(p.validity_days)}"></label>
            <label class="wide"><span>Terms</span><textarea name="terms" rows="4">${esc(p.terms)}</textarea></label>
            <label class="wide"><span>Warranty</span><textarea name="warranty" rows="2">${esc(p.warranty)}</textarea></label>
          </fieldset>
          <fieldset${dis}><legend>Per brand</legend>
            <div class="qt-table-wrap"><table class="qt-table"><thead><tr><th>Brand</th><th class="num">Landed % on top of cost × rate</th><th class="num">Target GP %</th><th class="num">Round machines up to ₱</th></tr></thead>
            <tbody>${Object.values(st.brands).map((br) => `<tr><td>${esc(br.brand)}</td>
              <td class="num"><input name="landed_pct|${esc(br.brand)}" type="number" step="0.01" value="${esc(br.landed_pct)}"></td>
              <td class="num"><input name="gp_pct|${esc(br.brand)}" type="number" step="0.01" value="${esc(br.gp_pct)}"></td>
              <td class="num"><input name="round_unit|${esc(br.brand)}" type="number" step="1" min="1" value="${esc(br.round_unit)}"></td></tr>`).join("")}</tbody></table></div>
          </fieldset>
          ${edit ? `<div><button class="btn" type="submit">Save settings</button> ${p.updated_by ? `<small class="muted">Last changed by ${esc(p.updated_by)}, ${when(p.updated_at)}</small>` : ""}</div>` : `<p class="muted">Only the price manager and super admins change these.</p>`}
        </form>
      </details>
      <div class="tools">
        <select data-book="brand" aria-label="Brand"><option value="">All brands</option>${Object.keys(st.brands).map((x) => `<option${x === b.brand ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>
        <select data-book="kind" aria-label="Kind"><option value="">Machines and accessories</option><option value="unit"${b.kind === "unit" ? " selected" : ""}>Machines</option><option value="accessory"${b.kind === "accessory" ? " selected" : ""}>Accessories and parts</option></select>
        <input type="search" data-book="text" value="${esc(b.text)}" placeholder="Search model, part number, description">
        ${edit ? `<button class="btn ghost" type="button" data-bookadd>Add an item</button>` : ""}
      </div>
      <p class="muted" style="font-size:13px;margin:0 0 10px">${hits.length} of ${st.parts.length} items. Price is at the item's target GP, VAT inclusive, at today's rates.${edit ? " Click an item to change it." : ""}</p>
      <div class="qt-table-wrap"><table class="qt-table bk-table">
        <thead><tr><th>Item</th><th>Cost</th><th class="num">Landed</th><th class="num">GP</th><th class="num">Price</th></tr></thead>
        <tbody>${hits.slice(0, b.limit).map((x) => {
          if (b.edit === x.id) return editRow(x);
          const line = lineFrom(x, 1, { rates, vat_pct: vat });
          return `<tr class="${edit ? "bk-click" : ""}${x.active ? "" : " off"}" data-bookedit="${x.id}">
            <td><strong>${esc(x.brand)}</strong> ${esc(x.description)}<small>${esc(x.pn)} · ${x.kind === "unit" ? "machine" : esc(x.category || x.kind)}${x.models.length ? ` · ${esc(x.models.slice(0, 3).join(", "))}` : ""}${x.active ? "" : " · hidden from quotations"}${x.updated_by ? ` · changed by ${esc(x.updated_by)}` : ""}</small></td>
            <td>${x.cost == null ? `<b class="low">ask supplier</b>` : `${esc(x.currency)} ${n(x.cost).toLocaleString("en-PH")}`}${n(x.local_php) ? `<small>+ ₱${n(x.local_php).toLocaleString("en-PH")} local</small>` : ""}</td>
            <td class="num">${x.cost == null ? "" : peso(landed(line, rates))}</td>
            <td class="num">${line.gp_target}%</td>
            <td class="num"><strong>${x.cost == null ? "" : peso(line.price_php)}</strong></td>
          </tr>`;
        }).join("") || `<tr><td colspan="5" class="muted" style="padding:18px">${st.parts.length ? "Nothing matches." : "The price book is empty: run supabase/private/gm-price-book.sql (made by scripts/import-price-books.js) in the SQL Editor."}</td></tr>`}</tbody>
      </table></div>
      ${hits.length > b.limit ? `<p style="text-align:center"><button class="btn ghost" type="button" data-bookmore>Show more (${hits.length - b.limit} left)</button></p>` : ""}`;
  }
  function editRow(x) {
    return `<tr class="bk-edit"><td colspan="5"><form class="bk-form" data-partform="${x.id || ""}">
      <fieldset><legend>${x.id ? "Change item" : "New item"}</legend>
        <label><span>Brand</span><select name="brand">${Object.keys(st.brands).map((b) => `<option${b === x.brand ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>
        <label><span>Part / model number</span><input name="pn" required value="${esc(x.pn)}"></label>
        <label class="wide"><span>Description</span><input name="description" required value="${esc(x.description)}"></label>
        <label><span>Kind</span><select name="kind">${[["unit", "Machine"], ["accessory", "Accessory / part"], ["service", "Service"]].map(([v, l]) => `<option value="${v}"${v === x.kind ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label><span>Category</span><input name="category" value="${esc(x.category)}"></label>
        <label class="wide"><span>Models it fits (comma separated)</span><input name="models" value="${esc((x.models || []).join(", "))}"></label>
        <label><span>Currency</span><select name="currency">${["USD", "EUR", "GBP", "PHP"].map((c) => `<option${c === x.currency ? " selected" : ""}>${c}</option>`).join("")}</select></label>
        <label><span>Cost, net of VAT (empty: ask supplier)</span><input name="cost" type="number" step="0.01" min="0" value="${esc(x.cost ?? "")}"></label>
        <label><span>Local costs per unit ₱ (PDI, shipping)</span><input name="local_php" type="number" step="0.01" min="0" value="${esc(x.local_php)}"></label>
        <label><span>Target GP % (empty: the brand's)</span><input name="gp_pct" type="number" step="0.01" min="0" max="99" value="${esc(x.gp_pct ?? "")}"></label>
        <label><span>Supplier</span><input name="supplier" value="${esc(x.supplier)}"></label>
        <label class="chk"><input type="checkbox" name="active"${x.active ? " checked" : ""}> Offer in quotations</label>
        <div class="wide"><button class="btn" type="submit">Save</button> <button class="btn ghost" type="button" data-bookcancel>Cancel</button>
          ${x.id && role === "master" ? ` <button class="btn danger" type="button" data-bookdel="${x.id}">Delete</button>` : ""}</div>
      </fieldset></form></td></tr>`;
  }

  bookBox().addEventListener("input", (e) => {
    const k = e.target.dataset.book;
    if (!k) return;
    st.book[k] = e.target.value; st.book.limit = 100;
    const pos = e.target.selectionStart;
    paintBook();
    const el = bookBox().querySelector(`[data-book="${k}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) { /* select */ } }
  });
  bookBox().addEventListener("toggle", (e) => { if (e.target.matches("[data-settings]")) st.book.settingsOpen = e.target.open; }, true);
  bookBox().addEventListener("click", async (e) => {
    if (e.target.closest("[data-bookmore]")) { st.book.limit += 200; return paintBook(); }
    if (e.target.closest("[data-bookcancel]")) { st.book.edit = null; return paintBook(); }
    if (e.target.closest("[data-bookadd]")) {
      st.book.edit = "new";
      const x = { id: null, brand: st.book.brand || Object.keys(st.brands)[0], pn: "", description: "", kind: "accessory", category: "", models: [], currency: "PHP", cost: null, local_php: 0, gp_pct: null, supplier: "", active: true };
      paintBook();
      bookBox().querySelector(".bk-table tbody").insertAdjacentHTML("afterbegin", editRow(x));
      return;
    }
    const del = e.target.closest("[data-bookdel]");
    if (del) {
      if (!confirm("Delete this item from the price book? Quotations that already use it keep their copy.")) return;
      const { error } = await sb.from("gm_parts").delete().eq("id", del.dataset.bookdel);
      if (error) return alert(`Not deleted: ${error.message}`);
      st.parts = st.parts.filter((p) => p.id !== +del.dataset.bookdel); st.book.edit = null; return paintBook();
    }
    const row = e.target.closest("[data-bookedit]");
    if (row && canPrice()) { st.book.edit = +row.dataset.bookedit; paintBook(); }
  });
  bookBox().addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.id === "pricingForm") {
      const v = (name) => f.elements[name].value;
      const emails = (s) => s.split(/[,\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
      const change = {
        rates: { USD: n(v("rate_USD")), EUR: n(v("rate_EUR")), GBP: n(v("rate_GBP")) }, vat_pct: n(v("vat_pct")),
        gp_floor: n(v("gp_floor")), gp_review: n(v("gp_review")), approvers_low: emails(v("approvers_low")), approvers_mid: emails(v("approvers_mid")),
        validity_days: n(v("validity_days")) || 30, terms: v("terms"), warranty: v("warranty"),
      };
      if (!change.approvers_low.length || !change.approvers_mid.length) return alert("Each GP band needs at least one approver.");
      const { data, error } = await sb.from("gm_pricing").update(change).eq("id", 1).select().single();
      if (error) return alert(`Not saved: ${error.message}`);
      st.pricing = data;
      const brandRows = Object.keys(st.brands).map((brand) => ({ brand, landed_pct: n(v(`landed_pct|${brand}`)), gp_pct: n(v(`gp_pct|${brand}`)), round_unit: n(v(`round_unit|${brand}`)) || 1000 }));
      const br = await sb.from("gm_brand_pricing").upsert(brandRows).select();
      if (br.error) return alert(`Brand pricing not saved: ${br.error.message}`);
      st.brands = Object.fromEntries(br.data.map((b) => [b.brand, b]));
      paintBook();
      return alert("Saved. New quotations use these rates; existing ones keep the rates they were made with.");
    }
    if (f.dataset.partform !== undefined) {
      const v = (name) => f.elements[name].value.trim();
      const row = {
        brand: v("brand"), pn: v("pn"), description: v("description"), kind: v("kind"), category: v("category"),
        models: v("models").split(",").map((s) => s.trim()).filter(Boolean), currency: v("currency"),
        cost: v("cost") === "" ? null : n(v("cost")), local_php: n(v("local_php")), gp_pct: v("gp_pct") === "" ? null : n(v("gp_pct")),
        supplier: v("supplier"), active: f.elements.active.checked,
      };
      const id = f.dataset.partform;
      const res = id ? await sb.from("gm_parts").update(row).eq("id", id).select().single() : await sb.from("gm_parts").insert({ ...row, source: "admin" }).select().single();
      if (res.error) return alert(`Not saved: ${/duplicate|unique/i.test(res.error.message) ? "that brand already has this part number." : res.error.message}`);
      const i = st.parts.findIndex((p) => p.id === res.data.id);
      if (i >= 0) st.parts[i] = res.data; else st.parts.unshift(res.data);
      st.book.edit = null; paintBook();
    }
  });

  addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });
})();
