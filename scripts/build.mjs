// Build sin dependencias: src/index.template.html + content/notes/*.json + LINKS.json -> index.html
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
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
    .map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.label.en)}</a>`)
    .join("; ");
  const sourcesEs = n.sources
    .map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.label.es)}</a>`)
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

const vars = {
  SITE_URL: site.url.replace(/\/$/, ""),
  SITE_NAME: esc(site.name),
  DESC_EN: esc(site.description.en),
  DESC_ES: esc(site.description.es),
  LINKS_JSON: JSON.stringify(links).replace(/</g, "\\u003c"),
  ASTRONAUTS_JSON: JSON.stringify(astronauts),
  ASTRONAUT_FALLBACK: astronauts[0],
  NOTES: notes.map(renderNote).join("\n\n"),
};

let html = read("src/index.template.html");
html = html.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => {
  if (!(k in vars)) throw new Error(`Marcador desconocido {{${k}}} en la plantilla`);
  return vars[k];
});
writeFileSync(join(ROOT, "index.html"), html);
console.log(`index.html generado: ${notes.length} notas.`);
