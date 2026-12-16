/* ACCEL Lab — shared header, footer and content rendering.
   Lab-wide settings live in data/lab.json; content lives in the other data/*.json files. */

const NAV = [
  { label: "Research", page: "research.html" },
  { label: "Team", page: "people.html" },
  { label: "Publications", page: "publications.html" },
  { label: "Agulhas Mangrove Database", page: "mangroves.html" },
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
  if (/^\d{4}-\d{2}$/.test(iso)) {
    const m = new Date(iso + "-01T00:00:00");
    return m.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  }
  const d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
}

/* Photo frames: <figure class="ph" data-src="assets/img/x.jpg"><figcaption>…</figcaption></figure>
   The image is added only if the file exists, so empty frames show a colour field and caption. */
function loadPhotos(root = document) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const addImage = fig => {
    if (!fig.dataset.src) return;
    const img = new Image();
    img.alt = fig.dataset.alt || "";
    img.onload = () => { fig.prepend(img); fig.classList.add("has-img"); };
    img.src = fig.dataset.src;
  };
  root.querySelectorAll(".ph[data-src]:not([data-ready]), .ph[data-video]:not([data-ready])").forEach(fig => {
    fig.dataset.ready = "1";
    if (!fig.dataset.video) return addImage(fig);
    // A short silent loop. It plays by itself unless the visitor has asked for reduced motion,
    // in which case it waits for them to press play. If the video file is missing, the photo is used.
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "metadata";
    v.setAttribute("playsinline", ""); v.setAttribute("aria-label", fig.dataset.alt || "");
    if (fig.dataset.src) v.poster = fig.dataset.src;
    if (still) v.controls = true; else v.autoplay = true;
    v.addEventListener("loadeddata", () => {
      fig.prepend(v); fig.classList.add("has-img");
      if (!still) v.play().catch(() => { v.controls = true; });
    }, { once: true });
    v.addEventListener("error", () => addImage(fig), { once: true });
    v.src = fig.dataset.video;
  });
}

