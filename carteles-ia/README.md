# Carteles IA

Generador de carteles de precios y promociones para un local. Toma un CSV con productos y precios y produce un juego completo de piezas, listas para imprimir, para las pantallas del local y para redes:

- la IA (Claude) escribe los textos;
- el sistema arma el diseño con la identidad de la marca y lo exporta a PNG y PDF.

La idea sale de mi trabajo en un local de simuladores de carreras, donde los carteles y las piezas de las pantallas se hacen a mano en Photoshop cada vez que cambia un precio o aparece una promo.

<p>
  <img src="docs/cumple-historia.png" alt="Historia vertical generada" height="420">
  <img src="docs/watch-post.png" alt="Post de Instagram generado" height="420">
  <img src="docs/lista-precios.png" alt="Lista de precios A4" height="420">
</p>
<img src="docs/sim-30-pantalla.png" alt="Pieza para pantalla horizontal" width="640">

*Piezas generadas por la herramienta con una marca ficticia ("Pista 9") y datos de ejemplo. Los textos los escribió Claude; los precios salen del CSV.*

> **English summary.** *Carteles IA* turns a product/price spreadsheet into a full set of on-brand signage: printable A4 posters (PDF), vertical and horizontal in-store screen graphics, Instagram posts and an A4 price list.
> - **Copy:** Claude writes it with structured JSON output and the brand voice in the system prompt.
> - **Guardrails:** the model never writes prices; prices come only from the spreadsheet. Every number in the copy is checked against the input data, and anything suspicious is flagged for human review before printing.
> - **Rendering:** templates are HTML/CSS, rendered to PNG and PDF by headless Chromium (Playwright).
> - **Review loop:** a review gallery lets a person check every piece and copy the social captions. After hand-editing the copy, a re-render runs without new AI calls.
> - **Two AI engines:** the Anthropic SDK (`claude-opus-5-5`, structured outputs, server-side fallbacks) or Claude Code headless mode (`claude -p --json-schema`), which runs on a Claude subscription with no API key.
> - **Speed:** 5 products → 21 pieces in about 14 seconds.
> - **Stack:** Node.js, Anthropic SDK, Claude Code, Playwright.

## Qué genera

Por cada producto del CSV:

| Pieza | Medida | Archivo | Para qué |
|---|---|---|---|
| Historia / pantalla vertical | 1080×1920 | PNG | Historias de Instagram y la tele vertical del local |
| Post | 1080×1350 | PNG | Feed de Instagram |
| Pantalla horizontal | 1920×1080 | PNG | Teles horizontales del local |
| Cartel A4 | A4 | PDF (vector) + PNG | Imprimir y pegar en el local |

Además arma una **lista de precios A4** con todos los productos y una **galería** para revisar todo antes de usarlo:

- todas las piezas;
- las alertas de los controles;
- el texto para redes de cada producto, con un botón para copiarlo.

<img src="docs/galeria.png" alt="Galería de revisión" width="720">

## Cómo funciona

```
productos.csv ──► 1. Textos ────────────────► 2. Diseño y exportación ──► salida/<fecha>-<marca>/
                    Claude escribe titular,     plantillas HTML/CSS con     png/  pdf/  html/
                    bajada, beneficios, CTA     la identidad de la marca    textos.json  (editable)
                    y texto para redes          + Chromium (Playwright)     informe.json (tiempos y tokens)
                    (JSON con esquema fijo)                                 index.html   (galería)
```

- **Textos:** el prompt de sistema lleva la voz de la marca y las reglas. La ficha de cada producto va aparte, marcada como datos y no como instrucciones. La respuesta es un JSON validado contra un esquema: titular, bajada, etiqueta, beneficios, CTA, texto para redes y hashtags.
- **Diseño:** plantillas HTML/CSS por formato, con un script que achica el texto hasta que entra en su caja. Chromium las exporta a PNG y el A4 también a PDF vectorial. Cambiar de marca es cambiar un JSON de colores, voz y datos.

### Controles para que la IA no meta la pata

1. **La IA nunca escribe precios.**
   - El precio sale del CSV y lo pone el sistema en el sello.
   - Si la IA escribe un `$` en el cartel, salta una alerta.
