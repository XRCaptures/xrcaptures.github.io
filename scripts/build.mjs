// Build sin dependencias: plantillas de src/ + content/ + LINKS.json -> index.html, snapshots/, sitemap.xml
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderViz } from "./viz.mjs";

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

const blocked = existsSync(join(ROOT, "content/fuentes.json"))
  ? JSON.parse(read("content/fuentes.json")).blockedDomains || []
  : [];

function loadNotes() {
  const files = readdirSync(join(ROOT, "content/notes")).filter((f) => f.endsWith(".json"));
  const notes = files.map((file) => {
    const m = file.match(/^(\d{4}-\d{2}-\d{2})-[a-z0-9-]+\.json$/);
    if (!m) fail(file, "el nombre debe ser AAAA-MM-DD-slug.json");
    const n = JSON.parse(read(`content/notes/${file}`));
    if (n.date !== m[1]) fail(file, `"date" (${n.date}) no coincide con el nombre`);
    for (const k of ["title", "happened", "sells"]) needBi(file, n, k);
    if (n.means) needBi(file, n, "means");
    if (n.short) needBi(file, n, "short");
    if (n.teaser) needBi(file, n, "teaser");
    imgOk(file, n.image);
    if (n.rung === "signal") needBi(file, n, "signal");
    else if (!RUNGS[n.rung]) fail(file, `"rung" debe ser 1, 2, 3, 4 o "signal"`);
    if (!Array.isArray(n.sources) || !n.sources.length) fail(file, `"sources" necesita al menos una fuente`);
    for (const s of n.sources) {
      if (!/^https?:\/\//.test(s.url || "")) fail(file, `fuente sin URL http(s) válida`);
      const host = new URL(s.url).hostname.replace(/^www\./, "");
      if (blocked.some((d) => host === d || host.endsWith("." + d))) fail(file, `la fuente ${host} está bloqueada en content/fuentes.json (cobra por la versión completa). Buscá la fuente primaria o descartá la nota.`);
      needBi(file, s, "label");
    }
    return { file, ...n };
  });
  // Más nueva primero; a igual fecha, por nombre de archivo (descendente).
  return notes.sort((a, b) => b.date.localeCompare(a.date) || b.file.localeCompare(a.file));
}

const TONE = { 1: "ink", 2: "butter", 3: "mint", 4: "mint", signal: "peach" };
// Imagen externa (enlazada desde su sitio, no copiada) con crédito visible. Sin referrer para no mandar nuestra URL.
const imgOk = (file, im) => {
  if (!im) return;
  if (!/^https:\/\//.test(im.src || "")) fail(file, '"image.src" debe ser una URL https');
  needBi(file, im, "credit");
};
const photo = (im, cls = "") =>
  im
    ? `<img class="photo${cls}" src="${esc(im.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${im.pos ? ` style="object-position:${esc(im.pos)}"` : ""}>` +
      `<span class="credit">${bi(im.credit)}</span>`
    : "";
const rungChip = (r, sig) =>
  r === "signal"
    ? `<span lang="en">Signal · ${esc(sig.en)}</span><span lang="es">Señal · ${esc(sig.es)}</span>`
    : `<span lang="en">Rung ${r} · ${esc(RUNGS[r].en)}</span><span lang="es">Escalón ${r} · ${esc(RUNGS[r].es)}</span>` +
      `<span class="dots" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<i${i <= r ? ' class="on"' : ""}></i>`).join("")}</span>`;
const srcLinks = (sources, lang) =>
  sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label[lang])}</a>`).join("; ");
const srcLabel = (sources) => (sources.length > 1 ? { en: "Sources", es: "Fuentes" } : { en: "Source", es: "Fuente" });

