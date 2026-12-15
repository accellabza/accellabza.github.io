/* ===========================================================
   ACCEL Lab — interactive data explorer.
   Reads:  data/sites.geojson     (one Point feature per site)
           data/measurements.csv  (site_id,date,variable,value,unit)
   To add data, edit those two files only.
   =========================================================== */

const HABITAT_COLORS = {
  "Mangrove": "#2f4f4a",
  "Estuary": "#3f87a6",
  "Seagrass": "#8a9a3b",
  "Salt marsh": "#a5793f",
};
const FALLBACK_COLOR = "#6f6250";
const colorFor = h => HABITAT_COLORS[h] || FALLBACK_COLOR;

function parseCSV(text) {
  const rows = [];
  const lines = text.trim().split(/\r?\n/);
  const header = splitCSVLine(lines.shift()).map(h => h.trim());
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = splitCSVLine(line);
    const o = {};
    header.forEach((h, i) => (o[h] = (cells[i] ?? "").trim()));
    rows.push(o);
  }
  return rows;
}
function splitCSVLine(line) {
  const out = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

(async function () {
  const [geo, csvText] = await Promise.all([
    fetch("data/sites.geojson", { cache: "no-cache" }).then(r => r.json()),
    fetch("data/measurements.csv", { cache: "no-cache" }).then(r => r.text()),
  ]);
  const measurements = parseCSV(csvText).map(r => ({ ...r, value: parseFloat(r.value) }));
  const sites = geo.features;

  if (geo.sample) document.getElementById("sample-notice").hidden = false;

  // Summary stats
  const vars = [...new Set(measurements.map(m => m.variable))];
  const years = measurements.map(m => +m.date.slice(0, 4)).filter(Boolean);
  document.getElementById("stat-sites").textContent = sites.length;
  document.getElementById("stat-obs").textContent = measurements.length.toLocaleString();
  document.getElementById("stat-vars").textContent = vars.length;
  document.getElementById("stat-years").textContent = years.length ? `${Math.min(...years)}–${Math.max(...years)}` : "—";

  // Filters
  const habitats = [...new Set(sites.map(f => f.properties.habitat))].sort();
  const regions = [...new Set(sites.map(f => f.properties.region))].sort();
  const habSel = document.getElementById("f-habitat");
  const regSel = document.getElementById("f-region");
  habSel.innerHTML = `<option value="">All habitats</option>` + habitats.map(h => `<option>${h}</option>`).join("");
  regSel.innerHTML = `<option value="">All regions</option>` + regions.map(r => `<option>${r}</option>`).join("");

  // Legend
  document.getElementById("legend").innerHTML = habitats
    .map(h => `<span style="margin-right:14px;white-space:nowrap"><span class="dot" style="background:${colorFor(h)}"></span>${h}</span>`)
    .join("");

  // Map
  const map = L.map("map", { scrollWheelZoom: false });
  const streets = L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    maxZoom: 18,
  }).addTo(map);
  const satellite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Imagery &copy; Esri", maxZoom: 18,
  });
  L.control.layers({ "Map": streets, "Satellite": satellite }, null, { position: "topright" }).addTo(map);

  const markers = {};
  const layer = L.featureGroup().addTo(map);
  for (const f of sites) {
    const [lng, lat] = f.geometry.coordinates;
    const p = f.properties;
    const m = L.circleMarker([lat, lng], {
      radius: 8, color: "#fff", weight: 2, fillColor: colorFor(p.habitat), fillOpacity: .95,
    }).bindPopup(`<b>${p.name}</b><br>${p.habitat}, ${p.region}`);
    m.on("click", () => select(p.id));
    markers[p.id] = m;
  }

  const list = document.getElementById("site-list");
  let selectedId = null;

  function applyFilters() {
    const h = habSel.value, r = regSel.value;
    layer.clearLayers();
    const visible = sites.filter(f => (!h || f.properties.habitat === h) && (!r || f.properties.region === r));
    visible.forEach(f => layer.addLayer(markers[f.properties.id]));
    list.innerHTML = visible.map(f => {
      const p = f.properties;
      const n = measurements.filter(m => m.site_id === p.id).length;
      return `<li data-id="${p.id}" class="${p.id === selectedId ? "selected" : ""}">
        <div class="nm"><span class="dot" style="background:${colorFor(p.habitat)}"></span>${p.name}</div>
        <div class="sub">${p.habitat}, ${p.region}. ${n} records</div></li>`;
    }).join("") || `<li class="sub">No sites match.</li>`;
    list.querySelectorAll("li[data-id]").forEach(li => li.addEventListener("click", () => select(li.dataset.id, true)));
    if (visible.length) map.fitBounds(layer.getBounds().pad(0.25), { maxZoom: 10 });
  }
  habSel.addEventListener("change", applyFilters);
  regSel.addEventListener("change", applyFilters);
  map.setView([0, 0], 2);
  applyFilters();

  // Detail panel + chart
  let chart = null, currentVar = null;

  function select(id, fly) {
    selectedId = id;
    const f = sites.find(s => s.properties.id === id);
    if (!f) return;
    const p = f.properties;
    list.querySelectorAll("li").forEach(li => li.classList.toggle("selected", li.dataset.id === id));
    if (fly) {
      const [lng, lat] = f.geometry.coordinates;
      map.flyTo([lat, lng], 11, { duration: .8 });
      markers[id].openPopup();
    }
    const panel = document.getElementById("detail");
    panel.classList.add("show");
    document.getElementById("d-name").textContent = p.name;
    document.getElementById("d-sub").textContent = `${p.habitat}, ${p.region}`;
    const skip = new Set(["id", "name", "habitat", "region"]);
    const [lng, lat] = f.geometry.coordinates;
    document.getElementById("d-props").innerHTML =
      `<div><b>Coordinates</b>${lat.toFixed(4)}, ${lng.toFixed(4)}</div>` +
      Object.entries(p).filter(([k]) => !skip.has(k))
        .map(([k, v]) => { const l = k.replace(/_m$/, " (m)").replace(/_/g, " "); return `<div><b>${l.charAt(0).toUpperCase() + l.slice(1)}</b>${v}</div>`; }).join("");

    const siteRows = measurements.filter(m => m.site_id === id);
    const siteVars = [...new Set(siteRows.map(m => m.variable))];
    if (!siteVars.includes(currentVar)) currentVar = siteVars[0];
    const tabs = document.getElementById("d-vars");
    tabs.innerHTML = siteVars.map(v => `<button class="${v === currentVar ? "on" : ""}" data-v="${v}">${v}</button>`).join("");
    tabs.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { currentVar = b.dataset.v; select(id); }));
    drawChart(siteRows.filter(m => m.variable === currentVar), currentVar, colorFor(p.habitat));

    document.getElementById("d-download").onclick = () => downloadCSV(siteRows, `${p.id}_measurements.csv`);
    if (fly) panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function drawChart(rows, variable, color) {
    rows = rows.slice().sort((a, b) => a.date.localeCompare(b.date));
    const unit = rows[0]?.unit || "";
    const ctx = document.getElementById("chart");
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = "#5f6b66";
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: rows.map(r => r.date),
        datasets: [{
          label: `${variable}${unit ? ` (${unit})` : ""}`,
          data: rows.map(r => r.value),
          borderColor: color, backgroundColor: color, fill: false,
          tension: 0, pointRadius: 2.5, pointHoverRadius: 6, borderWidth: 2,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.parsed.y} ${unit}` } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } },
          y: { title: { display: true, text: `${variable}${unit ? ` (${unit})` : ""}` }, grid: { color: "#e6eae8" }, border: { display: false } },
        },
      },
    });
  }

  function downloadCSV(rows, filename) {
    const header = "site_id,date,variable,value,unit";
    const body = rows.map(r => [r.site_id, r.date, r.variable, r.value, r.unit].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  if (sites.length) select(sites[0].properties.id, false);
})().catch(err => {
  console.error(err);
  document.getElementById("map").innerHTML = `<p style="padding:24px">Could not load the data files. ${err.message}</p>`;
});
