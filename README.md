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