function loadProfiles() {
  const dir = join(ROOT, "content/profiles");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((file) => {
      const p = JSON.parse(read(`content/profiles/${file}`));
      for (const k of ["line", "place", "build", "pays", "hard"]) needBi(file, p, k);
      for (const k of ["build", "pays", "hard"]) needBi(file, p.brief || {}, k);
      imgOk(file, p.image);
      if (!p.name || !/^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) fail(file, "necesita name y date AAAA-MM-DD");
      if (!RUNGS[p.rung]) fail(file, `"rung" debe ser 1, 2, 3 o 4`);
      if (!Array.isArray(p.sources) || !p.sources.length) fail(file, "necesita al menos una fuente");
      for (const s of p.sources) {
        if (!/^https?:\/\//.test(s.url || "")) fail(file, "fuente sin URL http(s) válida");
        needBi(file, s, "label");
        const host = new URL(s.url).hostname.replace(/^www\./, "");
        if (blocked.some((d) => host === d || host.endsWith("." + d))) fail(file, `la fuente ${host} está bloqueada en content/fuentes.json`);
      }
      if (p.video && (!/^[\w-]{11}$/.test(p.video.id || "") || !p.video.credit || !p.video.play)) fail(file, "video necesita id de YouTube (11 caracteres), credit y play");
      return { file, ...p };
    })
    .sort((x, y) => y.date.localeCompare(x.date) || y.file.localeCompare(x.file));
}

function renderProfile(p) {
  const lbl = srcLabel(p.sources);
  const qa = (dt, key) => `<li><h4>${bi(dt)}</h4>${biBlock("p", p.brief[key])}</li>`;
  const det = (dt, key) => `<div><dt>${bi(dt)}</dt>${biBlock("dd", p[key])}</div>`;
  const Q = { build: { en: "What they build", es: "Qué construyen" }, pays: { en: "Who pays", es: "Quién paga" }, hard: { en: "What is hard from here", es: "Qué es difícil desde aquí" } };
  const media = p.video
    ? `<div class="pf-media">
        <button type="button" class="yt" data-yt="${esc(p.video.id)}">
          ${photo(p.image)}
          <span class="play" aria-hidden="true"></span>
          <span class="ytl">${bi(p.video.play)}</span>
        </button>
        <p class="fine"><span lang="en">${esc(p.video.credit.en)}. The video loads from YouTube only when you press play.</span><span lang="es">${esc(p.video.credit.es)}. El video se carga desde YouTube solo al darle play.</span></p>
      </div>`
    : "";
  return `<article class="pf" data-reveal>
      ${media}
      <div class="pf-head">
        <span class="lab"><span lang="en">Profile</span><span lang="es">Perfil</span> · ${bi(p.place)}</span>
        <h3>${esc(p.name)}</h3>
        ${biBlock("p", p.line).replace(/<p /g, '<p class="pline" ')}
        <span class="chip tone-butter">${rungChip(p.rung)}</span>
      </div>
      <ul class="pf-qa">
        ${qa(Q.build, "build")}
        ${qa(Q.pays, "pays")}
        ${qa(Q.hard, "hard")}
      </ul>
      <div class="pf-more">
        <p class="src"><span lang="en">${lbl.en}: ${srcLinks(p.sources, "en")}</span><span lang="es">${lbl.es}: ${srcLinks(p.sources, "es")}</span></p>
        <details class="more">
          <summary><span lang="en">Read the full detail</span><span lang="es">Leer el detalle completo</span></summary>
          <dl>${det(Q.build, "build")}${det(Q.pays, "pays")}${det(Q.hard, "hard")}</dl>
        </details>
      </div>
    </article>`;
}

function renderNote(n) {
  const tone = TONE[n.rung] || "mint";
  const row = (dt, key) => `<div><dt>${bi(dt)}</dt>${biBlock("dd", n[key])}</div>`;
  const first = [n.sources[0]], rest = n.sources.slice(1);
  const short = n.short || n.title;
  const alsoEn = rest.length ? `<p class="src also"><span lang="en">More sources: ${srcLinks(rest, "en")}</span><span lang="es">Más fuentes: ${srcLinks(rest, "es")}</span></p>` : "";
  return `      <article class="note tone-${tone}" data-date="${n.date}">
        <div class="cover">
          <span class="chip">${rungChip(n.rung, n.signal)}</span>
          ${photo(n.image)}
        </div>
        <div class="body">
          <h3>${bi(short)}</h3>
          ${n.teaser ? biBlock("p", n.teaser).replace(/<p /g, '<p class="teaser" ') : ""}
          <p class="src"><span lang="en">Source: ${srcLinks(first, "en")}</span><span lang="es">Fuente: ${srcLinks(first, "es")}</span></p>
          <details class="more">
            <summary><span lang="en">Read the detail</span><span lang="es">Leer el detalle</span></summary>
            <h4 class="full">${bi(n.title)}</h4>
            <dl>
              ${row({ en: "What happened", es: "Qué pasó" }, "happened")}
              ${row({ en: "What sells", es: "Qué se vende" }, "sells")}
              ${n.means ? row({ en: "What it means", es: "Qué significa" }, "means") : ""}
            </dl>
            ${alsoEn}
          </details>
        </div>
      </article>`;
}

const site = JSON.parse(read("site.json"));
const links = JSON.parse(read("LINKS.json"));
const notes = loadNotes();
const profiles = loadProfiles();
const astronauts = readdirSync(join(ROOT, "assets/astronauts"))
  .filter((f) => f.endsWith(".webp"))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) // astronaut-2 antes que astronaut-10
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

