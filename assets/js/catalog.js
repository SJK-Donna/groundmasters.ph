// =====================================================================
// Groundmasters.ph catalog, shared by the home page and the equipment page:
// brands, products, the product grid, the product details popup and the
// quote drawer. Product specs come from assets/js/product-details.js.
// =====================================================================

// ---------------------------------------------------------------------
// BRANDS: logo files live in assets/brands/. `site` is the manufacturer's site.
// ---------------------------------------------------------------------
const BRANDS = {
  Jacobsen: { tag: "Mowers", logo: "jacobsen", site: "https://www.jacobsen.com/", blurb: "Greens, fairway, rough and trim mowers trusted by golf courses worldwide." },
  Smithco: { tag: "Bunker & spray", logo: "smithco", site: "https://smithco.com/", blurb: "Sand Star bunker rakes, Spray Star sprayers, Sweep Star sweepers and greens rollers." },
  Husqvarna: { tag: "Grounds care", logo: "husqvarna", site: "https://www.husqvarna.com/ph/", blurb: "Hover mowers, lawn mowers, blowers, sprayers, chainsaws and brushcutters for daily upkeep." },
  Campey: { tag: "Renovation", logo: "campey", site: "https://campeyturfcare.com/", blurb: "Aerators, topdressers, scarifiers and turf renovation machinery." },
  ISEKI: { tag: "Tractors", logo: "iseki", site: "https://www.iseki.co.uk/", blurb: "Compact tractors and ride-on mowers built for turf and estate work." },
  "Wacker Neuson": { tag: "Compact equipment", logo: "wacker-neuson", site: "https://www.wackerneuson.com/asean", blurb: "Mini excavators, dumpers, rollers and compaction for course construction." },
  Trimax: { tag: "Large-area mowing", logo: "trimax", site: "https://trimaxmowers.com/", blurb: "Heavy-duty rotary and flail mowers for roughs, parks and roadsides." },
};
const brandLogo = (brand) => `assets/brands/${BRANDS[brand]?.logo}.webp`;

// The three models each brand leads with on the home page; the equipment page shows them all.
const FEATURED = {
  Jacobsen: ["PGM22", "LF550", "AR530"],
  Smithco: ["Sand Star III", "Spray Star 1300", "Sweep Star V-62"],
  Husqvarna: ["GX560", "R216", "143R-II"],
  Campey: ["Verti-Drain 7316", "Air2G2", "Dakota 410"],
  ISEKI: ["SXG324", "SF551", "NT554"],
  "Wacker Neuson": ["EZ17", "DT10", "RD7"],
  Trimax: ["Pegasus S5", "Snake S3", "Warlord S3"],
};

