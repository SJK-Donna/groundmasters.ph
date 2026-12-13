// Builds the admin's price book from the SJK App's Groundmasters costing tools (one HTML file per brand, in
// salesman-app/groundmaster). Writes supabase/private/gm-price-book.sql, to run in the Supabase SQL Editor after
// supabase/add-quotations.sql. That folder is in .gitignore: supplier costs must never reach this public repository.
//
//   node scripts/import-price-books.js [path to salesman-app/groundmaster]
//
// Running the SQL again updates the imported lines, except any a person has since edited in the admin.
const fs = require("fs");
const path = require("path");

const SRC = process.argv[2] || "C:/Users/jrowe/SJK-Salesman/salesman-app/groundmaster";
const OUT = path.join(__dirname, "..", "supabase", "private", "gm-price-book.sql");

// The tools keep their data in a JS object literal (EMBEDDED_DATA) or, for ISEKI, a JSON script tag
function embedded(file) {
  const s = fs.readFileSync(path.join(SRC, file), "utf8");
  const m = s.match(/(?:const|var|let)\s+EMBEDDED_DATA\s*=\s*/);
  if (!m) throw new Error(`No EMBEDDED_DATA in ${file}`);
  const start = s.indexOf("{", m.index);
  let depth = 0, j = start, quote = null;
  for (; j < s.length; j++) {
    const c = s[j];
    if (quote) { if (c === "\\") { j++; continue; } if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === "{") depth++;
    else if (c === "}" && !--depth) break;
  }
  return Function(`return (${s.slice(start, j + 1)})`)();
}

const rows = new Map(); // brand|pn -> row
function add(r) {
  const key = `${r.brand}|${r.pn}`;
  const had = rows.get(key);
  if (had) { had.models = [...new Set([...had.models, ...r.models])]; if (r.kind === "unit") had.kind = "unit"; return; }
  rows.set(key, r);
}
const costOf = (p) => (p.costPending || !(Number(p.cost) > 0) ? null : Math.round(Number(p.cost) * 100) / 100);

// Jacobsen, Smithco, Campey and Trimax: a price book of parts plus "units" (a machine and its options), with each
// unit's local costs (PDI, shipping, other) and target GP
for (const [brand, file, defCur] of [["Jacobsen", "gmcostingjacobsen.html", "USD"], ["Smithco", "gmcostingsmithco.html", "USD"],
  ["Campey", "gmcostingcampey.html", "EUR"], ["Trimax", "gmcostingtrimax.html", "USD"]]) {
  const d = embedded(file);
  const unitInfo = {};
  for (const u of Object.values(d.units || {})) {
    for (const pn of u.wholegoods || []) unitInfo[pn] = unitInfo[pn] || {};
    if (u.unitRow && u.unitRow.pn) unitInfo[u.unitRow.pn] = {
      local: (Number(u.pdi) || 0) + (Number(u.shipping) || 0) + (Number(u.other) || 0),
      gp: u.targetGP != null ? Math.round(Number(u.targetGP) * 10000) / 100 : null,
    };
  }
  for (const p of d.priceBook) {
    const unit = p.pn in unitInfo || p.category === "wholegood";
    add({ brand, pn: String(p.pn), description: p.desc, category: unit ? "Machines" : p.category === "accessory" ? "Accessories" : "Parts",
      kind: unit ? "unit" : "accessory", models: p.models || [], currency: p.cur || p.currency || defCur, cost: costOf(p),
      local_php: unit ? (unitInfo[p.pn] || {}).local || 0 : 0, gp_pct: unit ? (unitInfo[p.pn] || {}).gp ?? null : null,
      supplier: p.supplier || "" });
  }
}

// Husqvarna and Wacker Neuson: costed in pesos; "main" items are the machines, "accessory" items go with them
for (const [brand, file] of [["Husqvarna", "gmcostinghusqvarna.html"], ["Wacker Neuson", "gmcostingwackerneuson.html"]]) {
  const d = embedded(file);
  const names = Object.fromEntries(d.priceBook.map((p) => [p.pn, p.desc]));
  for (const p of d.priceBook) {
    add({ brand, pn: String(p.pn), description: p.desc, category: p.category || "", kind: p.group === "main" ? "unit" : "accessory",
      models: p.parentPn && names[p.parentPn] ? [names[p.parentPn]] : [], currency: "PHP", cost: costOf(p),
      local_php: 0, gp_pct: null, supplier: p.supplier || "" });
  }
}

// ISEKI: the UK price list (RRP in GBP) per model; dealer cost is 60% of RRP, and each machine carries ₱2,500 PDI
{
  const s = fs.readFileSync(path.join(SRC, "gmcostingiseki.html"), "utf8");
  const data = JSON.parse(s.match(/<script[^>]*id="iseki-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
  for (const [model, m] of Object.entries(data)) {
    for (const it of m.items) {
      const unit = it.type === "unit";
      add({ brand: "ISEKI", pn: String(it.part || it.id), description: it.desc, category: unit ? m.category : "Attachments",
        kind: unit ? "unit" : "accessory", models: [model], currency: "GBP",
        cost: Number(it.rrp) > 0 ? Math.round(it.rrp * 0.6 * 100) / 100 : null, local_php: unit ? 2500 : 0, gp_pct: null, supplier: "ISEKI UK" });
    }
  }
}

const q = (v) => (v == null ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => (a.length ? `array[${a.map(q).join(", ")}]::text[]` : "'{}'::text[]");
const list = [...rows.values()];
const values = list.map((r) =>
  `(${[q(r.brand), q(r.pn), q(r.description), q(r.category), q(r.kind), arr(r.models), q(r.currency), q(r.cost), q(r.local_php), q(r.gp_pct), q(r.supplier)].join(", ")}, 'sjk-app')`);

const sql = `-- Groundmasters price book, imported from the SJK App's costing tools on ${new Date().toISOString().slice(0, 10)}.
-- SUPPLIER COSTS: keep this file private (it is in .gitignore). Run it in the Supabase SQL Editor after
-- supabase/add-quotations.sql. Running it again updates the imported lines, except those edited in the admin since.
insert into public.gm_parts (brand, pn, description, category, kind, models, currency, cost, local_php, gp_pct, supplier, source) values
${values.join(",\n")}
on conflict (brand, pn) do update set
    description = excluded.description, category = excluded.category, kind = excluded.kind, models = excluded.models,
    currency = excluded.currency, cost = excluded.cost, local_php = excluded.local_php, gp_pct = excluded.gp_pct,
    supplier = excluded.supplier
where public.gm_parts.source = 'sjk-app' and public.gm_parts.updated_by is null;

-- Check: select brand, kind, count(*), count(cost) as costed from public.gm_parts group by 1, 2 order by 1, 2;
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, sql);

const summary = {};
for (const r of list) {
  const s = (summary[r.brand] ||= { machines: 0, accessories: 0, noCost: 0, currencies: new Set() });
  r.kind === "unit" ? s.machines++ : s.accessories++;
  if (r.cost == null) s.noCost++;
  s.currencies.add(r.currency);
}
for (const [b, s] of Object.entries(summary)) console.log(`${b.padEnd(14)} ${s.machines} machines, ${s.accessories} accessories, ${s.noCost} without a cost, in ${[...s.currencies].join("/")}`);
console.log(`\n${list.length} lines -> ${path.relative(process.cwd(), OUT)}`);
