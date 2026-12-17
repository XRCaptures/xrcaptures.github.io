# Ediciones del XR Market Snapshot

Una carpeta por edición: `content/snapshots/AAAA-MM-slug/` (ej. `2026-12-xr-market-snapshot`), con 3 archivos:

- `meta.json`
  ```json
  {
    "date": "2026-12-01",
    "edition": "monthly",
    "title":   { "en": "XR Market Snapshot | December 2026", "es": "XR Market Snapshot | Diciembre 2026" },
    "period":  { "en": "December 2026", "es": "Diciembre 2026" },
    "summary": { "en": "Una o dos frases (se ve en la lista y al compartir)", "es": "..." }
  }
  ```
  `edition`: `monthly`, `quarterly`, `annual` o `flash`.
- `en.md` y `es.md`: el texto completo en cada idioma. Los dos son obligatorios.

Markdown simple: `## Título`, `### Subtítulo`, listas con `-` o `1.`, tablas con `|`, `**negrita**`, `*cursiva*`,
`[texto](https://enlace)`, `> cita`, `---`. El HTML se escapa. Las tablas se pueden desplazar en celular.

El build genera `/snapshots/` (lista) y `/snapshots/<carpeta>/` (cada edición), arma el sitemap
y muestra la última edición en la sección Snapshot de la home. Sin ediciones no se genera nada.