// ---------------------------------------------------------------------
// PRODUCTS: [brand, model, category, description]. The site shows no prices:
// every request is quoted by the team.
// ---------------------------------------------------------------------
const PRODUCTS = [
  ["Jacobsen", "PGM22", "Walk-behind greens mower", "Precision walk-behind reel mower for tournament-quality greens, with a floating cutting unit that follows contours closely."],
  ["Jacobsen", "Eclipse2 122F", "Walk-behind greens mower", "Hybrid walk-behind greens mower with an electric reel drive for a quiet, consistent cut and fewer hydraulic leak points."],
  ["Jacobsen", "Eclipse2 Elite", "Walk-behind greens mower", "Battery-electric walk-behind greens mower with adjustable frequency of clip and zero emissions on the green."],
  ["Jacobsen", "Greens King IV Plus", "Riding greens mower", "Proven triplex riding greens mower that delivers a fast, even cut across large putting surfaces."],
  ["Jacobsen", "GP400", "Riding greens mower", "Riding greens mower built for clean finishes, low ground pressure and operator comfort on daily cuts."],
  ["Jacobsen", "SLF530", "Lightweight fairway mower", "Lightweight five-reel fairway mower that reduces compaction while delivering a fine, striped finish."],
  ["Jacobsen", "LF550", "Fairway mower", "Five-reel fairway mower with a wide cutting width for high productivity on large fairways."],
  ["Jacobsen", "LF570", "Fairway mower", "Heavy-duty five-reel fairway mower designed for demanding conditions and long hours on big courses."],
  ["Jacobsen", "AR321", "Rotary rough mower", "Compact rotary mower with three decks for roughs, surrounds and parks, nimble around trees and slopes."],
  ["Jacobsen", "AR331", "Rotary rough mower", "Three-deck rotary mower with all-wheel drive for consistent cutting on uneven or sloping terrain."],
  ["Jacobsen", "AR530", "Rotary rough mower", "Five-deck rotary mower for wide roughs and large open areas, combining cutting width with a quality finish."],
  ["Jacobsen", "AR730", "Rotary rough mower", "Wide-area rotary mower with seven decks for maximum productivity on expansive roughs and grounds."],
  ["Jacobsen", "TR320", "Trim & surrounds mower", "Triplex reel mower for tees, approaches and surrounds, balancing a fine cut with easy manoeuvrability."],
  ["Jacobsen", "TR330", "Trim & surrounds mower", "All-wheel-drive triplex reel mower for tees, surrounds and slopes where traction matters."],
  ["Smithco", "Sand Star I", "Bunker rake", "Compact bunker rake that grooms sand traps quickly and evenly for a smooth, playable finish."],
  ["Smithco", "Sand Star III", "Bunker rake", "Three-wheel bunker rake with strong traction for grooming bunkers and infields in one pass."],
  ["Smithco", "Sweep Star 48", "Turf sweeper", "Compact turf sweeper for collecting cores, clippings, thatch and leaves from greens and grounds."],
  ["Smithco", "Sweep Star 60", "Turf sweeper", "Tow-behind turf sweeper with a wide sweep for fast clean-up after aeration and verticutting."],
  ["Smithco", "Sweep Star V-62", "Turf sweeper", "Sweeper-vac combining brush sweeping and vacuum pickup for leaves, debris and aeration cores."],
  ["Smithco", "Spray Star 1100", "Turf sprayer", "Compact dedicated turf sprayer for greens and tees, accurate and easy to manoeuvre in tight areas."],
  ["Smithco", "Spray Star 1200", "Turf sprayer", "Mid-size dedicated turf sprayer with consistent application rates for fairways and sports fields."],
  ["Smithco", "Spray Star 1300", "Turf sprayer", "Large-capacity dedicated turf sprayer for efficient, precise coverage of big areas."],
  ["Smithco", "Tournament Ultra Lite 7576", "Greens roller", "Lightweight greens roller that smooths and firms putting surfaces to boost green speed without heavy compaction."],
  ["Smithco", "Tournament XL 7000", "Greens roller", "Wide greens roller for fast, even rolling of large greens to increase speed and consistency."],
  ["Smithco", "AER-8", "Aerator", "Tow-behind turf aerator that relieves compaction and improves air, water and nutrient movement into the root zone."],
  ["Husqvarna", "GX560", "Hover mower", "Hover mower that floats on a cushion of air, ideal for steep banks, slopes and hard-to-reach areas."],
  ["Husqvarna", "LC353", "Lawn mower", "Self-propelled petrol lawn mower with variable speed for efficient, comfortable mowing of medium lawns."],
  ["Husqvarna", "LC356", "Lawn mower", "Wide-deck self-propelled petrol lawn mower for faster coverage of larger lawns."],
  ["Husqvarna", "125B", "Handheld blower", "Lightweight handheld petrol blower for quickly clearing leaves, clippings and debris from paths and hardscapes."],
  ["Husqvarna", "350BT", "Backpack blower", "Powerful backpack blower for clearing large areas, with a harness that keeps the weight comfortable for long sessions."],
  ["Husqvarna", "321S15", "Backpack sprayer", "Petrol-powered 15 L backpack sprayer for applying fertilisers and plant-care products across turf and gardens."],
  ["Husqvarna", "320SM", "Manual sprayer", "Manual pump sprayer for spot treatments and small-area application in gardens and landscaped areas."],
  ["Husqvarna", "120 Mark II", "Chainsaw", "Easy-to-start petrol chainsaw for pruning, firewood and light tree work around the grounds."],
  ["Husqvarna", "140 Mark II", "Chainsaw", "All-round petrol chainsaw with extra power for felling small trees and storm clean-up."],
  ["Husqvarna", "143R-II", "Brushcutter", "Robust brushcutter for clearing long grass, weeds and light brush along edges and rough areas."],
  ["Husqvarna", "321R", "Brushcutter", "Professional brushcutter with a powerful engine for demanding grass and scrub clearing."],
  ["Husqvarna", "TS 342", "Lawn tractor", "Garden tractor with a wide cutting deck for comfortable, efficient mowing of large lawns and estates."],
  ["Husqvarna", "R216", "Rider mower", "Articulated front-deck rider with tight turning and excellent visibility for mowing around obstacles."],
  ["Campey", "Air2G2", "Air injection aerator", "Air-injection aerator that fractures compacted soil below the surface without disrupting play."],
  ["Campey", "Koro FTM 1.2", "Field top maker", "Field Top Maker that removes thatch, organic matter or the full surface layer in one pass for renovation."],
  ["Campey", "Verti-Drain 7316", "Deep tine aerator", "Tractor-mounted deep-tine aerator that relieves compaction and improves drainage on greens and sports fields."],
  ["Campey", "Verti-Drain 7416", "Deep tine aerator", "Wider deep-tine aerator for faster decompaction of fairways, sports pitches and large turf areas."],
  ["Campey", "Shockwave 210", "Linear decompactor", "Linear decompactor that fractures compacted soil with minimal surface disruption, so play can resume immediately."],
  ["Campey", "Shockwave 220", "Linear decompactor", "Wider-format linear decompactor for quick, low-disruption decompaction of large turf areas."],
  ["Campey", "BM50-1600", "Overseeder / brush", "Tractor-mounted verticutter for removing thatch and lateral growth to keep turf dense and healthy."],
  ["Campey", "BM50-1800", "Overseeder / brush", "Wider verticutter for faster thatch removal and surface renovation on larger areas."],
  ["Campey", "Rotoblast", "Renovation machine", "Renovation machine that clears debris and surface material, preparing turf for overseeding and topdressing."],
  ["Campey", "Rotoknife", "Slitter", "Slitter that cuts deep slits to relieve compaction and improve drainage with little surface disturbance."],
  ["Campey", "Rhea Scarifier", "Scarifier", "Scarifier for cutting out thatch and moss to open up the sward and stimulate healthy growth."],
  ["Campey", "Sandcat", "Sand spreader", "Sand spreader for accurate, even topdressing and sand application across turf surfaces."],
  ["Campey", "Rotosweep", "Sweeper / collector", "Sweeper-collector that picks up cores, thatch, leaves and debris after renovation work."],
  ["Campey", "Root Pruner", "Root pruner", "Cuts tree roots along turf edges to stop them competing with grass for water and nutrients."],
  ["Campey", "Topdrain 1000", "Drainage machine", "Drainage machine that installs sand-filled slits to move surface water off saturated turf quickly."],
  ["Campey", "Dakota 310", "Topdresser", "Compact topdresser for precise, consistent material application on greens and tees."],
  ["Campey", "Dakota 410", "Topdresser", "Turf Tender topdresser and material handler for spreading sand and compost over larger areas."],
  ["Campey", "Dakota 440", "Topdresser", "High-capacity Turf Tender topdresser for fast, even spreading on fairways and sports fields."],
  ["Campey", "Dakota Turf Trailer", "Turf trailer", "Heavy-duty turf trailer for hauling sand, soil and materials with low ground pressure on turf."],
  ["Campey", "Aeraseeder", "Seeder", "Overseeder that places seed directly into the soil for quick, even germination and turf recovery."],
  ["Campey", "Line Marker", "Line marker", "Line marker for crisp, accurate pitch and field markings with efficient paint use."],
  ["ISEKI", "NT542", "Compact tractor", "Compact tractor for towing, mowing and loader work on golf courses, estates and parks."],
  ["ISEKI", "NT554", "Compact tractor", "Versatile compact tractor with extra power for heavier implements and all-season grounds work."],
  ["ISEKI", "SXG324", "Ride-on mower", "Ride-on mower with high-lift collection for a clean finish on lawns, estates and amenity areas."],
  ["ISEKI", "SF237", "Front mower", "Front-mount mower with excellent visibility and manoeuvrability for parks, schools and grounds."],
  ["ISEKI", "SF551", "Front mower", "Powerful front-mount mower for large-area cutting in parks, municipalities and sports grounds."],
  ["ISEKI", "SRA 800", "Ride-on mower", "Compact ride-on mower for long grass and rough areas, built to handle tough conditions."],
  ["Wacker Neuson", "ET08", "Mini excavator", "Micro excavator that fits through narrow access points for trenching, irrigation and landscaping work."],
  ["Wacker Neuson", "ET66", "Compact excavator", "Compact excavator with strong digging performance for drainage, bunker construction and earthworks."],
  ["Wacker Neuson", "ET75", "Compact excavator", "Robust compact excavator for heavier earthmoving and site preparation on course construction projects."],
  ["Wacker Neuson", "EZ17", "Zero-tail mini excavator", "Zero-tail mini excavator that works close to walls and obstacles without the rear swinging out."],
  ["Wacker Neuson", "EZ20", "Zero-tail mini excavator", "Zero-tail mini excavator for confined-space digging, trenching and landscaping."],
  ["Wacker Neuson", "EZ28", "Zero-tail mini excavator", "Zero-tail mini excavator combining a compact footprint with the power for bigger digging jobs."],
  ["Wacker Neuson", "DT10", "Track dumper", "Compact track dumper for moving sand, soil and gravel across soft ground with low ground pressure."],
  ["Wacker Neuson", "DT15", "Track dumper", "Track dumper with higher payload for efficient material transport on construction and renovation sites."],
  ["Wacker Neuson", "DW30", "Wheel dumper", "Wheel dumper with a high-tip skip for fast, safe transport and unloading of materials on site."],
  ["Wacker Neuson", "RD7", "Ride-on roller", "Ride-on roller for compacting paths, cart tracks and base layers with a smooth finish."],
  ["Wacker Neuson", "BS60", "Rammer", "Vibratory rammer for compacting soil in trenches and confined areas around pipes and foundations."],
  ["Wacker Neuson", "Reversible Vibratory Plate", "Plate compactor", "Reversible plate compactor for compacting granular soils and base layers, forward and backward."],
  ["Wacker Neuson", "PT3A", "Trash pump", "Trash pump for dewatering bunkers, ponds and flooded areas, handling water with solids and debris."],
  ["Wacker Neuson", "PT6YT", "Trash pump", "Trailer-mounted high-capacity trash pump for large-scale dewatering and flood response."],
  ["Trimax", "Pegasus S5", "Rotary mower", "Wide-area rotary mower with folding wings for fast, high-quality cutting on large open areas."],
  ["Trimax", "Procut S5", "Rotary mower", "Rear-mounted rotary mower that delivers a fine, even finish on sports fields and amenity turf."],
  ["Trimax", "Striker", "Flail mower", "Heavy-duty rotary mower for long grass, roadsides and rough areas where durability counts."],
  ["Trimax", "Snake S3", "Wide-area mower", "Wide-area rotary mower with flexible decks that follow ground contours for a scalp-free cut."],
  ["Trimax", "Warlord S3", "Flail mower", "Heavy-duty flail mower for long grass, scrub and rough terrain on roadsides and parklands."],
  ["Trimax", "Ezeemow", "Rotary mower", "Compact flail mower for small tractors, ideal for rough grass, orchards and lifestyle blocks."],
].map(([brand, model, category, desc], i) => ({
  id: i, brand, model, category, desc,
  // Product photo from the manufacturer's site, named after the model (e.g. "Sand Star I" -> sand-star-i.webp)
  img: `assets/products/${model.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.webp`,
}));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (id) => document.getElementById(id);

