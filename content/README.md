# Formato de las notas

Un archivo por nota: `content/notes/AAAA-MM-DD-slug.json`. La fecha del nombre debe coincidir con `date`.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `date` | sí | `AAAA-MM-DD` |
| `rung` | sí | `1` Anunciado, `2` Demostrado, `3` A la venta, `4` Con clientes, o `"signal"` |
| `signal` | si `rung` es `"signal"` | `{ "en", "es" }`, etiqueta de la señal (p. ej. Consolidación) |
| `title` | sí | `{ "en", "es" }` |
| `happened` | sí | Qué pasó, `{ "en", "es" }` |
| `sells` | sí | Qué se vende, `{ "en", "es" }` |
| `means` | sí | Qué significa, `{ "en", "es" }` |
| `sources` | sí | Lista de `{ "url", "label": { "en", "es" } }`. Primarias primero. |

Texto plano, sin HTML (el build lo escapa). Las notas se ordenan por fecha, la más nueva primero.