function md(src) {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  const isBlock = (l) => /^((Source|Sources|Fuente|Fuentes):|:::|#{1,4}\s|\s*[-*•]\s|\s*\d+[.)]\s|\s*\||>|---+\s*$)/.test(l);
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^:::(viz|bars|fold|img)\b[ \t]*(.*)$/))) {
      const kind = m[1], args = m[2].trim(), body = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) { body.push(lines[i]); i++; }
      i++;
      if (kind === "fold") out.push(`<details class="fold"><summary>${inline(args)}</summary>${md(body.join("\n"))}</details>`);
      else if (kind === "img") {
        const [name, ...cls] = args.split(/\s+/);
        out.push(`<figure class="astro ${esc(cls.join(" "))}"><img src="assets/astronauts/${esc(name)}.webp" alt="" width="900" height="900" loading="lazy" decoding="async"></figure>`);
      } else {
        const toks = args.split(/\s+/).filter(Boolean);
        const type = kind === "bars" ? "bars" : toks.shift();
        const opts = Object.fromEntries(toks.map((t) => t.split("=")));
        out.push(renderViz(type, opts, body.map((x) => x.trim()).filter(Boolean), { esc, inline }));
      }
      continue;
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
    if (cls) para[0] = para[0].replace(/^(Source|Sources|Fuente|Fuentes):\s*/, '<b class="sl">$1</b>');
    out.push(`<p${cls}>${para.join("<br>")}</p>`);
  }
  return out.join("\n");
}

// ---- Presentación de una edición: secciones, índice, etiquetas de evidencia y cifras (no cambia el texto)
const TAGCLS = { Measured: "m", Medido: "m", Reported: "r", Reportado: "r", Projection: "p", "Proyección": "p", Estimate: "p", "Estimación": "p", Rumor: "p" };
const tagRe = /\((Measured|Medido|Reported|Reportado|Projection|Proyección|Estimate|Estimación|Rumor)((?:,|\s)[^)]*)?\)/g;
const numRe = /(?<![\w.])([+−-]?\d(?:[\d.,]*\d)?\s?%|(?:US)?[$€£]\s?\d(?:[\d.,]*\d)?(?:\s?(?:millones|million|mil millones|billion|M|B)\b)?)/g;

function prose(html, nums) {
  return html.split(/(<figure class="viz[^"]*">[\s\S]*?<\/figure>)/).map((chunk, i) => {
    if (i % 2) return chunk;
    return chunk.split(/(<[^>]+>)/).map((s, j) => {
      if (j % 2) return s;
      if (nums) s = s.replace(numRe, (_, n) => `<span class="n">${n}</span>`);
      return s.replace(tagRe, (_, k, rest) => {
        const note = rest ? rest.replace(/^[,\s]+/, "") : "";
        return `<span class="tag tag-${TAGCLS[k]}">${k}</span>${note ? `<span class="tagnote">${note}</span>` : ""}`;
      });
    }).join("");
  }).join("");
}