// Quote list survives a reload on this device only.
let quote = {};
try { quote = JSON.parse(localStorage.getItem("gm-quote") || "{}"); } catch (e) { quote = {}; }
const saveQuote = () => { try { localStorage.setItem("gm-quote", JSON.stringify(quote)); } catch (e) {} };

const grid = $("productGrid");
// The home page sets data-limit="3" on the grid: three models per brand, then a tile to the full range.
const LIMIT = grid ? +grid.dataset.limit || 0 : 0;
let activeBrand = "All";
let query = "";
let shown = [];   // the products on screen, in order, so the popup can step through them

if ($("modelCount")) $("modelCount").textContent = PRODUCTS.length;
document.querySelectorAll("[data-model-count]").forEach((el) => (el.textContent = PRODUCTS.length));
if ($("year")) $("year").textContent = new Date().getFullYear();

// Scrolls to a section. The home page's motion script replaces it once smooth scrolling is up.
let scrollToTarget = (el) => el.scrollIntoView({ behavior: "smooth" });

// ── Brands (home page) ──────────────────────────────────────
if ($("brandGrid")) {
  $("brandGrid").innerHTML = Object.entries(BRANDS).map(([name, b]) => {
    const n = PRODUCTS.filter((p) => p.brand === name).length;
    return `<button class="brand-card" type="button" data-brand="${esc(name)}">
      <span class="brand-logo"><img src="${brandLogo(name)}" alt="${esc(name)} logo" loading="lazy" /></span>
      <span class="tag">${esc(b.tag)}</span><h3>${esc(name)}</h3><p>${esc(b.blurb)}</p>
      <span class="n">${n} models <span>&rarr;</span></span></button>`;
  }).join("") + `<div class="brand-card coverage"><span class="tag">Coverage</span><h3>Luzon &amp; VisMin</h3><p>Sales, demos and service for clubs, resorts, LGUs and agencies nationwide, from four branches.</p></div>`;
  $("brandGrid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-brand]");
    if (card) showBrand(card.dataset.brand);
  });
}