2. **Cada número se verifica.** Si en los textos aparece un número que no está en los datos del producto ni de la marca, salta una alerta. Por ejemplo, "3 horas" cuando el producto dice "2 horas".
3. **Formato fijo.** La respuesta tiene que cumplir un esquema JSON, así que siempre trae los mismos campos.
4. **Una persona revisa antes de imprimir.** Los textos quedan en `textos.json`. Se pueden corregir a mano y volver a dibujar con `npm run render`, sin volver a llamar a la IA.
5. **Si la IA falla, igual se genera todo.** Si se corta la conexión o falla la autenticación, ese producto usa los textos del CSV y queda marcado en la galería.
6. **Los datos de prueba se marcan.** Si el CSV se llama "...ejemplo...", cada pieza lleva el sello "DATOS DE EJEMPLO", para que ningún precio de prueba se confunda con uno real.

## Tiempos medidos

Con los 5 productos de ejemplo, que dan 21 piezas, en una PC de escritorio:

- **Con IA:** unos 14 segundos en total, 12 de textos y 2,4 de diseño y exportación.
- **Sin IA:** unos 3 segundos.

Cada corrida guarda sus tiempos y tokens en `informe.json`.

## Uso

Necesita Node.js 22.9 o más nuevo.

```powershell
npm install
```

```powershell
npm run demo
```

`npm run demo` funciona sin IA: usa la marca ficticia y los datos de ejemplo. La tipografía (Montserrat, gratuita) no viene incluida: ver [fuentes/LEEME.md](fuentes/LEEME.md).

**Con IA, usando el plan de Claude (sin clave de API).** Necesita Claude Code con la sesión iniciada. El programa lo busca en el PATH o en la app de escritorio de Claude; si no lo encuentra, poné la ruta en `.env` con `CLAUDE_BIN=`.

```powershell
npm run generar -- --datos datos/mis-productos.csv
```

**Con IA, usando la API de Anthropic.** Copiá `.env.example` como `.env`, pegá tu clave en `ANTHROPIC_API_KEY=` y corré:

```powershell
npm run generar:api -- --datos datos/mis-productos.csv
```

Para corregir textos, editá `textos.json` en la carpeta de salida y volvé a dibujar:

```powershell
npm run render
```

### Opciones

| Opción | Qué hace |
|---|---|
| `--datos <csv>` | CSV de productos (por defecto `datos/productos-ejemplo.csv`) |
| `--marca <id>` | Marca en `marcas/<id>.json` (por defecto `demo`) |
| `--formatos historia,post` | Solo esos formatos (`historia`, `post`, `pantalla`, `a4`) |
| `--solo watch,gift` | Solo esos productos |
| `--motor plan` o `--motor api` | Con qué se llama a Claude (por defecto `plan`) |
| `--sin-ia` | Usa los textos del CSV tal cual |
| `--solo-render [--desde carpeta]` | Vuelve a dibujar una salida anterior con sus textos |
| `--sin-lista` | No genera la lista de precios |

### El CSV

Hay una plantilla vacía en `datos/plantilla.csv`.

- `precio`: el número, sin signo, por ejemplo `19500`.
- `precio_anterior`: solo si es una promo. Aparece tachado como "ANTES".
- `unidad`: por ejemplo "por persona".
- `incluye`: los ítems separados con `|`.
- `vigencia`: por ejemplo "Domingo · desde las 13 hs".
- `etiqueta`: por ejemplo "PROMO" o "NUEVO".

### La marca

Cada marca es un archivo en `marcas/` con:

- colores;
- la voz de la marca para la IA;
- dirección, hashtags y CTA por defecto;
- un logo opcional, en PNG.

La marca de ejemplo, "Pista 9", es ficticia.

## Costo

- **Con el plan de Claude:** no hay costo aparte. Cada producto usa unos 2.600 tokens de entrada y 400 de salida (medido), dentro del límite de uso del plan.
- **Con la API:** cada producto es una llamada a `claude-opus-5-5` con poco razonamiento (`effort: low`). Con los tokens medidos, ronda 1 a 2 centavos de dólar por producto.
- **Si el modelo rechaza un pedido:** con la API, se reintenta con otro modelo en la misma llamada (`fallbacks: "default"`).
