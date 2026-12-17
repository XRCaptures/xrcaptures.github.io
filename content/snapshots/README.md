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

## Reglas de diseño de las ediciones

1. **Tipografía.** Josefin Sans (la de la marca) va en títulos, rótulos, índice, etiquetas y gráficos. Los textos largos (párrafos y listas de las ediciones y notas) van en **Source Serif 4**, más legible para leer mucho. Las dos conviven: la marca manda en la estructura, la serif en la lectura.
2. **Imagen.** Cada edición lleva su astronauta en el encabezado (se elige solo, siempre el mismo para la misma edición). La sección "Quién compra, quién fabrica, para qué" lleva su propio astronauta: es donde está la persona, y se trata aparte de las cifras.
3. **Cifras: se muestran, no se enumeran.** Una cifra o comparación va como gráfico, no como viñeta. Todo el texto original se conserva dentro de un bloque "Ver el texto completo".
4. **Los gráficos se generan en el build** (HTML + CSS, sin librerías en el navegador). El navegador solo agrega el tooltip al pasar el mouse o enfocar, y una animación de entrada (se desactiva con "reducir movimiento").
5. **Código de color de los gráficos:** gris = dato de contexto o período anterior; menta = dato destacado o actual; durazno = baja; rayado = proyección o rango (no es una medición). Cada barra lleva su valor escrito y el signo (+/−): el color nunca es lo único que dice algo.
6. **Etiquetas de evidencia** (Medido, Reportado, Proyección, Estimación, Rumor) salen como chips de color en el texto.

### Bloques de gráficos en el markdown

```
:::viz <tipo> [max=80]
# Título del gráfico
> Nota de fuente
fila | valor | ...
:::
```

| tipo | filas | para qué |
|---|---|---|
| `bars` | `etiqueta \| 68,7% \| hl proj` | participaciones y rankings (`hl` destaca, `proj` raya) |
| `delta` | `etiqueta \| +35,3%` | crecimiento y caídas desde un cero común (positivo menta, negativo durazno) |
| `paired` | `@ prev=3T 2025 \| cur=3T 2026` y `etiqueta \| valor anterior \| valor actual` | comparar dos períodos |
| `range` | `etiqueta \| mínimo \| máximo \| texto` | expectativas con rango |
| `line` | `2T 2025 \| 72%` | evolución en pocos puntos |
| `chips` | `Grupo \| Región 50% \| !Región destacada 3,8%` | regiones (la `!` destaca) |
| `stocks` | `TICKER \| Nombre \| var=… \| close=… \| ma50=… \| ma200=… \| rsi=…` | tarjetas de acciones (ver la edición de diciembre de ejemplo) |

Otros bloques: `:::fold Texto del botón` … `:::` (plegable con el texto completo) y `:::img astronaut-1 left` … `:::` (ilustración).
Los números se leen de "68,7%" o "68.7%" (coma o punto decimal, se detecta solo).
