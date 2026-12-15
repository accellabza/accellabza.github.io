/* ACCEL Lab — South African mangrove database.
   Reads data/mangroves.json (the sites) and data/coastline.geojson (the outline map).
   To add or change sites, edit data/mangroves.json only. */

(async function () {
  const GROUPS = {
    trees: { label: "Mangrove trees", one: "tree species", color: "#3d6b35" },
    crabs: { label: "Crabs", one: "crab species", color: "#a3532e" },
    gastropods: { label: "Gastropods", one: "gastropod species", color: "#2f6479" },
  };
  const KEYS = Object.keys(GROUPS);
  const $ = id => document.getElementById(id);
  const html = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const [db, coast] = await Promise.all([
    fetch("data/mangroves.json", { cache: "no-cache" }).then(r => r.json()),
    fetch("data/coastline.geojson").then(r => r.json()).catch(() => null),
  ]);

  // A site's count is the length of its species list when the list is filled in, otherwise the number given in "counts".
  const count = (s, k) => (s.species?.[k]?.length ? s.species[k].length : (s.counts?.[k] ?? 0));
  const sites = db.sites.slice().sort((a, b) => b.lat - a.lat); // north to south
  const max = Object.fromEntries(KEYS.map(k => [k, Math.max(1, ...sites.map(s => count(s, k)))]));
  let metric = "trees", selected = null;

  if (db.sample) { $("mg-sample").hidden = false; $("mg-sample").textContent = db.about || "These are sample data."; }

  // Summary figures: species recorded across all sites when lists exist, otherwise the richest single site.
  // Each group uses its species lists once every site has one; until then it shows the richest site.
  const stat = (num, lbl) => `<div class="stat"><div class="num">${num}</div><div class="lbl">${lbl}</div></div>`;
  $("mg-stats").innerHTML = stat(sites.length, "Mangrove estuaries") + KEYS.map(k => {
    if (sites.every(s => s.species?.[k]?.length)) return stat(new Set(sites.flatMap(s => s.species[k])).size, `${GROUPS[k].one} recorded`);
    return stat(max[k], `${GROUPS[k].one} at the richest site`);
  }).join("");

  const provinces = [...new Set(sites.map(s => s.province))];
  $("mg-province").innerHTML = `<option value="">All provinces</option>` + provinces.map(p => `<option>${html(p)}</option>`).join("");

  // ---------- Map ----------
  const map = L.map("map", { scrollWheelZoom: false, zoomSnap: 0.25 });
  const outline = L.layerGroup();
  if (coast) {
    L.geoJSON(coast, {
      interactive: false,
      style: f => ({ color: "#8e9a94", weight: f.properties.za ? 1.2 : .6, fillColor: f.properties.za ? "#eef0ec" : "#f6f7f5", fillOpacity: 1 }),
    }).addTo(outline);
  }
  const streets = L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>', maxZoom: 18 });
  const satellite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Imagery &copy; Esri", maxZoom: 18 });
  (coast ? outline : streets).addTo(map);
  L.control.layers({ ...(coast ? { "Outline": outline } : {}), "Map": streets, "Satellite": satellite }, null, { position: "topright" }).addTo(map);

  const markers = {};
  const dots = L.featureGroup().addTo(map);
  sites.forEach(s => {
    const m = L.circleMarker([s.lat, s.lng], { color: "#fff", weight: 1.5, fillOpacity: .9 });
    m.bindTooltip(s.name, { direction: "top", offset: [0, -6] });
    m.on("click", () => select(s.id, false));
    markers[s.id] = m;
  });

  function styleMarkers() {
    const c = GROUPS[metric].color;
    sites.forEach(s => {
      const v = count(s, metric);
      markers[s.id].setStyle({ fillColor: c, radius: 5 + 13 * Math.sqrt(v / max[metric]),
        weight: s.id === selected ? 3 : 1.5, color: s.id === selected ? "#17211d" : "#fff" });
    });
  }

  // ---------- List ----------
  function visible() {
    const q = $("mg-search").value.trim().toLowerCase(), p = $("mg-province").value;
    return sites.filter(s => (!p || s.province === p) && (!q || s.name.toLowerCase().includes(q)));
  }
  function drawList() {
    const list = visible();
    dots.clearLayers();
    list.forEach(s => dots.addLayer(markers[s.id]));
    $("mg-hint").textContent = `${list.length} of ${sites.length} estuaries, north to south. Dot size shows the number of ${GROUPS[metric].one}.`;
    $("mg-list").innerHTML = list.map(s => `
      <li data-id="${html(s.id)}" class="${s.id === selected ? "selected" : ""}" tabindex="0">
        <div class="nm">${html(s.name)}</div>
        <div class="sub">${KEYS.map(k => `<span class="${k === metric ? "cur" : ""}">${count(s, k)} ${k === "trees" ? "trees" : k}</span>`).join(" ")}</div>
      </li>`).join("") || `<li class="sub">No estuaries match. Clear the search or choose all provinces.</li>`;
    $("mg-list").querySelectorAll("li[data-id]").forEach(li => {
      li.addEventListener("click", () => select(li.dataset.id, true));
      li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(li.dataset.id, true); } });
    });
    styleMarkers();
  }

  // ---------- North-to-south bars ----------
  function drawBars() {
    $("mg-gradient-title").textContent = `${GROUPS[metric].label}, north to south`;
    const c = GROUPS[metric].color;
    $("mg-bars").innerHTML = sites.map(s => {
      const v = count(s, metric);
      return `<button type="button" class="mg-bar${s.id === selected ? " on" : ""}" data-id="${html(s.id)}">
        <span class="mg-bar-name">${html(s.name)}</span>
        <span class="mg-bar-track"><span style="width:${(v / max[metric] * 100).toFixed(1)}%;background:${c}"></span></span>
        <span class="mg-bar-val">${v}</span></button>`;
    }).join("");
    $("mg-bars").querySelectorAll(".mg-bar").forEach(b => b.addEventListener("click", () => select(b.dataset.id, true)));
  }

  // ---------- Site detail ----------
  function select(id, fly) {
    const s = sites.find(x => x.id === id);
    if (!s) return;
    selected = id;
    try { history.replaceState(null, "", "#" + id); } catch (e) {}
    $("mg-detail").hidden = false;
    $("mg-name").textContent = s.name;
    $("mg-where").textContent = `${s.province}. ${Math.abs(s.lat).toFixed(2)}° S, ${s.lng.toFixed(2)}° E${s.area_ha ? `. Mangrove area about ${s.area_ha} ha` : ""}`;
    $("mg-counts").innerHTML = KEYS.map(k => {
      const v = count(s, k);
      return `<div class="mg-count">
        <div class="num" style="color:${GROUPS[k].color}">${v}</div>
        <div class="lbl">${GROUPS[k].one}</div>
        <div class="mg-count-track"><span style="width:${(v / max[k] * 100).toFixed(1)}%;background:${GROUPS[k].color}"></span></div>
        <div class="mg-count-note">Highest at any site: ${max[k]}</div>
      </div>`;
    }).join("");
    $("mg-species").innerHTML = KEYS.map(k => {
      const list = s.species?.[k] || [];
      return `<div><h3>${GROUPS[k].label}</h3>${list.length
        ? `<ul>${list.map(n => `<li><em>${html(n)}</em></li>`).join("")}</ul>`
        : `<p class="mg-hint">Species list to come.</p>`}</div>`;
    }).join("");
    $("mg-source").textContent = [s.notes, s.source ? `Source: ${s.source}` : ""].filter(Boolean).join(" ");
    $("mg-download-site").onclick = () => download([s], `${s.id}_mangrove_biodiversity.csv`);
    drawList(); drawBars();
    const li = $("mg-list").querySelector(`li[data-id="${CSS.escape(id)}"]`);
    if (li) li.scrollIntoView({ block: "nearest" });
    if (fly) { map.flyTo([s.lat, s.lng], 10, { duration: .8 }); }
    markers[s.id].openTooltip();
    if (fly) $("mg-detail").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ---------- Downloads ----------
  function download(rows, name) {
    const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["id", "name", "province", "latitude", "longitude", "tree_species", "crab_species", "gastropod_species", "tree_list", "crab_list", "gastropod_list"];
    const body = rows.map(s => [s.id, s.name, s.province, s.lat, s.lng, count(s, "trees"), count(s, "crabs"), count(s, "gastropods"),
      (s.species?.trees || []).join("; "), (s.species?.crabs || []).join("; "), (s.species?.gastropods || []).join("; ")].map(cell).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  $("mg-download-all").addEventListener("click", () => download(sites, "south_african_mangroves.csv"));

  // ---------- Controls ----------
  document.querySelectorAll(".mg-metric button").forEach(b => b.addEventListener("click", () => {
    metric = b.dataset.metric;
    document.querySelectorAll(".mg-metric button").forEach(x => x.classList.toggle("on", x === b));
    drawList(); drawBars();
  }));
  $("mg-search").addEventListener("input", drawList);
  $("mg-province").addEventListener("change", drawList);

  map.fitBounds(L.latLngBounds(sites.map(s => [s.lat, s.lng])).pad(0.35));
  drawList(); drawBars();
  const start = location.hash.slice(1);
  if (start && sites.some(s => s.id === start)) select(start, true);
})().catch(err => {
  console.error(err);
  document.getElementById("map").innerHTML = `<p style="padding:24px">The mangrove database could not load. ${err.message}</p>`;
});
