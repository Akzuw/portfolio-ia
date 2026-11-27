#!/usr/bin/env node
// Servidor local de la demo: chat para el cliente (/) y bandeja del equipo (/panel).
import { createServer } from "node:http";
import { readFileSync, appendFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { crearAsistente, cargarNegocio } from "./lib/asistente.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const PUERTO = Number(process.env.PUERTO || 3009);
const REGISTRO = resolve(RAIZ, "registros", "consultas.csv");
const COLUMNAS = ["fecha", "conversacion", "mensaje_cliente", "respuesta", "intencion", "producto_id", "derivado", "motivo", "resumen_para_equipo", "control", "segundos"];

const responder = crearAsistente({ modelo: process.env.MODELO || undefined });
const { negocio } = cargarNegocio();
const conversaciones = new Map(); // id -> { historial: [{rol, texto}] }
const consultas = [];

const csv = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
if (!existsSync(REGISTRO)) writeFileSync(REGISTRO, COLUMNAS.join(",") + "\n", "utf8");

function enviarJSON(res, codigo, datos) {
  res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(datos));
}

function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let s = "";
    req.on("data", (d) => {
      s += d;
      if (s.length > 20000) { mal(new Error("mensaje demasiado largo")); req.destroy(); }
    });
    req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch (e) { mal(e); } });
  });
}

const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (req.method === "POST" && url.pathname === "/api/mensaje") {
      const { conversacion, texto } = await leerCuerpo(req);
      const limpio = String(texto || "").trim().slice(0, 1000);
      if (!limpio) return enviarJSON(res, 400, { error: "mensaje vacío" });
      const id = conversaciones.has(conversacion) ? conversacion : randomUUID();
      const conv = conversaciones.get(id) ?? { historial: [] };
      conversaciones.set(id, conv);
      conv.historial.push({ rol: "cliente", texto: limpio });
      const r = await responder(conv.historial);
      conv.historial.push({ rol: "asistente", texto: r.respuesta });
      const fila = {
        fecha: new Date().toISOString(),
        conversacion: id.slice(0, 8),
        mensaje_cliente: limpio,
        respuesta: r.respuesta,
        intencion: r.intencion,
        producto_id: r.producto_id,
        derivado: r.derivar ? "sí" : "no",
        motivo: r.motivo_derivacion,
        resumen_para_equipo: r.resumen_para_equipo,
        control: r.guardrail ?? "",
        segundos: r.segundos.toFixed(1),
        datos_reserva: r.datos_reserva,
      };
      consultas.push(fila);
      appendFileSync(REGISTRO, COLUMNAS.map((c) => csv(fila[c])).join(",") + "\n", "utf8");
      console.log(`[${fila.conversacion}] ${fila.intencion}${r.derivar ? " → equipo" : ""}${r.guardrail ? " (control: " + r.guardrail + ")" : ""} · ${fila.segundos} s`);
      return enviarJSON(res, 200, { conversacion: id, respuesta: r.respuesta, derivado: r.derivar, segundos: r.segundos });
    }
    if (req.method === "GET" && url.pathname === "/api/consultas") return enviarJSON(res, 200, consultas.slice().reverse());
    if (req.method === "GET" && url.pathname === "/api/negocio") return enviarJSON(res, 200, { nombre: negocio.nombre });

    const archivo = url.pathname === "/" ? "index.html" : url.pathname === "/panel" ? "panel.html" : null;
    if (req.method === "GET" && archivo) {
      res.writeHead(200, { "Content-Type": TIPOS[extname(archivo)] });
      return res.end(readFileSync(resolve(RAIZ, "public", archivo)));
    }
    enviarJSON(res, 404, { error: "no encontrado" });
  } catch (e) {
    console.error("Error:", e.message);
    enviarJSON(res, 500, { error: "El asistente no pudo responder. Probá de nuevo." });
  }
});

servidor.listen(PUERTO, "127.0.0.1", () => {
  console.log(`Asistente de ${negocio.nombre} (demo) listo:`);
  console.log(`  Chat del cliente:   http://localhost:${PUERTO}/`);
  console.log(`  Bandeja del equipo: http://localhost:${PUERTO}/panel`);
});
