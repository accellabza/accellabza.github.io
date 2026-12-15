/* ACCEL Lab — shared header, footer and content rendering.
   Lab-wide settings live in data/lab.json; content lives in the other data/*.json files. */

const NAV = [
  { label: "Research", page: "research.html" },
  { label: "Team", page: "people.html" },
  { label: "Publications", page: "publications.html" },
  { label: "Data", page: "data.html" },
  { label: "Join us", page: "join.html" },
];

const SOCIAL_LABELS = { bluesky: "Bluesky", x: "X", github: "GitHub", linkedin: "LinkedIn", scholar: "Google Scholar", orcid: "ORCID", researchgate: "ResearchGate" };

async function loadJSON(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.json();
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
}

/* Photo frames: <figure class="ph" data-src="assets/img/x.jpg"><figcaption>…</figcaption></figure>
   The image is added only if the file exists, so empty frames show a colour field and caption. */
function loadPhotos(root = document) {
  root.querySelectorAll(".ph[data-src]:not([data-ready])").forEach(fig => {
    fig.dataset.ready = "1";
    const img = new Image();
    img.alt = fig.dataset.alt || "";
    img.onload = () => { fig.prepend(img); fig.classList.add("has-img"); };
    img.src = fig.dataset.src;
  });
}

function renderHeader(lab) {
  const here = location.pathname.split("/").pop() || "index.html";
  const links = NAV.map(n => `<a href="${n.page}"${n.page === here ? ' class="active" aria-current="page"' : ""}>${n.label}</a>`).join("");
  document.getElementById("site-header").innerHTML = `
    <header class="site-header">
      <div class="wrap">
        <a class="brand" href="index.html">${esc(lab.shortName)}</a>
        <button class="nav-toggle" aria-expanded="false">Menu</button>
        <nav class="nav" aria-label="Main">${links}</nav>
      </div>
    </header>`;
  const t = document.querySelector(".nav-toggle");
  t.addEventListener("click", () => {
    const open = document.querySelector(".nav").classList.toggle("open");
    t.setAttribute("aria-expanded", open);
  });
}

function renderFooter(lab) {
  const socials = Object.entries(lab.socials || {}).filter(([, u]) => u)
    .map(([k, u]) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">${SOCIAL_LABELS[k] || k}</a></p>`).join("");
  document.getElementById("site-footer").innerHTML = `
    <footer class="site-footer">
      <div class="wrap">
        <div class="cols">
          <div>
            <p class="name">${esc(lab.fullName)}</p>
            <p>${esc(lab.institution)}</p>
            <p>${esc(lab.address)}</p>
          </div>
          <div>
            <p><a href="mailto:${esc(lab.email)}">${esc(lab.email)}</a></p>
            ${socials}
          </div>
          <div>${NAV.map(n => `<p><a href="${n.page}">${n.label}</a></p>`).join("")}</div>
        </div>
        <p class="fine">Data on this site are shared under ${esc(lab.dataLicense)} unless noted otherwise.${lab.photoCredits ? " " + esc(lab.photoCredits) : ""}</p>
      </div>
    </footer>`;
}

/* ---------- Team ---------- */
async function renderPeople() {
  const el = document.getElementById("people");
  if (!el) return;
  let people = await loadJSON("data/people.json");
  const home = !!el.dataset.home;
  if (home) people = people.filter(p => p.group !== "Alumni");
  const groups = home ? [null] : [...new Set(people.map(p => p.group))];
  el.innerHTML = groups.map(g => `
    ${g ? `<h2 class="group-title">${esc(g)}</h2>` : ""}
    <div class="people-grid${home ? " compact" : ""}">
      ${people.filter(p => !g || p.group === g).map(p => `
        <div class="person">
          <figure class="ph"${p.photo ? ` data-src="${esc(p.photo)}" data-alt="${esc(p.name)}"` : ""}>
            <span class="initials" aria-hidden="true">${initials(p.name)}</span>
          </figure>
          <h3>${esc(p.name)}</h3>
          <div class="role">${esc(p.role)}</div>
          ${p.bio && !home ? `<p>${esc(p.bio)}</p>` : ""}
          <div class="links">
            ${p.email ? `<a href="mailto:${esc(p.email)}">Email</a>` : ""}
            ${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>` : ""}
            ${p.scholar ? `<a href="${esc(p.scholar)}" target="_blank" rel="noopener">Google Scholar</a>` : ""}
          </div>
        </div>`).join("")}
    </div>`).join("");
  loadPhotos(el);
}

/* ---------- Publications ---------- */
async function renderPublications() {
  const el = document.getElementById("pubs");
  if (!el) return;
  const pubs = (await loadJSON("data/publications.json")).sort((a, b) => b.year - a.year);
  const search = document.getElementById("pub-search");
  const tagSel = document.getElementById("pub-tag");
  const tags = [...new Set(pubs.flatMap(p => p.tags || []))].sort();
  tagSel.innerHTML = `<option value="">All topics</option>` + tags.map(t => `<option>${esc(t)}</option>`).join("");

  function draw() {
    const q = search.value.toLowerCase();
    const tag = tagSel.value;
    const list = pubs.filter(p =>
      (!tag || (p.tags || []).includes(tag)) &&
      (!q || `${p.title} ${p.authors} ${p.journal}`.toLowerCase().includes(q)));
    if (!list.length) { el.innerHTML = `<p>No publications match that search. Try a different word or choose all topics.</p>`; return; }
    let out = "", lastYear = null;
    for (const p of list) {
      if (p.year !== lastYear) { out += `<h2 class="pub-year">${p.year}</h2>`; lastYear = p.year; }
      out += `
        <div class="pub">
          <div class="title">${p.doi ? `<a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</div>
          <div class="meta">${esc(p.authors)}. <em>${esc(p.journal)}</em>${p.volume ? ` ${esc(p.volume)}` : ""}</div>
          ${(p.tags || []).length ? `<div class="topics">${p.tags.map(esc).join(", ")}</div>` : ""}
        </div>`;
    }
    el.innerHTML = out;
  }
  search.addEventListener("input", draw);
  tagSel.addEventListener("change", draw);
  draw();
}

