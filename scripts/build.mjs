// Build sin dependencias: plantillas de src/ + content/ + LINKS.json -> index.html, snapshots/, sitemap.xml
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const RUNGS = {
  1: { en: "Announced", es: "Anunciado" },
  2: { en: "Demoed", es: "Demostrado" },
  3: { en: "On sale", es: "A la venta" },
  4: { en: "Paying customers", es: "Con clientes" },
};

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bi = (o) => `<span lang="en">${esc(o.en)}</span><span lang="es">${esc(o.es)}</span>`;
const biBlock = (tag, o) => `<${tag} lang="en">${esc(o.en)}</${tag}><${tag} lang="es">${esc(o.es)}</${tag}>`;

function fail(file, msg) {
  throw new Error(`${file}: ${msg}`);
}
function needBi(file, n, k) {
  const v = n[k];
  if (!v || typeof v.en !== "string" || typeof v.es !== "string" || !v.en.trim() || !v.es.trim())
    fail(file, `"${k}" necesita texto en en y es`);
}

function loadNotes() {
  const files = readdirSync(join(ROOT, "content/notes")).filter((f) => f.endsWith(".json"));
  const notes = files.map((file) => {
    const m = file.match(/^(\d{4}-\d{2}-\d{2})-[a-z0-9-]+\.json$/);
    if (!m) fail(file, "el nombre debe ser AAAA-MM-DD-slug.json");
    const n = JSON.parse(read(`content/notes/${file}`));
    if (n.date !== m[1]) fail(file, `"date" (${n.date}) no coincide con el nombre`);
    for (const k of ["title", "happened", "sells", "means"]) needBi(file, n, k);
    if (n.rung === "signal") needBi(file, n, "signal");
    else if (!RUNGS[n.rung]) fail(file, `"rung" debe ser 1, 2, 3, 4 o "signal"`);
    if (!Array.isArray(n.sources) || !n.sources.length) fail(file, `"sources" necesita al menos una fuente`);
    for (const s of n.sources) {
      if (!/^https?:\/\//.test(s.url || "")) fail(file, `fuente sin URL http(s) válida`);
      needBi(file, s, "label");
    }
    return { file, ...n };
  });
  // Más nueva primero; a igual fecha, por nombre de archivo (descendente).
  return notes.sort((a, b) => b.date.localeCompare(a.date) || b.file.localeCompare(a.file));
}

function renderNote(n) {
  const chip =
    n.rung === "signal"
      ? `<span lang="en">Signal · ${esc(n.signal.en)}</span><span lang="es">Señal · ${esc(n.signal.es)}</span>`
      : `<span lang="en">Rung ${n.rung} · ${esc(RUNGS[n.rung].en)}</span><span lang="es">Escalón ${n.rung} · ${esc(RUNGS[n.rung].es)}</span>` +
        `<span class="dots" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<i${i <= n.rung ? ' class="on"' : ""}></i>`).join("")}</span>`;
  const row = (dt, key) =>
    `<div><dt>${bi(dt)}</dt>${biBlock("dd", n[key])}</div>`;
  const sources = n.sources
    .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label.en)}</a>`)
    .join("; ");
  const sourcesEs = n.sources
    .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label.es)}</a>`)
    .join("; ");
  const label = n.sources.length > 1 ? { en: "Sources", es: "Fuentes" } : { en: "Source", es: "Fuente" };
  return `      <article class="note" data-date="${n.date}">
        <span class="chip">${chip}</span>
        <h3>${bi(n.title)}</h3>
        <dl>
          ${row({ en: "What happened", es: "Qué pasó" }, "happened")}
          ${row({ en: "What sells", es: "Qué se vende" }, "sells")}
          ${row({ en: "What it means", es: "Qué significa" }, "means")}
        </dl>
        <p class="src"><span lang="en">${label.en}: ${sources}</span><span lang="es">${label.es}: ${sourcesEs}</span></p>
      </article>`;
}

const site = JSON.parse(read("site.json"));
const links = JSON.parse(read("LINKS.json"));
const notes = loadNotes();
const astronauts = readdirSync(join(ROOT, "assets/astronauts"))
  .filter((f) => f.endsWith(".webp"))
  .sort()
  .map((f) => `assets/astronauts/${f}`);
if (!astronauts.length) throw new Error("No hay imágenes en assets/astronauts/");

// ---------- Snapshots (ediciones): content/snapshots/<AAAA-MM-slug>/{meta.json,en.md,es.md}
const inline = (s) =>
  esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');

const slug = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

// Bloque de gráfico de barras:
// :::bars max=80
// # Título
// > Nota de fuente
// Etiqueta | 68,7% | hl      (hl = barra destacada)
// :::
function bars(rows, max) {
  let title = "", note = "";
  const data = [];
  for (const r of rows) {
    if (r.startsWith("# ")) title = r.slice(2).trim();
    else if (r.startsWith(">")) note = r.replace(/^>\s?/, "").trim();
    else if (r.includes("|")) {
      const [label, val, flag] = r.split("|").map((x) => x.trim());
      const n = parseFloat(val.replace("%", "").replace(",", "."));
      if (!isFinite(n)) throw new Error(`Gráfico: valor no numérico "${val}"`);
      data.push({ label, val, n, hl: flag === "hl" });
    }
  }
  const top = max || 100;
  return `<figure class="bars">${title ? `<figcaption>${inline(title)}</figcaption>` : ""}<ul>${data
    .map((d) => `<li><span class="bl">${inline(d.label)}</span><span class="bt" aria-hidden="true"><i${d.hl ? ' class="hl"' : ""} style="width:${Math.min(100, (d.n / top) * 100).toFixed(1)}%"></i></span><span class="bv">${esc(d.val)}</span></li>`)
    .join("")}</ul>${note ? `<p class="bnote">${inline(note)}</p>` : ""}</figure>`;
}

function md(src) {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  const isBlock = (l) => /^((Source|Sources|Fuente|Fuentes):|:::|#{1,4}\s|\s*[-*•]\s|\s*\d+[.)]\s|\s*\||>|---+\s*$)/.test(l);
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^:::bars(?:\s+max=(\d+))?\s*$/))) {
      const rows = []; i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) { if (lines[i].trim()) rows.push(lines[i].trim()); i++; }
      i++; out.push(bars(rows, m[1] ? Number(m[1]) : 0)); continue;
    }
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {
      const t = m[1].length >= 3 ? "h3" : "h2";
      out.push(`<${t} id="${slug(m[2])}">${inline(m[2])}</${t}>`); i++; continue;
    }
    if (/^---+\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^\s*[-*•]\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)) {
      const ordered = /^\s*\d+[.)]\s+/.test(l);
      const re = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*•]\s+(.*)$/;
      const items = [];
      while (i < lines.length && re.test(lines[i])) { items.push(`<li>${inline(lines[i].match(re)[1])}</li>`); i++; }
      out.push(`<${ordered ? "ol" : "ul"}>${items.join("")}</${ordered ? "ol" : "ul"}>`); continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const body = rows.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r) || !/-/.test(r)).map(cells);
      const [hd, ...rs] = body;
      out.push(`<div class="tbl" role="region" tabindex="0"><table><thead><tr>${hd.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rs.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (l.startsWith(">")) {
      const q = [];
      while (i < lines.length && lines[i].startsWith(">")) { q.push(inline(lines[i].replace(/^>\s?/, ""))); i++; }
      out.push(`<blockquote><p>${q.join("<br>")}</p></blockquote>`); continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !(para.length && isBlock(lines[i]))) { para.push(inline(lines[i].trim())); i++; }
    const cls = /^(Source|Sources|Fuente|Fuentes):/.test(para[0].replace(/<[^>]+>/g, "")) ? ' class="srcline"' : "";
    out.push(`<p${cls}>${para.join("<br>")}</p>`);
  }
  return out.join("\n");
}

