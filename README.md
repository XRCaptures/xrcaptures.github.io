# XR Captures

Medio independiente y bilingüe (EN/ES) sobre el mercado XR, escrito desde Latinoamérica.

> Este README es para desarrolladores. No se publica en el sitio.

Sitio: https://xrcaptures.github.io/

## Estructura

```
src/index.template.html   Plantilla de la página (diseño y textos fijos)
content/notes/            Una nota por archivo: AAAA-MM-DD-slug.json (formato en content/README.md)
LINKS.json                Enlaces: linkedin, newsletter, suggest (vacío = enlace inactivo)
site.json                 URL base, nombre y descripción (metadatos para redes)
scripts/build.mjs         Build sin dependencias -> genera index.html
scripts/dev.mjs           Servidor local con reconstrucción automática
scripts/social.html       Fuente de assets/og.png (imagen para compartir, 1200x630)
assets/                   Logo, favicon, astronauta, imagen social
index.html                GENERADO por el build. No editar a mano.
```

## Desarrollo local

Requiere Node 18+ (sin dependencias que instalar).

```
npm run dev      # http://localhost:5173, reconstruye al guardar
npm run build    # genera index.html una vez
```

**Después de editar notas, LINKS o la plantilla, hay que commitear también `index.html`**:
GitHub Pages sirve el archivo generado tal cual, sin paso de build en el servidor.

## Publicación

GitHub Pages desde la rama `main` (raíz del repo), sitio de organización.
Para usar un dominio propio: cambiar `url` en `site.json`, agregar un archivo `CNAME` y rebuild.

## Redactor semanal (GitHub Actions)

`.github/workflows/weekly-notes.yml` corre **solo a mano** (Actions -> "Notas semanales" -> Run workflow).
Claude (con la skill privada `xr-market-analysis`, que NO está en el repo) busca noticias XR, escribe hasta 5 notas en
`content/notes/` y el workflow abre un **pull request** con las notas y un borrador de LinkedIn.
Nada se publica hasta mergear. Si no hay notas verificables, no abre PR.

Requisitos (una sola vez):
0. Secret `XR_SKILL` con el contenido de la skill (el workflow la escribe en el runner al correr).
   `gh secret set XR_SKILL -R XRCaptures/xrcaptures.github.io < .claude/skills/xr-market-analysis/SKILL.md`
   Si cambiás la skill, volvé a correr ese comando. `.claude/skills/` está en .gitignore a propósito.
1. Secret `CLAUDE_CODE_OAUTH_TOKEN` (de `claude setup-token`, usa el cupo de la suscripción)
   o `ANTHROPIC_API_KEY` (descomentar la línea en el workflow). Settings -> Secrets and variables -> Actions.
2. Settings -> Actions -> General -> Workflow permissions: activar
   "Allow GitHub Actions to create and approve pull requests".

Claude solo puede leer, escribir archivos y buscar en la web (sin terminal). El workflow valida con
`scripts/build.mjs` y comitea únicamente `content/notes/` e `index.html`.
Para la corrida semanal automática, descomentar el bloque `schedule`. GitHub desactiva los
workflows programados tras 60 días sin actividad en el repo.
