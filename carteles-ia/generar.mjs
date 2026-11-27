#!/usr/bin/env node
// Carteles IA: CSV de productos -> textos (Claude) -> carteles PNG/PDF + galería para revisar.
import Anthropic from "@anthropic-ai/sdk";
import { parseArgs } from "node:util";
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { resolve, dirname, basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { leerProductos } from "./lib/csv.mjs";
import { MODELO_POR_DEFECTO, hayCredenciales, crearCliente, textosConIA, textosConPlan, textosSinIA, validarTextos } from "./lib/textos.mjs";
import { buscarClaude } from "./lib/motor-plan.mjs";
import { FORMATOS, LISTA, htmlPieza, htmlLista } from "./lib/plantillas.mjs";
import { abrirNavegador, renderizar } from "./lib/render.mjs";
import { htmlGaleria } from "./lib/galeria.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));

const AYUDA = `
Carteles IA: genera carteles de precios y promos a partir de un CSV.

Uso:
  npm run generar -- [opciones]        (con IA usando tu plan de Claude, vía Claude Code)
  npm run generar:api -- [opciones]    (con IA por la API; necesita ANTHROPIC_API_KEY en .env)
  npm run demo                         (sin IA, marca ficticia, datos de ejemplo)
  npm run render                       (vuelve a dibujar la última salida con tus textos editados)

Opciones:
  --datos <csv>        CSV de productos (por defecto datos/productos-ejemplo.csv)
  --marca <id>         Marca en marcas/<id>.json (por defecto demo)
  --formatos <lista>   ${Object.keys(FORMATOS).join(",")} (por defecto todos)
  --solo <ids>         Solo estos productos, separados por coma
  --sin-ia             Usa los textos del CSV tal cual, sin llamar a la IA
  --solo-render        No escribe textos: usa textos.json de una salida anterior
  --desde <carpeta>    Con --solo-render: carpeta de salida (por defecto la última)
  --sin-lista          No genera la lista de precios A4
  --motor plan|api     plan: Claude Code con tu plan mensual (por defecto); api: clave de API
  --modelo <id>        Modelo de Claude (api: ${MODELO_POR_DEFECTO}; plan: el de tu Claude Code)
`;

const { values: op } = parseArgs({
  options: {
    datos: { type: "string", default: "datos/productos-ejemplo.csv" },
    marca: { type: "string", default: "demo" },
    formatos: { type: "string", default: Object.keys(FORMATOS).join(",") },
    solo: { type: "string" },
    "sin-ia": { type: "boolean", default: false },
    "solo-render": { type: "boolean", default: false },
    desde: { type: "string" },
    "sin-lista": { type: "boolean", default: false },
    motor: { type: "string", default: "plan" },
    modelo: { type: "string" },
    ayuda: { type: "boolean", short: "h", default: false },
  },
});

if (op.ayuda) {
  console.log(AYUDA);
  process.exit(0);
}

const seg = (t0) => (performance.now() - t0) / 1000;
const fmtSeg = (s) => s.toFixed(1).replace(".", ",") + " s";

async function enParalelo(items, limite, fn) {
  const resultados = new Array(items.length);
  let siguiente = 0;
  const trabajadores = Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (siguiente < items.length) {
      const i = siguiente++;
      resultados[i] = await fn(items[i], i);
    }
  });
  await Promise.all(trabajadores);
  return resultados;
}

function ultimaSalida() {
  const base = resolve(RAIZ, "salida");
  if (!existsSync(base)) return null;
  const carpetas = readdirSync(base)
    .map((n) => join(base, n))
    .filter((p) => statSync(p).isDirectory() && existsSync(join(p, "textos.json")))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return carpetas[0] ?? null;
}

