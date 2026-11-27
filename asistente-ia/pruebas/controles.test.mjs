// Pruebas del control de números y reservas (sin IA): node --test pruebas/
import { test } from "node:test";
import assert from "node:assert/strict";
import { controlar, cargarNegocio } from "../lib/asistente.mjs";

const datos = cargarNegocio();
const historial = [{ rol: "cliente", texto: "somos 6, el sábado a las 18:30" }];
const frena = (respuesta) => controlar({ respuesta }, historial, datos) !== null;

test("deja pasar precios, horarios y cantidades que están en los datos o los dijo el cliente", () => {
  for (const r of [
    "El de 15 minutos sale $8.000.",
    "$14.000 (antes $16.000), de lunes a jueves",
    "Abrimos de 12 a 20 hs.",
    "Para 6 el sábado a las 18:30",
    "No tenemos opción de 1 hora",
    "Hasta 9 personas",
  ]) assert.equal(frena(r), false, r);
});

test("frena precios, horarios y teléfonos inventados", () => {
  for (const r of ["Sale $9.500 la hora", "Sale $5", "Te esperamos a las 18:45", "Llamá al 11 5555-1234"]) assert.equal(frena(r), true, r);
});

test("frena una reserva confirmada por el asistente", () => {
  assert.equal(frena("¡Listo! Tu reserva quedó confirmada"), true);
  assert.equal(frena("Una persona del equipo te confirma la reserva"), false);
});
