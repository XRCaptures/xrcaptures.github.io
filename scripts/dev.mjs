// Servidor local + reconstrucción automática. Uso: npm run dev  ->  http://localhost:5173
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { watch } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT) || 5173;
const TYPES = { ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".json": "application/json", ".css": "text/css", ".js": "text/javascript", ".ico": "image/x-icon" };

function build() {
  try { execFileSync(process.execPath, [join(ROOT, "scripts/build.mjs")], { stdio: "inherit" }); }
  catch { console.error("Build con errores (ver arriba)."); }
}
build();

let timer;
for (const p of ["src", "content/notes", "content/snapshots", "LINKS.json", "site.json"]) {
  watch(join(ROOT, p), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 150); });
}

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  else if (!extname(path)) path += "/index.html";
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT) || /[\\/](\.git|node_modules)[\\/]/.test(file)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }).end(data);
  } catch { res.writeHead(404).end("Not found"); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