function enhance(html, base = "") {
  const parts = html.split(/(?=<h2 )/);
  const lede = parts[0].startsWith("<h2 ") ? "" : parts.shift();
  const toc = [];
  const secs = parts.map((raw) => {
    const m = raw.match(/^<h2 id="([^"]*)">([\s\S]*?)<\/h2>/);
    const id = m ? m[1] : "";
    toc.push({ id, text: m ? m[2] : "" });
    const kind = /30-seconds|30-segundos/.test(id) ? "tldr" : /what-happened|que-paso/.test(id) ? "news" : /take|lectura/.test(id) ? "take"
      : /who-buys|quien-compra/.test(id) ? "human" : /watch|mirar/.test(id) ? "watch" : /numbers|numeros/.test(id) ? "numbers" : /glossary|glosario/.test(id) ? "glossary" : /sources|fuentes/.test(id) ? "sources" : "other";
    let p = raw.replace(/<(h[23])( id="[^"]*")?>([\s\S]*?)<\/\1>/g, (_, t, a, inner) => {
      const mm = inner.match(/^(.*?)\s*(\([^()]*\))$/);
      return `<${t}${a || ""}>${mm ? `${mm[1]} <span class="hn">${mm[2]}</span>` : inner}</${t}>`;
    });
    p = p.replace(/<li><strong>([^<]+)<\/strong>:\s/g, '<li><strong class="lead">$1</strong> ');
    if (kind === "watch") p = p.replace(/<li>([^<:]{1,28}):\s/g, '<li><strong class="lead">$1</strong> ');
    p = p.replace(/<ul>([\s\S]*?)<\/ul>/g, (all, inner) => {
      const li = inner.split("<li>").length - 1, ld = (inner.match(/<li><strong class="lead">/g) || []).length;
      return ld && ld / li >= 0.6 ? `<ul class="defs">${inner}</ul>` : all;
    });
    p = p.replace(/<p>((?:Informational only|Informativo)[^<]*)<\/p>/, '<p class="disclaimer">$1</p>')
         .replace(/<p>(#[^<]*)<\/p>/, '<p class="hashtags">$1</p>');
    p = prose(p, ["tldr", "news", "take"].includes(kind));
    if (kind === "glossary" || kind === "sources") {
      // sección plegable: el h2 es el botón; el aviso legal queda siempre visible
      const hEnd = p.indexOf("</h2>") + 5;
      let rest = p.slice(hEnd), outside = "";
      rest = rest.replace(/<p class="disclaimer">[\s\S]*?<\/p>/, (m) => { outside = m; return ""; });
      return `<section class="sec sec-${kind}"><details class="fold-sec"><summary>${p.slice(0, hEnd)}</summary>${rest}</details>${outside}</section>`;
    }
    return `<section class="sec sec-${kind}">${p}</section>`;
  });
  return {
    html: (lede ? `<div class="lede">${lede}</div>` : "") + secs.join("\n"),
    toc: `<ul>${toc.map((t) => `<li><a href="${base}#${t.id}">${t.text.replace(/<[^>]+>/g, "")}</a></li>`).join("")}</ul>`,
  };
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

const hashId = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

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
      const eN = enhance(md(en), `snapshots/${id}/`), eS = enhance(md(es), `snapshots/${id}/`);
      // meta.astro (p. ej. "astronaut-4") fija el de una edición; si falta, se elige por el id entre todos menos los dos reservados (1 y 2).
      const pinned = meta.astro && astronauts.find((a) => a.endsWith(`/${meta.astro}.webp`));
      if (meta.astro && !pinned) fail(id, `meta.astro "${meta.astro}" no existe en assets/astronauts/`);
      const astro = pinned || astronauts[2 + (hashId(id) % (astronauts.length - 2))];
      return { id, ...meta, astro, bodyEn: eN.html, tocEn: eN.toc, bodyEs: eS.html, tocEs: eS.toc };
    });
  return eds.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