function renderHeader(lab) {
  const here = location.pathname.split("/").pop() || "index.html";
  const links = NAV.map(n => `<a href="${n.page}"${n.page === here ? ' class="active" aria-current="page"' : ""}>${n.label}</a>`).join("");
  document.getElementById("site-header").innerHTML = `
    <header class="site-header">
      <div class="wrap">
        <a class="brand" href="index.html"><img src="assets/img/logos/accel.png" alt="" width="56" height="56"><span>${esc(lab.shortName)}</span></a>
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
    <section class="affiliations" aria-label="Affiliations">
      <div class="wrap">
        <a href="index.html"><img src="assets/img/logos/accel.png" alt="ACCEL Lab" class="logo-accel"></a>
        <a href="https://www.uct.ac.za" target="_blank" rel="noopener"><img src="assets/img/logos/uct.png" alt="University of Cape Town" class="logo-uct"></a>
        <a href="https://science.uct.ac.za/department-biological-sciences" target="_blank" rel="noopener"><img src="assets/img/logos/biological-sciences.png" alt="Department of Biological Sciences, University of Cape Town" class="logo-bio"></a>
      </div>
    </section>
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

/* ---------- Team ----------
   data/people.json: "group" sets the heading, "status" is "current" or "alumni".
   The person in the "Principal investigator" group is shown first, with a full bio. */
async function renderPeople() {
  const el = document.getElementById("people");
  if (!el) return;
  const people = await loadJSON("data/people.json");
  const paras = b => (Array.isArray(b) ? b : b ? [b] : []);
  // *text* in data/people.json becomes italics (for species names).
  const rich = s => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const joinNames = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const spiritLine = p => p.spirit ? `<p class="pd-spirit"><span>Spirit animal</span>${esc(p.spirit)}</p>` : "";
  const links = p => [
    p.email && `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`,
    p.scholar && `<a href="${esc(p.scholar)}" target="_blank" rel="noopener">Google Scholar</a>`,
    p.researchgate && `<a href="${esc(p.researchgate)}" target="_blank" rel="noopener">ResearchGate</a>`,
    p.orcid && `<a href="${esc(p.orcid)}" target="_blank" rel="noopener">ORCID</a>`,
    p.website && `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>`,
  ].filter(Boolean).join("");
  const face = (p, cls) => `<span class="${cls}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span class="initials">${p.name.includes(" ") && !/student|alumni name/i.test(p.name) ? initials(p.name) : ""}</span>`}</span>`;

  const pi = people.filter(p => p.group === "Principal investigator");
  const current = people.filter(p => p.status !== "alumni" && p.group !== "Principal investigator");
  const alumni = people.filter(p => p.status === "alumni");
  const groups = [...new Set(current.map(p => p.group))];
  const thumb = p => `
    <button type="button" class="member" data-i="${people.indexOf(p)}">
      ${face(p, "member-photo")}
      <span class="member-name">${esc(p.name)}</span>
      <span class="member-role">${esc(p.role || "")}</span>
      ${p.now ? `<span class="member-now">Now: ${esc(p.now)}</span>` : ""}
    </button>`;

  el.innerHTML =
    pi.map(p => `
      <section class="pi">
        ${face(p, "pi-photo")}
        <div>
          <h2>${esc(p.name)}</h2>
          <p class="pi-role">${esc(p.role || "")}</p>
          ${paras(p.bio).map(t => `<p>${esc(t)}</p>`).join("")}
          ${spiritLine(p)}
          <p class="pi-links">${links(p)}</p>
        </div>
      </section>`).join("") +
    groups.map(g => `
      <section class="team-group">
        <h2>${esc(g)}</h2>
        <div class="members">${current.filter(p => p.group === g).map(thumb).join("")}</div>
      </section>`).join("") +
    `<section class="team-group">
      <h2>Alumni</h2>
      ${alumni.length ? `<div class="members">${alumni.map(thumb).join("")}</div>` : `<p class="muted">Former lab members will be listed here.</p>`}
    </section>
    <dialog class="person-dialog" id="person-dialog" aria-labelledby="pd-name">
      <button type="button" class="pd-close" aria-label="Close">Close</button>
      <div class="pd-body" id="pd-body"></div>
    </dialog>`;

  const dlg = document.getElementById("person-dialog");
  el.querySelectorAll(".member").forEach(b => b.addEventListener("click", () => {
    const p = people[+b.dataset.i];
    const degrees = p.degrees || (p.project ? [{ degree: "", years: p.years || "", project: p.project }] : []);
    const cos = p.cosupervisors || (p.cosupervisor ? [p.cosupervisor] : []);
    document.getElementById("pd-body").innerHTML = `
      ${face(p, "pd-photo")}
      <div>
        <h2 id="pd-name">${esc(p.name)}</h2>
        <p class="pi-role">${esc(p.role || "")}</p>
        ${degrees.length ? `<div class="pd-degrees">${degrees.map(d => `
          <div class="pd-degree">
            <div class="pd-degree-head">${esc(d.degree)}${d.degree && d.years ? ", " : ""}${esc(d.years)}</div>
            ${d.project ? `<div class="pd-project">${rich(d.project)}</div>` : ""}
          </div>`).join("")}</div>` : ""}
        ${cos.length ? `<p class="muted">Co-supervised by ${joinNames(cos.map(esc))}</p>` : ""}
        ${paras(p.bio).map(t => `<p>${esc(t)}</p>`).join("")}
        ${spiritLine(p)}
        ${p.now ? `<p><strong>Now:</strong> ${esc(p.now)}</p>` : ""}
        <p class="pi-links">${links(p)}</p>
      </div>`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }));
  const close = () => (dlg.close ? dlg.close() : dlg.removeAttribute("open"));
  dlg.querySelector(".pd-close").addEventListener("click", close);
  dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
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
      const href = p.doi ? "https://doi.org/" + p.doi : p.url;
      out += `
        <div class="pub${p.thumb ? " with-thumb" : ""}">
          <div>
            <div class="title">${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</div>
            <div class="meta">${esc(p.authors)}. <em>${esc(p.journal)}</em>${p.volume ? ` ${esc(p.volume)}` : ""}${p.doi ? `. <a href="${esc(href)}" target="_blank" rel="noopener">doi:${esc(p.doi)}</a>` : ""}</div>
            ${(p.tags || []).length ? `<div class="topics">${p.tags.map(esc).join(", ")}</div>` : ""}
          </div>
          ${p.thumb ? `<img class="thumb" src="${esc(p.thumb)}" alt="">` : ""}
        </div>`;
    }
    el.innerHTML = out;
  }
  search.addEventListener("input", draw);
  tagSel.addEventListener("change", draw);
  draw();
}