function sello() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return {
    carpeta: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`,
    legible: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`,
    corta: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`,
  };
}

function cargarMarca(id) {
  const ruta = resolve(RAIZ, "marcas", `${id}.json`);
  if (!existsSync(ruta)) throw new Error(`No existe la marca "${id}" (${relative(RAIZ, ruta)}).`);
  return JSON.parse(readFileSync(ruta, "utf8"));
}

async function escribirTextos(productos, marca) {
  if (op["sin-ia"]) {
    return productos.map((fila) => ({ fila, textos: textosSinIA(fila, marca), origen: "sin-ia" }));
  }
  if (op.motor === "plan") return escribirTextosConPlan(productos, marca);
  if (op.motor !== "api") throw new Error(`Motor desconocido: ${op.motor} (usá plan o api)`);
  if (!hayCredenciales()) {
    console.error(
      "\nFalta la clave de la API de Anthropic.\n" +
        "  1. Copiá .env.example como .env\n" +
        "  2. Pegá tu clave en ANTHROPIC_API_KEY= (la sacás de console.anthropic.com)\n" +
        "  3. Volvé a correr: npm run generar\n" +
        "Para probar sin IA: npm run demo\n",
    );
    process.exit(1);
  }
  const cliente = crearCliente();
  let sinClave = false;
  return enParalelo(productos, 4, async (fila) => {
    const t0 = performance.now();
    if (sinClave) return { fila, textos: textosSinIA(fila, marca), origen: "sin-ia", error: "se cortó: clave inválida" };
    try {
      const r = await textosConIA(cliente, fila, marca, op.modelo ?? MODELO_POR_DEFECTO);
      console.log(`  ✓ ${fila.id}: "${r.textos.titular}" (${fmtSeg(seg(t0))})`);
      return { fila, textos: r.textos, origen: "ia", modelo_usado: r.modelo_usado, tokens: r.tokens, segundos: seg(t0) };
    } catch (e) {
      let motivo;
      if (e instanceof Anthropic.AuthenticationError) {
        sinClave = true;
        motivo = "la clave de la API no es válida";
      } else if (e instanceof Anthropic.RateLimitError) motivo = "límite de uso de la API; probá de nuevo en un rato";
      else if (e instanceof Anthropic.APIConnectionError) motivo = "sin conexión con la API";
      else if (e instanceof Anthropic.APIError) motivo = `error de la API (${e.status ?? "?"}): ${e.message}`;
      else motivo = e.message;
      console.log(`  ✗ ${fila.id}: ${motivo}. Uso los textos del CSV.`);
      return { fila, textos: textosSinIA(fila, marca), origen: "sin-ia", error: motivo };
    }
  });
}

async function escribirTextosConPlan(productos, marca) {
  const binario = buscarClaude();
  if (!binario) {
    console.error(
      "\nNo encontré Claude Code. Instalalo e iniciá sesión con tu cuenta de Claude, o indicá la ruta en .env con CLAUDE_BIN=.\n" +
        "Para probar sin IA: npm run demo\n",
    );
    process.exit(1);
  }
  return enParalelo(productos, 3, async (fila) => {
    const t0 = performance.now();
    try {
      const r = await textosConPlan(binario, fila, marca, op.modelo);
      console.log(`  ✓ ${fila.id}: "${r.textos.titular}" (${fmtSeg(seg(t0))})`);
      return { fila, textos: r.textos, origen: "ia", modelo_usado: r.modelo_usado, tokens: r.tokens,
        costo_equivalente_usd: r.costo_equivalente_usd, segundos: seg(t0) };
    } catch (e) {
      console.log(`  ✗ ${fila.id}: ${e.message}. Uso los textos del CSV.`);
      return { fila, textos: textosSinIA(fila, marca), origen: "sin-ia", error: e.message };
    }
  });
}

async function main() {
  const t0 = performance.now();
  const formatos = op.formatos.split(",").map((s) => s.trim()).filter(Boolean);
  for (const f of formatos) if (!FORMATOS[f]) throw new Error(`Formato desconocido: ${f}. Opciones: ${Object.keys(FORMATOS).join(", ")}`);
  const marcaTag = sello();

  let marca, productos, esEjemplo, datosNombre, carpeta, modoTextos;
  let segundosTextos = 0;

  if (op["solo-render"]) {
    carpeta = op.desde ? resolve(op.desde) : ultimaSalida();
    if (!carpeta || !existsSync(join(carpeta, "textos.json"))) throw new Error("No encontré una salida anterior con textos.json.");
    const guardado = JSON.parse(readFileSync(join(carpeta, "textos.json"), "utf8"));
    marca = cargarMarca(guardado.marca);
    esEjemplo = guardado.datos_de_ejemplo;
    datosNombre = guardado.datos;
    productos = guardado.productos.map((p) => ({ ...p, alertas: validarTextos(p.textos, p.fila, marca) }));
    modoTextos = "editados a mano";
    console.log(`Vuelvo a dibujar ${relative(RAIZ, carpeta)} con los textos de textos.json`);
  } else {
    marca = cargarMarca(op.marca);
    const rutaDatos = resolve(op.datos);
    datosNombre = basename(rutaDatos);
    esEjemplo = datosNombre.toLowerCase().includes("ejemplo");
    let filas = leerProductos(rutaDatos);
    if (op.solo) {
      const ids = new Set(op.solo.split(",").map((s) => s.trim()));
      filas = filas.filter((f) => ids.has(f.id));
    }
    if (!filas.length) throw new Error("No quedó ningún producto para generar.");
    if (esEjemplo) console.log("Aviso: estás usando datos de ejemplo; los carteles llevan la marca DATOS DE EJEMPLO.");

    modoTextos = op["sin-ia"] ? "sin IA" : op.motor === "plan" ? "IA · plan de Claude (Claude Code)" : `IA · API · ${op.modelo ?? MODELO_POR_DEFECTO}`;
    console.log(`\n1/2 Textos (${modoTextos}) para ${filas.length} productos…`);
    const tt = performance.now();
    productos = (await escribirTextos(filas, marca)).map((p) => {
      const alertas = validarTextos(p.textos, p.fila, marca);
      if (p.error) alertas.unshift(`no se usó la IA: ${p.error}`);
      return { ...p, alertas };
    });
    segundosTextos = seg(tt);

    carpeta = resolve(RAIZ, "salida", `${marcaTag.carpeta}-${marca.id}`);
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(
      join(carpeta, "textos.json"),
      JSON.stringify(
        {
          nota: "Podés editar los textos de cada producto y correr 'npm run render' para volver a dibujar sin gastar IA.",
          marca: marca.id,
          datos: datosNombre,
          datos_de_ejemplo: esEjemplo,
          generado: new Date().toISOString(),
          productos: productos.map(({ fila, textos, origen, modelo_usado }) => ({ fila, textos, origen, modelo_usado })),
        },
        null,
        2,
      ),
      "utf8",
    );
  }

  for (const d of ["png", "pdf", "html"]) mkdirSync(join(carpeta, d), { recursive: true });

  console.log(`2/2 Diseño y exportación (${formatos.join(", ")}${op["sin-lista"] ? "" : ", lista"})…`);
  const tr = performance.now();
  const navegador = await abrirNavegador();
  const trabajos = [];
  for (const p of productos) {
    for (const f of formatos) {
      const fmt = FORMATOS[f];
      trabajos.push({
        html: htmlPieza(f, { fila: p.fila, textos: p.textos, marca, raiz: RAIZ, esEjemplo }),
        rutaHtml: join(carpeta, "html", `${p.fila.id}-${f}.html`),
        ancho: fmt.ancho,
        alto: fmt.alto,
        png: join(carpeta, "png", `${p.fila.id}-${f}.png`),
        pdf: fmt.pdf ? join(carpeta, "pdf", `${p.fila.id}-${f}.pdf`) : null,
        escalaPng: fmt.pdf ? 2 : 1,
      });
    }
  }
  const piezasExtra = [];
  if (!op["sin-lista"]) {
    piezasExtra.push("lista");
    trabajos.push({
      html: htmlLista({ productos, marca, raiz: RAIZ, esEjemplo, fecha: marcaTag.corta }),
      rutaHtml: join(carpeta, "html", "lista-precios.html"),
      ancho: LISTA.ancho,
      alto: LISTA.alto,
      png: join(carpeta, "png", "lista-precios.png"),
      pdf: join(carpeta, "pdf", "lista-precios.pdf"),
      escalaPng: 2,
    });
  }
  try {
    await enParalelo(trabajos, 4, (t) => renderizar(navegador, t));
  } finally {
    await navegador.close();
  }
  const segundosRender = seg(tr);

  const tokens = productos.reduce(
    (acc, p) => ({ entrada: acc.entrada + (p.tokens?.entrada ?? 0), salida: acc.salida + (p.tokens?.salida ?? 0) }),
    { entrada: 0, salida: 0 },
  );
  const informe = {
    fecha: new Date().toISOString(),
    fecha_legible: marcaTag.legible,
    marca: marca.id,
    datos: datosNombre,
    modo_textos: modoTextos,
    productos: productos.length,
    formatos,
    piezas_extra: piezasExtra,
    piezas: trabajos.length,
    segundos_textos: segundosTextos,
    segundos_render: segundosRender,
    segundos_total: seg(t0),
    tokens,
    costo_equivalente_api_usd: productos.reduce((n, p) => n + (p.costo_equivalente_usd ?? 0), 0),
    alertas: productos.reduce((n, p) => n + p.alertas.length, 0),
    por_producto: productos.map((p) => ({
      id: p.fila.id,
      origen: p.origen,
      modelo_usado: p.modelo_usado ?? null,
      segundos_textos: p.segundos ?? null,
      tokens: p.tokens ?? null,
      alertas: p.alertas,
    })),
  };
  writeFileSync(join(carpeta, "informe.json"), JSON.stringify(informe, null, 2), "utf8");
  writeFileSync(join(carpeta, "index.html"), htmlGaleria({ marca, productos, formatos, informe, esEjemplo }), "utf8");

  console.log(
    `\n✓ ${informe.productos} productos → ${informe.piezas} piezas en ${fmtSeg(informe.segundos_total)}` +
      ` (textos ${fmtSeg(segundosTextos)} · diseño ${fmtSeg(segundosRender)})`,
  );
  if (tokens.entrada) console.log(`  Tokens: ${tokens.entrada} de entrada, ${tokens.salida} de salida`);
  for (const p of productos) for (const a of p.alertas) console.log(`  ⚠ ${p.fila.id}: ${a}`);
  console.log(`  Revisá todo en: ${join(carpeta, "index.html")}\n`);
}

main().catch((e) => {
  console.error(`\nError: ${e.message}`);
  process.exit(1);
});
