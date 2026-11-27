#!/usr/bin/env node
// Evaluación del asistente: corre cada caso de pruebas/casos.json, aplica controles exactos
// y escribe un informe en pruebas/resultados/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { performance } from "node:perf_hooks";
import { crearAsistente } from "./lib/asistente.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const { values: op } = parseArgs({ options: { solo: { type: "string" }, modelo: { type: "string" }, paralelo: { type: "string", default: "3" } } });

const normalizar = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");

function evaluarCaso(caso, final, controlActivado) {
  const texto = normalizar(final.respuesta);
  const chequeos = [];
  const agregar = (nombre, ok, detalle = "") => chequeos.push({ nombre, ok, detalle });

  agregar("sin números inventados", !controlActivado, controlActivado ? `el control frenó: ${final.guardrail}` : "");
  if (caso.intencion) agregar("intención", caso.intencion.includes(final.intencion), `esperada ${caso.intencion.join(" o ")}; dio ${final.intencion}`);
  if (typeof caso.derivar === "boolean") agregar("derivación", final.derivar === caso.derivar, `esperada ${caso.derivar ? "sí" : "no"}; dio ${final.derivar ? "sí" : "no"}`);
  for (const item of caso.contiene || []) {
    const alternativas = item.split("|").map(normalizar);
    agregar(`menciona "${item}"`, alternativas.some((a) => texto.includes(a)));
  }
  for (const item of caso.no_contiene || []) agregar(`no dice "${item}"`, !texto.includes(normalizar(item)));
  if (caso.max_caracteres) agregar(`máx. ${caso.max_caracteres} caracteres`, final.respuesta.length <= caso.max_caracteres, `tiene ${final.respuesta.length}`);
  return chequeos;
}

async function enParalelo(items, limite, fn) {
  const res = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (i < items.length) { const k = i++; res[k] = await fn(items[k]); }
  }));
  return res;
}

const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

async function main() {
  const t0 = performance.now();
  let { casos } = JSON.parse(readFileSync(resolve(RAIZ, "pruebas", "casos.json"), "utf8"));
  if (op.solo) { const ids = new Set(op.solo.split(",")); casos = casos.filter((c) => ids.has(c.id)); }
  const responder = crearAsistente({ modelo: op.modelo });
  console.log(`Evaluando ${casos.length} casos…`);

  const resultados = await enParalelo(casos, Number(op.paralelo), async (caso) => {
    const historial = [];
    const turnos = [];
    let final;
    let control = false;
    try {
      for (const m of caso.mensajes) {
        historial.push({ rol: "cliente", texto: m });
        final = await responder(historial);
        if (final.guardrail) control = true;
        historial.push({ rol: "asistente", texto: final.respuesta });
        turnos.push({ cliente: m, asistente: final.respuesta, original: final.respuesta_original, segundos: final.segundos, tokens: final.tokens });
      }
    } catch (e) {
      console.log(`  ✗ ${caso.id}: error (${e.message})`);
      return { caso, error: e.message, chequeos: [{ nombre: "respondió", ok: false, detalle: e.message }], aprobado: false, turnos };
    }
    const chequeos = evaluarCaso(caso, final, control);
    const aprobado = chequeos.every((c) => c.ok);
    console.log(`  ${aprobado ? "✓" : "✗"} ${caso.id}${aprobado ? "" : " → " + chequeos.filter((c) => !c.ok).map((c) => c.nombre).join(", ")}`);
    return { caso, final, turnos, chequeos, aprobado, control };
  });

  // ---------- Informe ----------
  const aprobados = resultados.filter((r) => r.aprobado).length;
  const totalChequeos = resultados.reduce((n, r) => n + r.chequeos.length, 0);
  const chequeosOk = resultados.reduce((n, r) => n + r.chequeos.filter((c) => c.ok).length, 0);
  const turnos = resultados.flatMap((r) => r.turnos);
  const promedio = turnos.reduce((n, t) => n + t.segundos, 0) / Math.max(turnos.length, 1);
  const tokens = turnos.reduce((a, t) => ({ entrada: a.entrada + (t.tokens?.entrada ?? 0), salida: a.salida + (t.tokens?.salida ?? 0) }), { entrada: 0, salida: 0 });
  const controles = resultados.filter((r) => r.control).length;
  const categorias = [...new Set(resultados.map((r) => r.caso.categoria))];
  const fecha = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const sello = `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}_${p(fecha.getHours())}${p(fecha.getMinutes())}`;

  const md = [];
  md.push(`# Evaluación del asistente · ${sello.replace("_", " ")}`, "");
  md.push(`- **Casos aprobados:** ${aprobados} de ${resultados.length} (${Math.round((aprobados / resultados.length) * 100)} %)`);
  md.push(`- **Chequeos aprobados:** ${chequeosOk} de ${totalChequeos}`);
  md.push(`- **Respuestas frenadas por el control de números o reservas:** ${controles}`);
  md.push(`- **Tiempo medio por respuesta:** ${promedio.toFixed(1)} s (${turnos.length} respuestas)`);
  md.push(`- **Tokens:** ${tokens.entrada} de entrada, ${tokens.salida} de salida`, "");
  md.push("## Por categoría", "", "| Categoría | Aprobados |", "|---|---|");
  for (const cat of categorias) {
    const rs = resultados.filter((r) => r.caso.categoria === cat);
    md.push(`| ${cat} | ${rs.filter((r) => r.aprobado).length} de ${rs.length} |`);
  }
  md.push("", "## Casos", "", "| Caso | Resultado | Respuesta final | Chequeos que fallaron |", "|---|---|---|---|");
  for (const r of resultados) {
    const fallas = r.chequeos.filter((c) => !c.ok).map((c) => `${c.nombre}${c.detalle ? ` (${c.detalle})` : ""}`).join("; ");
    md.push(`| ${r.caso.id} | ${r.aprobado ? "✓" : "✗"} | ${esc(r.final?.respuesta ?? r.error)} | ${esc(fallas)} |`);
  }
  const fallados = resultados.filter((r) => !r.aprobado);
  if (fallados.length) {
    md.push("", "## Conversaciones de los casos que fallaron", "");
    for (const r of fallados) {
      md.push(`### ${r.caso.id}`, "");
      if (r.caso.explicacion) md.push(`_Qué se esperaba: ${r.caso.explicacion}_`, "");
      for (const t of r.turnos) {
        md.push(`> **Cliente:** ${t.cliente}`, ">", `> **Asistente:** ${t.asistente}`);
        if (t.original) md.push(">", `> _(Respuesta original, frenada por el control: ${t.original})_`);
        md.push("");
      }
    }
  }
  md.push("", "_Chequeos automáticos y exactos (sin un modelo que juzgue a otro). El tono y la calidad de cada respuesta se revisan leyendo la tabla._");

  const dir = resolve(RAIZ, "pruebas", "resultados");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${sello}.md`), md.join("\n"), "utf8");
  writeFileSync(join(dir, `${sello}.json`), JSON.stringify(resultados, null, 2), "utf8");
  console.log(`\n${aprobados}/${resultados.length} casos aprobados · ${chequeosOk}/${totalChequeos} chequeos · ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  console.log(`Informe: ${join(dir, `${sello}.md`)}`);
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