// ---------- Variables y plantillas
const snapshots = loadSnapshots();
const SITE_URL = site.url.replace(/\/$/, "");
const tpl = read("src/index.template.html").replace(/\r\n/g, "\n");

const latest = snapshots[0];
// Identidad de la sección Snapshot: ocho franjas. Las de arriba caen sobre el título; el "piso" se abre a todo el ancho de la pantalla.
function snapBars() {
  const bw = 30, pitch = 35;
  const top = `<svg class="snap-top" viewBox="0 0 275 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">${Array.from({ length: 8 }, (_, i) =>
    `<rect class="tb" style="fill:var(--k${i + 1});--i:${i}" x="${i * pitch}" y="0" width="${bw}" height="120"/>`).join("")}</svg>`;
  const floor = `<svg class="snap-floor-svg" viewBox="0 0 275 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">${Array.from({ length: 8 }, (_, i) =>
    `<rect class="fb" style="fill:var(--k${i + 1})" x="${i * pitch}" y="0" width="${bw}" height="120"/>`).join("")}</svg>`;
  return { top, floor };
}
const snapArt = snapBars();

const fmtDate = (d, lang) =>
  new Date(d + "T12:00:00Z").toLocaleDateString(lang === "es" ? "es-AR" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const latestCard = latest
  ? `<article class="edcard">
          <span class="band" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <h3>${bi(latest.period)}</h3>
          ${biBlock("p", latest.summary).replace(/<p /g, '<p class="edsum" ')}
          <p class="edmeta"><span lang="en">Latest edition · ${fmtDate(latest.date, "en")}</span><span lang="es">Última edición · ${fmtDate(latest.date, "es")}</span></p>
          <div class="edact">
            <a class="btn cream" href="snapshots/${latest.id}/"><span lang="en">Read the edition</span><span lang="es">Leer la edición</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
            <a class="more" href="snapshots/"><span lang="en">All editions</span><span lang="es">Todas las ediciones</span></a>
          </div>
        </article>`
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
  PROFILE: profiles[0] ? renderProfile(profiles[0]) : "",
  LATEST_SNAPSHOT: latestCard,
  SNAP_TOP: snapArt.top,
  SNAP_FLOOR: snapArt.floor,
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
  const subscribe = `<div class="cta"><a class="btn li" href="#" data-link="newsletter"><span lang="en">Subscribe on LinkedIn</span><span lang="es">Suscribirme en LinkedIn</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a></div>`;
  writePage("snapshots", {
    title: "XR Market Snapshot | " + site.name,
    desc: "XR Market Snapshot: a monthly read of the XR market, in English and Spanish.",
    main: `<section class="ed"><h1>XR Market Snapshot</h1>
<p class="ed-meta lab"><span lang="en">Monthly · English and Spanish</span><span lang="es">Mensual · Inglés y español</span></p>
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
<p class="ed-back"><a href="snapshots/"><span lang="en">All editions</span><span lang="es">Todas las ediciones</span></a><span class="ed-kind"><time datetime="${e.date}"><span lang="en">${esc(EDITION[e.edition].en)}</span><span lang="es">${esc(EDITION[e.edition].es)}</span></time></span></p>
<div class="ed-head"><h1>${h1(e.title)}</h1><img class="ed-astro" src="${e.astro}" alt="" width="900" height="900" decoding="async"></div>
<div class="ed-grid">
<nav class="toc" lang="en" aria-label="In this edition"><details open><summary>In this edition</summary>${e.tocEn}</details></nav>
<nav class="toc" lang="es" aria-label="En esta edición"><details open><summary>En esta edición</summary>${e.tocEs}</details></nav>
<div class="ed-body" lang="en">${e.bodyEn}</div>
<div class="ed-body" lang="es">${e.bodyEs}</div>
</div>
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