/* Research page: a few papers under each research area, matched by topic */
async function renderThemePubs() {
  const boxes = document.querySelectorAll(".theme-pubs[data-tags]");
  if (!boxes.length) return;
  const pubs = (await loadJSON("data/publications.json")).sort((a, b) => b.year - a.year);
  boxes.forEach(box => {
    const want = box.dataset.tags.split(",");
    const list = pubs.filter(p => (p.tags || []).some(t => want.includes(t))).slice(0, 3);
    if (!list.length) { box.remove(); return; }
    box.innerHTML = `<h3>Selected papers</h3>` + list.map(p => {
      const href = p.doi ? "https://doi.org/" + p.doi : p.url;
      const t = href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title);
      return `<p>${t} <span>${esc(p.journal)}, ${esc(p.year)}</span></p>`;
    }).join("") + `<p><a href="publications.html">All publications</a></p>`;
  });
}

/* Recent publications on the homepage */
async function renderRecentPubs() {
  const el = document.getElementById("recent-pubs");
  if (!el) return;
  const pubs = (await loadJSON("data/publications.json")).sort((a, b) => b.year - a.year).slice(0, +(el.dataset.limit || 5));
  el.innerHTML = pubs.map(p => `
    <div class="pub">
      <div class="title">${(p.doi || p.url) ? `<a href="${p.doi ? "https://doi.org/" + esc(p.doi) : esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</div>
      <div class="meta">${esc(p.authors)} (${esc(p.year)}). <em>${esc(p.journal)}</em>${p.volume ? ` ${esc(p.volume)}` : ""}</div>
    </div>`).join("");
}

/* ---------- News ---------- */
async function renderNews() {
  const el = document.getElementById("news");
  if (!el) return;
  const limit = +(el.dataset.limit || 999);
  const news = (await loadJSON("data/news.json")).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  el.innerHTML = news.map(n => {
    const ext = n.link && /^https?:/.test(n.link) ? ' target="_blank" rel="noopener"' : "";
    const thumb = n.thumb ? (n.link ? `<a class="thumb" href="${esc(n.link)}"${ext} tabindex="-1" aria-hidden="true"><img src="${esc(n.thumb)}" alt=""></a>` : `<span class="thumb"><img src="${esc(n.thumb)}" alt=""></span>`) : "";
    return `
    <article class="news-item${n.thumb ? " with-thumb" : ""}">
      <div><time datetime="${esc(n.date)}">${fmtDate(n.date)}</time><div class="kind">${esc(n.type)}</div></div>
      <div>
        <h3>${n.link ? `<a href="${esc(n.link)}"${ext}>${esc(n.title)}</a>` : esc(n.title)}</h3>
        <p>${esc(n.text)}</p>
      </div>
      ${thumb}
    </article>`;
  }).join("");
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
  renderThemePubs().catch(console.error);
  renderProjects().catch(console.error);
})();