// "XR Market Snapshot | Diciembre 2026" -> título + subtítulo (sin el "|" suelto)
const h1 = (t) => {
  const part = (s) => {
    const [a, ...r] = s.split(/\s+\|\s+/);
    return r.length ? `${esc(a)}<span class="sub">${esc(r.join(" | "))}</span>` : esc(a);
  };
  return `<span lang="en">${part(t.en)}</span><span lang="es">${part(t.es)}</span>`;
};

const EDITION = {
  monthly: { en: "Monthly", es: "Mensual" },
  quarterly: { en: "Quarterly", es: "Trimestral" },
  annual: { en: "Annual", es: "Anual" },
  flash: { en: "Flash", es: "Flash" },
};

function loadSnapshots() {
  const dir = join(ROOT, "content/snapshots");
  if (!existsSync(dir)) return [];
  const eds = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const id = d.name;
      if (!/^\d{4}-\d{2}(-\d{2})?-[a-z0-9-]+$/.test(id)) fail(id, "la carpeta debe ser AAAA-MM-slug (ej. 2026-12-xr-market-snapshot)");
      const meta = JSON.parse(read(`content/snapshots/${id}/meta.json`));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date || "")) fail(id, '"date" debe ser AAAA-MM-DD');
      if (!EDITION[meta.edition]) fail(id, '"edition" debe ser monthly, quarterly, annual o flash');
      needBi(id, meta, "title"); needBi(id, meta, "period"); needBi(id, meta, "summary");
      const en = read(`content/snapshots/${id}/en.md`), es = read(`content/snapshots/${id}/es.md`);
      if (!en.trim() || !es.trim()) fail(id, "en.md y es.md no pueden estar vacíos");
      return { id, ...meta, bodyEn: md(en), bodyEs: md(es) };
    });
  return eds.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

// ---------- Variables y plantillas
const snapshots = loadSnapshots();
const SITE_URL = site.url.replace(/\/$/, "");
const tpl = read("src/index.template.html").replace(/\r\n/g, "\n");

