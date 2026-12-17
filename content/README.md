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
| `means` | no | Qué significa, `{ "en", "es" }` |
| `sources` | sí | Lista de `{ "url", "label": { "en", "es" } }`. Primarias primero. |

Texto plano, sin HTML (el build lo escapa). Las notas se ordenan por fecha, la más nueva primero.

## Qué entra en "Novedades"

Son **noticias sueltas del mundo XR**: salió un visor nuevo, una app que vale la pena, un lanzamiento, un anuncio. No es análisis de mercado: ese lo hacemos cada mes en el Snapshot, completo y gratis, sin PDF de pago.

- **Una noticia por nota**, con un hecho concreto que se pueda comprobar.
- **Fuentes gratis y primarias primero:** comunicados, salas de prensa, documentos de la empresa. Después prensa abierta.
- **Nunca** enlazar a una fuente que muestre una nota breve y cobre por la versión completa. La lista de dominios bloqueados está en `content/fuentes.json` y el build falla si una nota los usa.
- Si la única fuente de un dato es de pago, buscar la fuente primaria o descartar la nota.
- Cifras de mercado (envíos, participaciones, proyecciones) van en el Snapshot, no acá.

## Perfiles de "Hecho en Latinoamérica"

Un archivo por perfil: `content/profiles/AAAA-MM-slug.json`. En la home se muestra el más reciente.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `date` | sí | `AAAA-MM-DD` de la fuente principal |
| `name` | sí | Nombre del proyecto o la empresa |
| `place`, `line` | sí | `{ "en", "es" }`: lugar y una línea que lo describe |
| `rung` | sí | `1` a `4`, el escalón en que está hoy |
| `build`, `pays`, `hard` | sí | `{ "en", "es" }`: Qué construyen, Quién paga, Qué es difícil desde aquí |
| `sources` | sí | Igual que en las notas; también pasa por `content/fuentes.json` |
| `video` | no | `{ "id": "<11 caracteres de YouTube>", "credit": {en,es}, "play": {en,es} }`. Se carga solo al darle play, sin cookies. |

Las cifras que da la propia empresa se atribuyen ("según su CEO") y se aclara si no hay medición independiente.

## Imágenes de las noticias y los perfiles

Cada nota y cada perfil lleva una imagen **enlazada desde el sitio de la fuente** (no se copia al repo) con el crédito visible sobre la foto. No se usan ilustraciones de astronautas en estas secciones.

```json
"image": {
  "src": "https://…/imagen.jpg",
  "pos": "50% 40%",
  "credit": { "en": "Image: Samsung Newsroom", "es": "Imagen: Samsung Newsroom" }
}
```

- `src`: URL https de la imagen, preferentemente la de la propia sala de prensa o comunicado de la empresa.
- `pos` (opcional): `object-position` para encuadrar.
- `credit`: a quién pertenece o de dónde viene. Si no se sabe quién hizo la foto, "Imagen vía <medio>".
- Evitar imágenes de más de ~500 KB. Si el sitio ofrece una versión recortada o liviana, usar esa.

Campos cortos de las notas (lo único que se ve en la tarjeta): `short` (titular), `teaser` (una frase). El resto queda en "Leer el detalle".
Perfiles: `brief.build`, `brief.pays`, `brief.hard` (una línea cada uno).
