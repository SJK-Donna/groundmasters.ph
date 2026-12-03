// =====================================================================
// Branch map (after golfcarts.ph): a dot-matrix map of the Philippines with
// the four SJK Guahan branches. Routes run from Manila to the others;
// choosing a branch flies the camera to it. The coastline
// (assets/map/philippines.svg) is Natural Earth 1:10m data, projected with
// the same formula as branchMapPoint() so the pins line up. Without
// JavaScript nothing is drawn; with it, the branch list carries every address.
// =====================================================================
(() => {
  const mount = document.getElementById("branchMount");
  if (!mount) return;

  const BRANCHES = [
    { name: "Manila", lat: 14.5857, lon: 120.9947,
      address: "1877 Honda Cars Manila Building, Paz M. Guazon St. cor Pres. Quirino Ave. Paco, Manila, 1007 National Capital Region",
      phones: ["(02) 7745-5089", "(+63) 999 997 7688", "(+63) 917 631 2184"] },
    { name: "Cebu", lat: 10.3453, lon: 123.9305,
      address: "Unit 301 Clotilde Commercial Center, ML Quezon Ave., Casuntingan, Mandaue City, 6014 Cebu",
      phones: ["(+63) 917 310 5239"] },
    { name: "Laguna", lat: 14.2776, lon: 121.0835,
      address: "Nissan Technopark, Purok 5 NMPI Rd, City of Santa Rosa, Laguna", phones: [] },
    { name: "Clark", lat: 15.1742, lon: 120.5309,
      address: "Unit 16E-F, Philexcel Business Park, M.A. Roxas Highway, Clark Freeport Zone, Pampanga", phones: [] },
  ];
  const MAP = {
    lon0: 116, lat0: 21.5,
    kx: 100 * Math.cos(12.5 * Math.PI / 180), ky: 100,
    hub: 0,           // Manila: routes start here
    focusWidth: 110,  // view width when flying to one branch (about 1.1 degrees)
    flyMs: 1400,
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // lat / lon -> map units (1 degree of latitude = 100 units)
  const point = (b) => [(b.lon - MAP.lon0) * MAP.kx, (MAP.lat0 - b.lat) * MAP.ky];
  const latLon = (x, y) => [MAP.lat0 - y / MAP.ky, x / MAP.kx + MAP.lon0];
  const fmt = (lat, lon) => `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
  const pts = BRANCHES.map(point);

  // A view that fits every branch, with room around it, at the given width / height ratio
  const overviewFor = (aspect) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const w = (Math.max(...xs) - Math.min(...xs)) * 1.6, h = (Math.max(...ys) - Math.min(...ys)) * 1.35;
    const width = Math.max(w, h * aspect);
    return { cx, cy, w: width, h: width / aspect };
  };
  // Curved route from the hub to a branch: a quadratic curve bowed to one side
  const route = ([x1, y1], [x2, y2]) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(mx - dy * 0.22).toFixed(1)} ${(my + dx * 0.22).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  const hub = pts[MAP.hub];
  const v0 = overviewFor(4 / 3);

  mount.innerHTML = `
    <div class="branch-grid">
      <div id="branch-map" class="branch-map">
        <svg id="branch-map-svg" viewBox="${v0.cx - v0.w / 2} ${v0.cy - v0.h / 2} ${v0.w} ${v0.h}" role="img" aria-label="Map of the Philippines showing the four branches">
          <defs><pattern id="branch-map-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1"></circle></pattern></defs>
          <g id="branch-map-land"></g>
          <g class="branch-map-routes">
            ${pts.map((p, i) => i === MAP.hub ? "" : `
              <path id="branch-route-${i}" d="${route(hub, p)}" class="branch-route"></path>
              <circle class="branch-packet" r="2.5">${reduce ? "" : `<animateMotion dur="${3 + i * 0.6}s" repeatCount="indefinite"><mpath href="#branch-route-${i}"></mpath></animateMotion>`}</circle>`).join("")}
          </g>
          <g class="branch-map-pins">
            ${BRANCHES.map((b, i) => `
              <g class="branch-pin" data-branch="${i}" transform="translate(${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)})">
                <circle class="branch-pin-pulse" r="6"></circle>
                <circle class="branch-pin-pulse late" r="6"></circle>
                <circle class="branch-pin-core" r="5"></circle>
                <text class="branch-pin-label" x="12" y="4">${esc(b.name)}</text>
              </g>`).join("")}
          </g>
        </svg>
        <div class="branch-map-grid" aria-hidden="true"></div>
        <div class="branch-map-sweep" aria-hidden="true"></div>
        <p class="branch-map-hud" aria-hidden="true"><span id="branch-map-readout">${fmt(...latLon(v0.cx, v0.cy))}</span><span id="branch-map-zoom">1.0×</span></p>
        <button type="button" id="branch-map-reset" class="cta branch-map-reset" hidden>Show all branches</button>
      </div>
      <ol class="branch-list" aria-label="Branches">
        ${BRANCHES.map((b, i) => `
          <li class="branch-item" data-branch="${i}">
            <button type="button" class="branch-item-select" data-branch="${i}" aria-pressed="false" aria-controls="branch-map">
              <span class="bt"><span class="bn">${esc(b.name)}</span><span class="branch-coords">${fmt(b.lat, b.lon)}</span></span>
              <span class="ba">${esc(b.address)}</span>
            </button>
            <p class="branch-links">
              ${b.phones.length ? b.phones.map((ph) => `<a href="tel:${ph.replace(/[^\d+]/g, "")}">${esc(ph)}</a>`).join("") : `<a href="mailto:info@sjkguahan.com">Email us</a>`}
              <a class="dir" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}" target="_blank" rel="noopener">Get directions<span class="sr-only"> to the ${esc(b.name)} branch (opens Google Maps)</span></a>
            </p>
          </li>`).join("")}
      </ol>
    </div>`;

  const box = document.getElementById("branch-map");
  const svg = document.getElementById("branch-map-svg");
  const pins = [...svg.querySelectorAll(".branch-pin")];
  const items = [...mount.querySelectorAll(".branch-item")];
  const pattern = svg.querySelector("#branch-map-dots");
  const readout = document.getElementById("branch-map-readout");
  const zoomLabel = document.getElementById("branch-map-zoom");
  const reset = document.getElementById("branch-map-reset");
  let overview = v0, view = v0, frame = 0, selected = null;

  // Draws the camera: viewBox, plus pins, dots and packets kept at a constant size on screen
  const draw = (v) => {
    view = v;
    svg.setAttribute("viewBox", `${v.cx - v.w / 2} ${v.cy - v.h / 2} ${v.w} ${v.h}`);
    const unit = v.w / Math.max(1, box.clientWidth);   // map units per screen pixel
    pins.forEach((pin, i) => pin.setAttribute("transform", `translate(${pts[i][0]} ${pts[i][1]}) scale(${unit})`));
    svg.querySelectorAll(".branch-packet").forEach((p) => p.setAttribute("r", 2.5 * unit));
    const dot = 7 * unit;
    pattern.setAttribute("width", dot); pattern.setAttribute("height", dot);
    pattern.firstElementChild.setAttribute("cx", dot / 2); pattern.firstElementChild.setAttribute("cy", dot / 2);
    pattern.firstElementChild.setAttribute("r", 1.2 * unit);
    readout.textContent = fmt(...latLon(v.cx, v.cy));
    zoomLabel.textContent = `${(overview.w / v.w).toFixed(1)}×`;
  };
  // cubic-bezier(0.22, 1, 0.36, 1) as a function of time 0..1
  const ease = (t) => {
    const p1x = 0.22, p1y = 1, p2x = 0.36, p2y = 1;
    const bez = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
    let s = t;
    for (let i = 0; i < 6; i++) {
      const x = bez(p1x, p2x, s) - t;
      const dx = 3 * p1x * (1 - s) ** 2 + 6 * (p2x - p1x) * s * (1 - s) + 3 * (1 - p2x) * s * s;
      if (Math.abs(dx) < 1e-6) break;
      s = Math.min(1, Math.max(0, s - x / dx));
    }
    return bez(p1y, p2y, s);
  };
  // Smooth camera move: centre eases linearly, zoom eases on a log scale so it feels even
  const flyTo = (target) => {
    cancelAnimationFrame(frame);
    if (reduce) { draw(target); return; }
    const from = { ...view }, start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / MAP.flyMs), e = ease(t);
      const w = Math.exp(Math.log(from.w) + (Math.log(target.w) - Math.log(from.w)) * e);
      draw({ cx: from.cx + (target.cx - from.cx) * e, cy: from.cy + (target.cy - from.cy) * e, w, h: w * (target.h / target.w) });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  const aspect = () => box.clientWidth / Math.max(1, box.clientHeight);
  const focusView = (i) => ({ cx: pts[i][0], cy: pts[i][1], w: MAP.focusWidth, h: MAP.focusWidth / aspect() });

  const select = (i) => {
    selected = i;
    items.forEach((li, k) => {
      li.classList.toggle("is-selected", k === i);
      li.querySelector(".branch-item-select").setAttribute("aria-pressed", String(k === i));
    });
    pins.forEach((pin, k) => pin.classList.toggle("is-selected", k === i));
    reset.hidden = i === null;
    flyTo(i === null ? overview : focusView(i));
  };
  const highlight = (i, on) => pins[i] && pins[i].classList.toggle("is-hovered", on);
  mount.addEventListener("click", (e) => {
    const btn = e.target.closest(".branch-item-select");
    if (btn) select(selected === +btn.dataset.branch ? null : +btn.dataset.branch);
    const pin = e.target.closest(".branch-pin");
    if (pin) select(+pin.dataset.branch);
    if (e.target.closest("#branch-map-reset")) select(null);
  });
  mount.addEventListener("mouseover", (e) => { const li = e.target.closest(".branch-item"); if (li) highlight(+li.dataset.branch, true); });
  mount.addEventListener("mouseout", (e) => { const li = e.target.closest(".branch-item"); if (li) highlight(+li.dataset.branch, false); });

  const layout = () => {
    overview = overviewFor(aspect());
    cancelAnimationFrame(frame);
    draw(selected === null ? overview : focusView(selected));
  };
  layout();
  new ResizeObserver(layout).observe(box);

  // Moving parts, only while the map is on screen: the pins' two pulsing rings, the routes' crawling dashes and the radar sweep.
  if (!reduce) {
    const pulses = [...svg.querySelectorAll(".branch-pin-pulse")];
    const routes = [...svg.querySelectorAll(".branch-route")];
    const sweep = box.querySelector(".branch-map-sweep");
    let on = false, raf = 0;
    const tick = (t) => {
      pulses.forEach((c) => {
        const k = ((t + (c.classList.contains("late") ? 1200 : 0)) % 2400) / 2400, e = 1 - (1 - k) ** 3;
        c.style.transform = `scale(${1 + e * 3.5})`; c.style.opacity = `${0.9 * (1 - k)}`;
      });
      routes.forEach((r) => (r.style.strokeDashoffset = `${-(t / 80) % 20}`));
      sweep.style.rotate = `${(t / 9000) * 360}deg`;
      if (on) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on) { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    }).observe(box);
  }

  // The coastline loads separately so the page doesn't wait for it
  fetch("assets/map/philippines.svg").then((r) => (r.ok ? r.text() : "")).then((text) => {
    const d = (text.match(/\sd="([^"]+)"/) || [])[1];
    if (d) document.getElementById("branch-map-land").innerHTML = `<path class="branch-map-land" d="${d}"></path>`;
  }).catch(() => {});
})();