const latest = snapshots[0];
const latestCard = latest
  ? `        <div class="edcard">
          <span class="lab"><span lang="en">Latest edition</span><span lang="es">Última edición</span></span>
          <a class="t" href="snapshots/${latest.id}/">${bi(latest.title)}</a>
          <a class="more" href="snapshots/"><span lang="en">All editions</span><span lang="es">Todas las ediciones</span></a>
        </div>`
  : "";

const vars = {
  SITE_URL,
  SITE_NAME: esc(site.name),
  DESC_EN: esc(site.description.en),
  DESC_ES: esc(site.description.es),
  LINKS_JSON: JSON.stringify(links).replace(/</g, "\\u003c"),
  ASTRONAUTS_JSON: JSON.stringify(astronauts),
  ASTRONAUT_FALLBACK: astronauts[0],
  NOTES: notes.map(renderNote).join("\n\n"),
  LATEST_SNAPSHOT: latestCard,
};
const fill = (s) =>
  s.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`Marcador desconocido {{${k}}} en la plantilla`);
    return vars[k];
  });

writeFileSync(join(ROOT, "index.html"), fill(tpl));

// Piezas compartidas con las subpáginas, tomadas de la plantilla de la home
const grab = (re) => {
  const m = tpl.match(re);
  if (!m) throw new Error(`No encuentro en la plantilla: ${re}`);
  return fill(m[0]);
};
const shared = {
  FONTS: grab(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">[\s\S]*?family=Josefin[^>]*>/),
  BASE_STYLE: grab(/<style>\n\/\* Layout idea[\s\S]*?<\/style>/),
  HEADER: grab(/<style>\n\.bar\{[\s\S]*?<\/header>/),
  FOOTER: grab(/<style>\nfooter\{[\s\S]*?<\/footer>/),
  SCRIPT: grab(/<script>\n\(function\(\)\{\n  \/\* Edit LINKS[\s\S]*?<\/script>/),
};
const pageTpl = read("src/page.template.html").replace(/\r\n/g, "\n");
function writePage(relDir, { title, desc, main }) {
  const depth = relDir.split("/").filter(Boolean).length;
  const page = { ...shared, BASE: "../".repeat(depth), PAGE_TITLE: esc(title), PAGE_DESC: esc(desc), PAGE_URL: `${SITE_URL}/${relDir}/`, MAIN: main, SITE_NAME: esc(site.name), SITE_URL };
  const out = pageTpl.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => {
    if (!(k in page)) throw new Error(`Marcador desconocido {{${k}}} en page.template.html`);
    return page[k];
  });
  mkdirSync(join(ROOT, relDir), { recursive: true });
  writeFileSync(join(ROOT, relDir, "index.html"), out);
}

// Páginas generadas: se regeneran de cero
rmSync(join(ROOT, "snapshots"), { recursive: true, force: true });
const pages = [""];
if (snapshots.length) {
  const kind = (e) => `<span lang="en">${esc(EDITION[e.edition].en)} · ${esc(e.period.en)}</span><span lang="es">${esc(EDITION[e.edition].es)} · ${esc(e.period.es)}</span>`;
  const subscribe = `<div class="cta"><a class="btn li" href="#" data-link="newsletter"><span lang="en">Subscribe on LinkedIn</span><span lang="es">Suscribirme en LinkedIn</span></a></div>`;
  writePage("snapshots", {
    title: "XR Market Snapshot | " + site.name,
    desc: "XR Market Snapshot: a monthly read of the XR market, in English and Spanish.",
    main: `<section class="ed"><p class="ed-meta lab"><span lang="en">Monthly · English and Spanish</span><span lang="es">Mensual · Inglés y español</span></p>
<h1>XR Market Snapshot</h1>
<ul class="list">
${snapshots.map((e) => `<li><a href="snapshots/${e.id}/"><span class="lab"><time datetime="${e.date}">${kind(e)}</time></span><span class="t">${bi(e.title)}</span><span class="s">${bi(e.summary)}</span></a></li>`).join("\n")}
</ul>
${subscribe}</section>`,
  });
  pages.push("snapshots/");
  for (const e of snapshots) {
    writePage(`snapshots/${e.id}`, {
      title: `${e.title.en} | ${site.name}`,
      desc: e.summary.en,
      main: `<article class="ed">
<p class="ed-back"><a href="snapshots/"><span lang="en">All editions</span><span lang="es">Todas las ediciones</span></a></p>
<p class="ed-meta lab"><time datetime="${e.date}"><span lang="en">${esc(EDITION[e.edition].en)}</span><span lang="es">${esc(EDITION[e.edition].es)}</span></time></p>
<h1>${h1(e.title)}</h1>
<div class="ed-body" lang="en">${e.bodyEn}</div>
<div class="ed-body" lang="es">${e.bodyEs}</div>
${subscribe}</article>`,
    });
    pages.push(`snapshots/${e.id}/`);
  }
}

writeFileSync(
  join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${SITE_URL}/${p}</loc></url>`).join("\n")}\n</urlset>\n`,
);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`Generado: index.html (${notes.length} notas), ${snapshots.length} ediciones de Snapshot, sitemap.xml.`);