// Opens the lineup on one brand, or on one model when `model` is given (the hero hotspot).
function showBrand(name, model = "") {
  activeBrand = name;
  query = model.toLowerCase();
  if ($("search")) $("search").value = model;
  renderFilters(); renderProducts();
  scrollToTarget($("catalog"));
}
window.showBrand = showBrand;

// ── Filters and search ──────────────────────────────────────
function renderFilters() {
  if (!$("filters")) return;
  const names = ["All", ...Object.keys(BRANDS)];
  $("filters").innerHTML = names.map((n) =>
    `<button class="chip" type="button" data-f="${esc(n)}" aria-pressed="${n === activeBrand}">${esc(n)}</button>`).join("");
}
$("filters")?.addEventListener("click", (e) => {
  const c = e.target.closest("[data-f]");
  if (!c) return;
  activeBrand = c.dataset.f; renderFilters(); renderProducts();
  if (!LIMIT) history.replaceState(null, "", activeBrand === "All" ? location.pathname : `#brand=${encodeURIComponent(activeBrand)}`);
});
$("search")?.addEventListener("input", (e) => { query = e.target.value.trim().toLowerCase(); renderProducts(); });

// ── Product grid ────────────────────────────────────────────
const card = (p) => {
  const inQ = quote[p.id];
  return `<article class="product">
    <button class="pimg" type="button" data-detail="${p.id}" aria-label="View details: ${esc(p.brand)} ${esc(p.model)}">
      <img src="${esc(p.img)}" alt="${esc(p.brand)} ${esc(p.model)}" loading="lazy" onerror="this.style.visibility='hidden'" />
      <span class="peek" aria-hidden="true">View details</span>
    </button>
    <span class="pb">${esc(p.brand)}</span>
    <h4><button type="button" data-detail="${p.id}">${esc(p.model)}</button></h4>
    <span class="cat">${esc(p.category)}</span>
    <p class="desc">${esc(p.desc)}</p>
    <button class="add ${inQ ? "added" : ""}" type="button" data-add="${p.id}">${inQ ? "✓ In quote" : "Add to quote"}</button>
  </article>`;
};
const moreTile = (brand) => {
  const n = PRODUCTS.filter((p) => p.brand === brand).length;
  return `<a class="product more" href="equipment.html#brand=${encodeURIComponent(brand)}">
    <span class="more-logo"><img src="${brandLogo(brand)}" alt="" loading="lazy" /></span>
    <strong>All ${n} ${esc(brand)} models</strong>
    <span>View the full range →</span>
  </a>`;
};