/* Recent publications on the homepage */
async function renderRecentPubs() {
  const el = document.getElementById("recent-pubs");
  if (!el) return;
  const pubs = (await loadJSON("data/publications.json")).sort((a, b) => b.year - a.year).slice(0, +(el.dataset.limit || 5));
  el.innerHTML = pubs.map(p => `
    <div class="pub">
      <div class="title">${p.doi ? `<a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</div>
      <div class="meta">${esc(p.authors)} (${esc(p.year)}). <em>${esc(p.journal)}</em>${p.volume ? ` ${esc(p.volume)}` : ""}</div>
    </div>`).join("");
}

/* ---------- News ---------- */
async function renderNews() {
  const el = document.getElementById("news");
  if (!el) return;
  const limit = +(el.dataset.limit || 999);
  const news = (await loadJSON("data/news.json")).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  el.innerHTML = news.map(n => `
    <article class="news-item">
      <div><time datetime="${esc(n.date)}">${fmtDate(n.date)}</time><div class="kind">${esc(n.type)}</div></div>
      <div>
        <h3>${n.link ? `<a href="${esc(n.link)}">${esc(n.title)}</a>` : esc(n.title)}</h3>
        <p>${esc(n.text)}</p>
      </div>
    </article>`).join("");
}

/* ---------- Projects ---------- */
async function renderProjects() {
  const el = document.getElementById("projects");
  if (!el) return;
  const projects = await loadJSON("data/projects.json");
  if (!projects.length) { el.innerHTML = `<p>No projects are advertised right now. If you'd like to work with us, email a short note about your interests.</p>`; return; }
  const d = v => /^\d{4}-/.test(v) ? fmtDate(v) : esc(v);
  el.innerHTML = projects.map(p => `
    <article class="project">
      <div>
        <div class="level">${esc(p.level)}${p.funded ? `, ${esc(p.funded.charAt(0).toLowerCase() + p.funded.slice(1))}` : ""}</div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description)}</p>
        <a class="button" href="mailto:${esc(p.contact)}?subject=${encodeURIComponent("Enquiry: " + p.title)}">Email about this project</a>
      </div>
      <dl>
        <dt>You'll need</dt><dd>${esc(p.requirements)}</dd>
        <dt>Applications open</dt><dd>${d(p.opens)}</dd>
        <dt>Deadline</dt><dd>${d(p.deadline)}</dd>
      </dl>
    </article>`).join("");
}

/* ---------- Boot ---------- */
(async function () {
  try {
    const lab = await loadJSON("data/lab.json");
    renderHeader(lab);
    renderFooter(lab);
    document.querySelectorAll("[data-lab]").forEach(n => { n.textContent = lab[n.dataset.lab] ?? ""; });
    const ack = document.getElementById("ack");
    if (ack && !lab.acknowledgement) ack.remove();
  } catch (e) { console.error(e); }
  loadPhotos();
  renderPeople().catch(console.error);
  renderPublications().catch(console.error);
  renderNews().catch(console.error);
  renderRecentPubs().catch(console.error);
  renderProjects().catch(console.error);
})();
