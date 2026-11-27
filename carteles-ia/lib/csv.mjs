// Lector de CSV mínimo (RFC 4180): comillas, comas dentro de comillas, CRLF y BOM.
import { readFileSync } from "node:fs";

export function parsearCSV(texto) {
  const filas = [];
  let fila = [];
  let campo = "";
  let entreComillas = false;
  const t = texto.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreComillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo); campo = "";
      if (fila.some((v) => v.trim() !== "")) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((v) => v.trim() !== "")) filas.push(fila);
  return filas;
}

export function leerProductos(ruta) {
  const filas = parsearCSV(readFileSync(ruta, "utf8"));
  if (filas.length < 2) throw new Error(`El CSV ${ruta} no tiene productos (solo encabezado o vacío).`);
  const encabezado = filas[0].map((h) => h.trim().toLowerCase());
  for (const requerida of ["id", "nombre"]) {
    if (!encabezado.includes(requerida)) throw new Error(`Al CSV le falta la columna "${requerida}".`);
  }
  const ids = new Set();
  return filas.slice(1).map((valores, n) => {
    const p = {};
    encabezado.forEach((col, i) => { p[col] = (valores[i] ?? "").trim(); });
    if (!p.id) throw new Error(`La fila ${n + 2} del CSV no tiene id.`);
    if (ids.has(p.id)) throw new Error(`El id "${p.id}" está repetido en el CSV.`);
    ids.add(p.id);
    return p;
  });
}

// "19.500", "19500" o "$ 19.500" -> 19500. Vacío -> null.
export function aNumero(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos ? Number(digitos) : null;
}

export function formatearPrecio(valor) {
  const n = aNumero(valor);
  return n === null ? "" : "$" + new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);
}