function renderProducts() {
  if (!grid) return;
  const matches = PRODUCTS.filter((p) =>
    (activeBrand === "All" || p.brand === activeBrand) &&
    (!query || `${p.brand} ${p.model} ${p.category} ${p.desc}`.toLowerCase().includes(query)));
  let html = "";
  if (LIMIT && !query) {
    // Home page: each brand's three featured models, then a tile to its full range.
    const brands = activeBrand === "All" ? Object.keys(BRANDS) : [activeBrand];
    shown = brands.flatMap((b) => FEATURED[b].map((m) => PRODUCTS.find((p) => p.brand === b && p.model === m)).filter(Boolean));
    html = brands.map((b) => shown.filter((p) => p.brand === b).map(card).join("") + moreTile(b)).join("");
  } else {
    shown = matches;
    html = matches.map(card).join("");
  }
  grid.innerHTML = html || `<p class="empty">No equipment matches "${esc(query)}".</p>`;
}
grid?.addEventListener("click", (e) => {
  const d = e.target.closest("[data-detail]");
  if (d) { openDetails(+d.dataset.detail); return; }
  const b = e.target.closest("[data-add]");
  if (b) toggleQuote(+b.dataset.add);
});
function toggleQuote(id) {
  if (quote[id]) delete quote[id]; else quote[id] = 1;
  saveQuote(); renderProducts(); renderQuote();
  if (pd?.open && current?.id === id) fillDetails(current);
}

