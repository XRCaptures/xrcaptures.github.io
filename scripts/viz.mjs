// Gráficos de las ediciones. Se generan en el build (HTML + CSS), sin librerías en el navegador.
// El navegador solo agrega el tooltip y la animación de entrada (ver src/page.template.html).
//
// Bloques en el markdown:   :::viz <tipo> [clave=valor ...]  ...filas...  :::
// Filas:  "# Título"   "> Nota de fuente"   "@ clave=valor | clave=valor"   y filas de datos separadas por " | "
// Tipos:  bars    etiqueta | valor | [hl] [proj] | [texto del tooltip]
//         delta   etiqueta | +35,3%                      (positivos y negativos desde un cero común)
//         paired  etiqueta | valor anterior | valor actual     (@ prev=… | cur=…)
//         range   etiqueta | mínimo | máximo | texto a mostrar
//         line    etiqueta del eje | valor
//         stocks  TICKER | Nombre | var=… | close=… | ma50=… | ma200=… | rsi=… | desc=… | ev=… | note=…
//         chips   Grupo | Región 50% | !Región destacada 3,8%

const MINUS = /^[−–-]/;

// "68,7%" / "68.7%" / "US$4.430 millones" / "−18%" -> número
export function num(s) {
  let t = String(s).trim();
  const neg = MINUS.test(t);
  t = t.replace(/[^\d.,]/g, "");
  const lc = t.lastIndexOf(","), ld = t.lastIndexOf(".");
  if (lc >= 0 && ld >= 0) {
    t = lc > ld ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else if (lc >= 0 || ld >= 0) {
    const sep = lc >= 0 ? "," : ".";
    const parts = t.split(sep);
    const thousands = parts.length > 2 || (parts.length === 2 && /^\d{3}$/.test(parts[1]) && parts[0].length <= 3 && parts[0] !== "0");
    t = thousands ? parts.join("") : parts.join(".");
  }
  const n = parseFloat(t);
  if (!isFinite(n)) throw new Error(`Gráfico: valor no numérico "${s}"`);
  return neg ? -n : n;
}

const kv = (fields) => Object.fromEntries(fields.map((f) => { const i = f.indexOf("="); return i < 0 ? [f, ""] : [f.slice(0, i).trim(), f.slice(i + 1).trim()]; }));
const pct = (v, top) => `${Math.max(0, Math.min(100, (v / top) * 100)).toFixed(2)}%`;

function parse(rows) {
  const r = { title: "", note: "", meta: {}, data: [], misc: [] };
  for (const line of rows) {
    if (line.startsWith("# ")) r.title = line.slice(2).trim();
    else if (line.startsWith(">")) r.note = line.replace(/^>\s?/, "").trim();
    else if (line.startsWith("@")) Object.assign(r.meta, kv(line.slice(1).split("|").map((x) => x.trim())));
    else if (line.startsWith("~")) r.misc.push(line.slice(1).split("|").map((x) => x.trim()));
    else r.data.push(line.split("|").map((x) => x.trim()));
  }
  return r;
}

export function renderViz(type, opts, rows, h) {
  const { esc, inline } = h;
  const p = parse(rows);
  const tip = (s) => ` data-tip="${esc(s)}" tabindex="0"`;
  const fig = (cls, body, extra = "") =>
    `<figure class="viz viz-${type}${cls ? " " + cls : ""}">${p.title ? `<figcaption>${inline(p.title)}</figcaption>` : ""}${body}${extra}${p.note ? `<p class="bnote">${inline(p.note)}</p>` : ""}</figure>`;

  if (type === "bars") {
    const top = Number(opts.max) || Math.max(...p.data.map((r) => num(r[1])));
    return fig("", `<ul class="rows">${p.data.map((r, i) => {
      const flags = r[2] || "";
      const cls = [/\bhl\b/.test(flags) ? "hl" : "", /\bproj\b/.test(flags) ? "proj" : ""].filter(Boolean).join(" ");
      return `<li style="--i:${i}"${tip(r[3] || `${r[0]}: ${r[1]}`)}><span class="bl">${inline(r[0])}</span><span class="bt" aria-hidden="true"><i${cls ? ` class="${cls}"` : ""} style="--w:${pct(num(r[1]), top)}"></i></span><span class="bv">${esc(r[1])}</span></li>`;
    }).join("")}</ul>`);
  }

  if (type === "delta") {
    const vals = p.data.map((r) => num(r[1]));
    const posMax = Math.max(0, ...vals), negMax = Math.max(0, ...vals.map((v) => -v));
    const span = posMax + negMax || 1, z = (negMax / span) * 100;
    return fig("", `<ul class="rows">${p.data.map((r, i) => {
      const v = vals[i], w = (Math.abs(v) / span) * 100, left = v < 0 ? z - w : z;
      return `<li style="--i:${i}"${tip(r[2] || `${r[0]}: ${r[1]}`)}><span class="bl">${inline(r[0])}</span><span class="bt" aria-hidden="true"><b class="zero" style="left:${z.toFixed(2)}%"></b><i class="${v < 0 ? "neg" : "pos"}" style="--l:${left.toFixed(2)}%;--w:${w.toFixed(2)}%;transform-origin:${v < 0 ? "right" : "left"} center"></i></span><span class="bv">${esc(r[1])}</span></li>`;
    }).join("")}</ul>`);
  }

  if (type === "paired") {
    const prevL = p.meta.prev || "", curL = p.meta.cur || "";
    return fig("", `<ul class="rows">${p.data.map((r, i) => {
      const a = num(r[1]), b = num(r[2]), top = Math.max(a, b) || 1;
      return `<li style="--i:${i}"${tip(`${r[0]} — ${prevL}: ${r[1]} · ${curL}: ${r[2]}`)}><span class="bl">${inline(r[0])}</span>` +
        `<span class="pr"><span class="pl">${esc(prevL)}</span><span class="bt" aria-hidden="true"><i class="prev" style="--w:${pct(a, top)}"></i></span><span class="bv">${esc(r[1])}</span></span>` +
        `<span class="pr"><span class="pl">${esc(curL)}</span><span class="bt" aria-hidden="true"><i class="cur" style="--w:${pct(b, top)}"></i></span><span class="bv">${esc(r[2])}</span></span></li>`;
    }).join("")}</ul>`);
  }

  if (type === "range") {
    const top = Number(opts.max) || Math.max(...p.data.map((r) => num(r[2])));
    return fig("", `<ul class="rows">${p.data.map((r, i) => {
      const lo = num(r[1]), hi = num(r[2]);
      return `<li style="--i:${i}"${tip(`${r[0]}: ${r[3]}`)}><span class="bl">${inline(r[0])}</span><span class="bt" aria-hidden="true"><i class="cur" style="--w:${pct(lo, top)}"></i>${hi > lo ? `<i class="cur proj" style="--l:${pct(lo, top)};--w:${pct(hi - lo, top)}"></i>` : ""}</span><span class="bv">${esc(r[3])}</span></li>`;
    }).join("")}</ul>`);
  }

  if (type === "line") {
    const vals = p.data.map((r) => num(r[1]));
    const top = Number(opts.max) || Math.ceil((Math.max(...vals) * 1.15) / 10) * 10;
    const n = p.data.length;
    const X = (i) => (n === 1 ? 50 : 10 + (80 * i) / (n - 1));
    const Y = (v) => 10 + 80 * (1 - v / top);
    const pts = p.data.map((r, i) => `${X(i).toFixed(2)},${Y(vals[i]).toFixed(2)}`).join(" ");
    return fig("", `<div class="lp"><span class="base"></span><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>${p.data.map((r, i) =>
      `<span class="pt${i === n - 1 ? " last" : ""}" style="left:${X(i).toFixed(2)}%;top:${Y(vals[i]).toFixed(2)}%"${tip(`${r[0]}: ${r[1]}`)}><i></i><b>${esc(r[1])}</b></span>`).join("")}</div>` +
      `<div class="xl">${p.data.map((r, i) => `<span style="left:${X(i).toFixed(2)}%">${esc(r[0])}</span>`).join("")}</div>`);
  }

  if (type === "chips") {
    return `<div class="viz-chips">${p.data.map((r) => `<div class="cg"><p>${inline(r[0])}</p><ul>${r.slice(1).map((c) => {
      const hi = c.startsWith("!"), t = c.replace(/^!/, ""), m = t.match(/^(.*?)\s+([\d.,]+%)$/);
      const label = m ? m[1] : t, val = m ? m[2] : "";
      return `<li${hi ? ' class="hi"' : ""}${tip(`${label}: ${val}`)}><span>${esc(label)}</span><b>${esc(val)}</b><s style="--w:${pct(num(val || "0"), 100)}"></s></li>`;
    }).join("")}</ul></div>`).join("")}</div>`;
  }

  if (type === "stocks") {
    const L = p.meta;
    const money = (v) => `${L.cur || ""}${v}`;
    const cards = p.data.map((r, idx) => {
      const [tk, name, ...rest] = r;
      const o = kv(rest);
      const change = (o.var || "").split(/\s+/)[0];
      const close = o.close ? num(o.close) : null;
      const has = o.ma50 && o.ma200 && close != null;
      let strip = "";
      if (has) {
        const m50 = num(o.ma50), m200 = num(o.ma200);
        const all = [close, m50, m200], lo = Math.min(...all), hi = Math.max(...all);
        const pad = (hi - lo || hi * 0.02) * 0.3, a = lo - pad, b = hi + pad;
        const X = (v) => ((v - a) / (b - a)) * 100;
        const al = (x) => (x < 24 ? "a-l" : x > 76 ? "a-r" : "a-c");
        const below = [
          { x: X(m200), k: "ma200", label: L.ma200, v: o.ma200 },
          { x: X(m50), k: "ma50", label: L.ma50, v: o.ma50 },
        ].sort((u, w) => u.x - w.x);
        const two = true; // dos rótulos debajo: siempre en filas distintas, para que nunca se pisen
        const mk = (x, cls, pos, label, v) => `<span class="mk ${cls} ${al(x)}" style="left:${x.toFixed(2)}%"${tip(`${tk} · ${label}: ${money(v)}`)}><i></i><em class="${pos}">${esc(label)}<br>${esc(money(v))}</em></span>`;
        strip = `<div class="strip${two ? " two" : ""}"><span class="axis"></span>` +
          mk(X(close), "close", "up", L.close, o.close) +
          below.map((m, j) => mk(m.x, `ma ${m.k}`, `dn${two && j === 1 ? " r2" : ""}`, m.label, m.v)).join("") + `</div>`;
      } else if (o.note) {
        strip = `<p class="stk-note">${esc(o.note)}</p>`;
      }
      let rsi = "";
      if (o.rsi) {
        const r0 = num(o.rsi);
        rsi = `<div class="rsi"${tip(`${tk} · ${L.rsi}: ${o.rsi}`)}><span class="rl">${esc(L.rsi)}</span><span class="rt"><s style="left:30%"></s><s style="left:70%"></s><b style="left:${r0}%"></b><u style="left:30%">30</u><u style="left:70%">70</u></span><span class="rv">${esc(o.rsi)}</span></div>`;
      }
      return `<article class="stk" style="--i:${idx}"><header><b class="tk">${esc(tk)}</b><span class="nm">${esc(name)}</span></header>` +
        (close != null ? `<p class="px"><span>${esc(L.close)}</span> <b>${esc(money(o.close))}</b></p>` : "") +
        strip + rsi + (o.desc ? `<p class="sd">${inline(o.desc)}</p>` : "") + (o.ev ? `<p class="sd ev">${inline(o.ev)}</p>` : "") + `</article>`;
    }).join("");
    const chg = p.data.map((r) => { const o = kv(r.slice(2)); return { tk: r[0], c: (o.var || "").split(/\s+/)[0], full: o.var || "" }; });
    const vals = chg.map((c) => num(c.c));
    const posMax = Math.max(0, ...vals), negMax = Math.max(0, ...vals.map((v) => -v)), span = posMax + negMax || 1, z = (negMax / span) * 100;
    const delta = `<p class="sub">${esc(L.month || "")}</p><ul class="rows">${chg.map((c, i) => {
      const v = vals[i], w = (Math.abs(v) / span) * 100, left = v < 0 ? z - w : z;
      return `<li style="--i:${i}"${tip(`${c.tk}: ${c.full}`)}><span class="bl">${esc(c.tk)}</span><span class="bt" aria-hidden="true"><b class="zero" style="left:${z.toFixed(2)}%"></b><i class="${v < 0 ? "neg" : "pos"}" style="--l:${left.toFixed(2)}%;--w:${w.toFixed(2)}%;transform-origin:${v < 0 ? "right" : "left"} center"></i></span><span class="bv">${esc(c.c)}</span></li>`;
    }).join("")}</ul>`;
    const miss = p.misc.map((m) => `<p class="stk-miss"><b>${esc(m[0])}</b> ${inline(m[1] || "")}</p>`).join("");
    return fig("", delta + `<div class="stk-grid">${cards}</div>` + miss);
  }

  throw new Error(`Tipo de gráfico desconocido: ${type}`);
}
