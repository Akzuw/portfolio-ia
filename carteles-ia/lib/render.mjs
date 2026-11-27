// HTML -> PNG (redes y pantallas) y PDF (impresión) con Chromium headless.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export async function abrirNavegador() {
  return chromium.launch();
}

export async function renderizar(navegador, { html, rutaHtml, ancho, alto, png, pdf, escalaPng = 1 }) {
  writeFileSync(rutaHtml, html, "utf8");
  const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escalaPng });
  try {
    await pagina.goto(pathToFileURL(rutaHtml).href);
    await pagina.waitForFunction(() => window.__listo === true, null, { timeout: 20000 });
    if (png) await pagina.screenshot({ path: png, clip: { x: 0, y: 0, width: ancho, height: alto } });
    if (pdf) await pagina.pdf({ path: pdf, printBackground: true, preferCSSPageSize: true });
  } finally {
    await pagina.close();
  }
}