// ── Product details popup ───────────────────────────────────
const DETAILS = window.PRODUCT_DETAILS || {};
document.body.insertAdjacentHTML("beforeend", `
  <dialog class="pd" id="pd" aria-labelledby="pdTitle">
    <button class="pd-close" type="button" id="pdClose" aria-label="Close">&times;</button>
    <div class="pd-media">
      <img class="pd-brandlogo" id="pdLogo" alt="" />
      <img class="pd-photo" id="pdPhoto" alt="" />
      <div class="pd-nav"><button type="button" id="pdPrev" aria-label="Previous product">←</button><button type="button" id="pdNext" aria-label="Next product">→</button></div>
    </div>
    <div class="pd-body" id="pdBody"></div>
  </dialog>`);
const pd = $("pd");
let current = null;

function fillDetails(p) {
  current = p;
  const d = DETAILS[p.model] || {};
  const specs = d.specs || [], feats = d.features || [], overview = d.overview || [];
  $("pdPhoto").src = p.img; $("pdPhoto").alt = `${p.brand} ${p.model}`;
  $("pdLogo").src = brandLogo(p.brand); $("pdLogo").alt = `${p.brand} logo`;
  const inQ = quote[p.id];
  $("pdBody").innerHTML = `
    <span class="pb">${esc(p.brand)} &middot; ${esc(BRANDS[p.brand]?.tag || "")}</span>
    <h2 id="pdTitle">${esc(p.model)}</h2>
    <span class="cat">${esc(p.category)}</span>
    <p class="desc">${esc(p.desc)}</p>
    ${overview.length ? `<h3>From the manufacturer</h3>${overview.map((t) => `<p class="desc" style="margin-top:8px;font-size:14px">${esc(t)}</p>`).join("")}` : ""}
    ${feats.length ? `<h3>Features</h3><ul class="pd-feats">${feats.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
    ${specs.length ? `<h3>Specifications</h3><table class="pd-specs"><tbody>${specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
      ${d.shared ? `<p class="pd-note">Specifications are from the manufacturer for this model range; your quotation confirms the exact configuration.</p>` : ""}`
      : `<h3>Specifications</h3><p class="pd-note">${d.shared && (overview.length || feats.length) ? "Details above are from the manufacturer for this model range. " : ""}We'll include the full specifications with your quotation.</p>`}
    <div class="pd-actions">
      <button class="add ${inQ ? "added" : ""}" type="button" data-pd-add>${inQ ? "✓ In quote" : "Add to quote"}</button>
      <button class="cta" type="button" data-pd-demo>Request a demo</button>
    </div>`;
  $("pdPrev").hidden = $("pdNext").hidden = shown.length < 2;
}
function openDetails(id) {
  const p = PRODUCTS[id];
  if (!p) return;
  fillDetails(p);
  if (!pd.open) { pd.showModal(); document.documentElement.classList.add("locked"); window.lenis?.stop?.(); }
  $("pdBody").scrollTop = 0;
}
function closeDetails() { pd.close(); }
pd.addEventListener("close", () => { document.documentElement.classList.remove("locked"); window.lenis?.start?.(); });
$("pdClose").addEventListener("click", closeDetails);
pd.addEventListener("click", (e) => { if (e.target === pd) closeDetails(); });   // backdrop
const step = (d) => {
  if (!current || shown.length < 2) return;
  const i = shown.findIndex((p) => p.id === current.id);
  fillDetails(shown[(i + d + shown.length) % shown.length]);
};
$("pdPrev").addEventListener("click", () => step(-1));
$("pdNext").addEventListener("click", () => step(1));
pd.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});
$("pdBody").addEventListener("click", (e) => {
  if (e.target.closest("[data-pd-add]")) toggleQuote(current.id);
  if (e.target.closest("[data-pd-demo]")) {
    // A demo request goes through the quote form, with this machine added and the request noted.
    if (!quote[current.id]) { quote[current.id] = 1; saveQuote(); renderProducts(); renderQuote(); }
    const notes = document.querySelector("#quoteForm [name=notes]");
    const ask = `Demo request: ${current.brand} ${current.model}.`;
    if (notes && !notes.value.includes(ask)) notes.value = (ask + " " + notes.value).trim();
    const type = document.querySelector("#quoteForm [name=type]");
    if (type) type.value = "Demo";
    closeDetails(); openDrawer();
  }
});

// ── Quote drawer ────────────────────────────────────────────
const drawer = $("drawer"), drawerBg = $("drawerBg");
function openDrawer() { drawer.classList.add("open"); drawerBg.classList.add("open"); loadLocations(); }
function closeDrawer() { drawer.classList.remove("open"); drawerBg.classList.remove("open"); }
document.querySelectorAll("[data-open-quote]").forEach((b) => b.addEventListener("click", openDrawer));
// Buttons that open the drawer on a request type: data-open-demo, or data-request-type="Government quotation"
document.querySelectorAll("[data-open-demo], [data-request-type]").forEach((b) => b.addEventListener("click", () => {
  const type = document.querySelector("#quoteForm [name=type]");
  if (type) type.value = b.dataset.requestType || "Demo";
  openDrawer();
}));
$("closeDrawer").addEventListener("click", closeDrawer);
drawerBg.addEventListener("click", closeDrawer);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pd.open) closeDrawer(); });

function quoteItems() {
  return Object.entries(quote).map(([id, qty]) => ({ p: PRODUCTS[id], qty })).filter((x) => x.p);
}
function renderQuote() {
  const items = quoteItems();
  $("quoteCount").textContent = items.reduce((s, x) => s + x.qty, 0);
  $("quoteLines").innerHTML = items.length ? items.map(({ p, qty }) => `
    <div class="line">
      <div><strong>${esc(p.brand)} ${esc(p.model)}</strong><small>${esc(p.category)}</small></div>
      <input class="qty" type="number" min="1" value="${qty}" data-qty="${p.id}" aria-label="Quantity" />
      <button class="rm" type="button" data-rm="${p.id}">Remove</button>
    </div>`).join("") : `<p class="empty" style="padding:24px 0;background:none;border:0">Your quote is empty. Add equipment from the lineup.</p>`;
}
$("quoteLines").addEventListener("input", (e) => {
  const id = e.target.dataset.qty;
  if (id == null) return;
  quote[id] = Math.max(1, parseInt(e.target.value, 10) || 1);
  saveQuote(); renderQuote();
});
$("quoteLines").addEventListener("click", (e) => {
  const id = e.target.dataset.rm;
  if (id == null) return;
  delete quote[id]; saveQuote(); renderQuote(); renderProducts();
});
// ---------------------------------------------------------------------
// Delivery location: the region, then its city or municipality, then its barangay, typed and picked from the
// lists (assets/data/ph-locations.json and assets/data/barangays/<the region's place in that list>.json, from
// the PSA's PSGC). Loaded when the quote drawer first opens; the last location used is filled in next time.
// ---------------------------------------------------------------------
let PH_LOCATIONS = null;
const PH_BARANGAYS = {}, LOCATION_KEY = "gm-quote-location";
async function loadLocations() {
  const region = $("qRegion");
  if (!region || PH_LOCATIONS) return;
  try { PH_LOCATIONS = await (await fetch("assets/data/ph-locations.json")).json(); } catch (e) { return; }
  region.insertAdjacentHTML("beforeend", PH_LOCATIONS.map(([r]) => `<option>${esc(r)}</option>`).join(""));
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LOCATION_KEY) || "null"); } catch (e) { /* private mode */ }
  if (saved && !region.value && PH_LOCATIONS.some(([r]) => r === saved.region)) {
    region.value = saved.region; onRegion();
    $("qCity").value = saved.city || "";
    await onCity();
    if ([...$("qBarangayList").options].some((o) => o.value === saved.barangay)) $("qBarangay").value = saved.barangay;
  }
}
function onRegion() {
  const region = $("qRegion"), city = $("qCity");
  const cities = ((PH_LOCATIONS || []).find(([r]) => r === region.value) || [, []])[1];
  $("qCityList").innerHTML = cities.map((c) => `<option value="${esc(c)}"></option>`).join("");
  city.disabled = !region.value;
  if (city.value && !cities.includes(city.value)) city.value = "";
  onCity();
}
// The barangays show once the city matches one on the list
async function onCity() {
  const region = $("qRegion"), city = $("qCity"), barangay = $("qBarangay"), list = $("qBarangayList");
  const i = (PH_LOCATIONS || []).findIndex(([r]) => r === region.value), wanted = city.value.trim();
  const ready = i >= 0 && PH_LOCATIONS[i][1].includes(wanted);
  let names = [];
  if (ready) {
    if (!PH_BARANGAYS[i]) { try { PH_BARANGAYS[i] = await (await fetch(`assets/data/barangays/${i}.json`)).json(); } catch (e) { PH_BARANGAYS[i] = null; } }
    if (city.value.trim() !== wanted) return; // the city changed while the list was loading
    names = (PH_BARANGAYS[i] || {})[wanted] || [];
  }
  if (list.dataset.city === wanted && names.length) return;
  list.dataset.city = wanted;
  list.innerHTML = names.map((b) => `<option value="${esc(b)}"></option>`).join("");
  barangay.disabled = !ready; // without the list (it didn't load), the barangay can still be typed
  if (barangay.value && !(ready && (!names.length || names.includes(barangay.value)))) barangay.value = "";
}
if ($("qRegion")) { $("qRegion").addEventListener("change", onRegion); $("qCity").addEventListener("input", onCity); }
// "Alabang, Muntinlupa City, NCR – National Capital Region"; also kept for next time
function locationText(f) {
  const region = (f.get("region") || "").trim(), city = (f.get("city") || "").trim(), barangay = (f.get("barangay") || "").trim();
  if (region) try { localStorage.setItem(LOCATION_KEY, JSON.stringify({ region, city, barangay })); } catch (e) { /* private mode */ }
  return [barangay, city, region].filter(Boolean).join(", ");
}

// Saved to the database (assets/js/db.js); if that fails, the request opens as an email instead so it isn't lost
function mailtoRequest(f, items, type) {
  const lines = items.map(({ p, qty }) => `- ${qty} x ${p.brand} ${p.model}`);
  const body = [
    `Request: ${type}`,
    `Name: ${f.get("name")}`, `Organization: ${f.get("org")}`, `Email: ${f.get("email")}`, `Mobile: ${f.get("phone")}`, `Location: ${locationText(f)}`, "",
    "Equipment:", ...(lines.length ? lines : ["- (none selected)"]), "", `Notes: ${f.get("notes")}`,
  ].join("\n");
  location.href = `mailto:info@sjkguahan.com?subject=${encodeURIComponent(`Groundmasters.ph ${type.toLowerCase()} request`)}&body=${encodeURIComponent(body)}`;
}
$("quoteForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target, f = new FormData(form), items = quoteItems();
  const type = f.get("type") || "Quotation";
  const button = form.querySelector("button[type=submit]");
  const status = $("quoteStatus");
  button.disabled = true; button.textContent = "Sending…"; status.textContent = "";
  try {
    const { reference } = await window.saveRequest({
      type, source: document.title, name: f.get("name").trim(), organization: f.get("org").trim(),
      email: f.get("email").trim(), phone: f.get("phone").trim(), location: locationText(f), notes: f.get("notes").trim(),
      items: items.map(({ p, qty }) => ({ brand: p.brand, model: p.model, category: p.category, qty })),
    });
    for (const id in quote) delete quote[id];
    saveQuote(); renderQuote(); renderProducts(); form.reset(); onRegion();
    status.innerHTML = `<strong>Request sent.</strong> Your reference is <b>${esc(reference)}</b>. Our team will contact you within one business day.`;
    status.className = "form-status ok";
  } catch (err) {
    console.warn("Request not saved:", err.message || err);
    status.textContent = "We couldn't send it from the site, so it's opening in your email app instead.";
    status.className = "form-status err";
    mailtoRequest(f, items, type);
  } finally {
    button.disabled = false; button.textContent = "Send request";
  }
});

// The equipment page opens on a brand from its link, e.g. equipment.html#brand=Smithco
const fromHash = decodeURIComponent((location.hash.match(/brand=([^&]+)/) || [])[1] || "");
if (!LIMIT && BRANDS[fromHash]) activeBrand = fromHash;

renderFilters(); renderProducts(); renderQuote();
