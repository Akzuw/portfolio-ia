// Plantillas HTML de cada formato. Medidas en px; el texto se achica solo si no entra
// (script "ajustar" al final de cada página).
import { pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { formatearPrecio, aNumero } from "./csv.mjs";

export const FORMATOS = {
  historia: { ancho: 1080, alto: 1920, nombre: "Historia / pantalla vertical (1080×1920)" },
  post: { ancho: 1080, alto: 1350, nombre: "Post de Instagram (1080×1350)" },
  pantalla: { ancho: 1920, alto: 1080, nombre: "Pantalla horizontal (1920×1080)" },
  a4: { ancho: 794, alto: 1123, nombre: "Cartel A4 para imprimir", pdf: true },
};
export const LISTA = { ancho: 794, alto: 1123, nombre: "Lista de precios A4", pdf: true };

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// *palabra* -> palabra resaltada con el color de acento.
const resaltar = (s) => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");
const sinAsteriscos = (s) => String(s ?? "").replace(/\*/g, "");
// Números de los beneficios en color de acento ("4 hs", "2 bebidas").
const acentoNumeros = (s) => esc(s).replace(/(\d[\d.,]*\s*(?:hs|horas|min|minutos|días)?)/gi, "<em>$1</em>");

const caja = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

function poligonoEstrella(puntas = 22, interior = 0.84) {
  const pts = [];
  for (let i = 0; i < puntas * 2; i++) {
    const r = (i % 2 === 0 ? 1 : interior) * 50;
    const a = (Math.PI * i) / puntas - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`);
  }
  return `polygon(${pts.join(",")})`;
}
const ESTRELLA = poligonoEstrella();

function css(marca, fmt, raiz) {
  const fuente = (archivo) => pathToFileURL(resolve(raiz, "fuentes", archivo)).href;
  return `
@font-face{font-family:"MontserratLocal";src:url("${fuente("Montserrat-VariableFont_wght.ttf")}");font-weight:100 900;font-style:normal}
@font-face{font-family:"MontserratLocal";src:url("${fuente("Montserrat-Italic-VariableFont_wght.ttf")}");font-weight:100 900;font-style:italic}
@page{size:${fmt.ancho}px ${fmt.alto}px;margin:0}
:root{--principal:${marca.colores.principal};--oscuro:${marca.colores.oscuro};--claro:${marca.colores.claro}}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${fmt.ancho}px;height:${fmt.alto}px;overflow:hidden}
body{position:relative;font-family:"MontserratLocal","Montserrat","Arial Black",sans-serif;font-style:italic;font-weight:900;text-transform:uppercase;
  color:var(--oscuro);background:var(--principal);-webkit-print-color-adjust:exact;print-color-adjust:exact}
em{font-style:inherit}
.abs{position:absolute}
.fondo{position:absolute;inset:0;background:radial-gradient(ellipse 70% 45% at 45% 55%,rgba(255,255,255,.16),transparent 70%)}
.ajedrez{position:absolute;left:0;right:0;background:repeating-conic-gradient(var(--oscuro) 0 25%,var(--claro) 0 50%) 0 0/var(--c) var(--c)}
.sombra{box-shadow:0 6px 18px rgba(0,0,0,.35)}
.marca{display:flex;align-items:center;gap:.4em;color:var(--claro);letter-spacing:-.01em}
.marca img{height:100%;width:auto}
.etiqueta{display:inline-block;background:var(--oscuro);color:var(--claro);padding:.16em .7em .2em;transform:skewX(-10deg);letter-spacing:.04em}
.ajuste{overflow:hidden;display:flex;align-items:center}
.ajuste>div{width:100%}
.titular{line-height:.9;letter-spacing:-.03em;text-align:center}
.titular em{color:var(--claro)}
.panel{background:var(--oscuro);color:var(--claro);
  clip-path:polygon(0 0,calc(100% - var(--ch)) 0,100% var(--ch),100% 100%,var(--ch) 100%,0 calc(100% - var(--ch)))}
.panel em{color:var(--principal)}
.bajada{line-height:1.08}
.beneficios .cab{color:var(--claro);margin-bottom:.35em}
.beneficios .cab b{color:var(--principal);font-weight:900;margin-right:.2em}
.beneficios li{list-style:none;font-weight:800;line-height:1.12;margin-top:.32em}
.beneficios li::before{content:"+ ";color:var(--principal);font-weight:900}
.sello{background:var(--claro);color:var(--oscuro);clip-path:${ESTRELLA};display:flex;flex-direction:column;
  align-items:center;justify-content:center;text-align:center;transform:rotate(-7deg)}
.sello-sombra{background:var(--oscuro);clip-path:${ESTRELLA};transform:rotate(-7deg) translate(10px,10px);opacity:.9}
.sello .antes{font-weight:800;text-decoration:line-through;text-decoration-thickness:.12em;opacity:.8}
.sello .caja-precio{width:74%;height:38%}
.sello .precio{line-height:1;white-space:nowrap;text-align:center;letter-spacing:-.03em}
.sello .precio sup{font-size:.42em;vertical-align:.95em;margin-right:.03em}
.sello .unidad{font-weight:800;letter-spacing:.03em;max-width:70%}
.cta{background:var(--claro);color:var(--oscuro);border-radius:999px;font-style:normal;letter-spacing:.05em;
  box-shadow:0 .16em 0 var(--oscuro);padding:0 .9em;justify-content:center;text-align:center}
.vigencia{text-align:center;font-weight:800;letter-spacing:.06em;font-style:normal}
.pie{background:var(--oscuro);color:var(--claro);display:flex;flex-direction:column;align-items:center;justify-content:center;
  font-style:normal;font-weight:800;letter-spacing:.05em;line-height:1.25}
.pie .d2{color:var(--principal)}
.ejemplo{position:absolute;white-space:nowrap;background:#FFE14D;color:#111;font-style:normal;font-weight:800;letter-spacing:.08em;
  padding:.25em .6em;transform:rotate(3deg);box-shadow:0 3px 8px rgba(0,0,0,.3);z-index:5}
.lista .fila{display:flex;align-items:flex-end;gap:.4em;padding:.5em 0;border-bottom:.06em solid rgba(255,255,255,.18)}
.lista .fila:last-child{border-bottom:0}
.lista .izq{flex:1;min-width:0}
.lista .nom{font-size:1em;line-height:1}
.lista .det{font-size:.5em;font-weight:600;font-style:normal;text-transform:none;opacity:.85;margin-top:.3em;line-height:1.2}
.lista .der{text-align:right;white-space:nowrap}
.lista .pre{font-size:1.15em;color:var(--principal);line-height:1}
.lista .uni{font-size:.42em;font-weight:700;font-style:normal;opacity:.85;margin-top:.25em}
.lista .ant{font-size:.5em;font-weight:700;text-decoration:line-through;opacity:.7}
`;
}

const AJUSTAR = `<script>
function ajustar(){
  document.querySelectorAll('.ajuste').forEach(function(caja){
    var t=caja.firstElementChild; if(!t) return;
    var s=parseFloat(getComputedStyle(t).fontSize), min=s*0.25;
    function entra(){return t.scrollWidth<=t.clientWidth+1 && t.offsetHeight<=caja.clientHeight+1;}
    while(!entra() && s>min){ s=Math.floor(s*0.95); t.style.fontSize=s+'px'; }
  });
}
document.fonts.ready.then(function(){ ajustar(); window.__listo=true; });
</script>`;

function pagina(marca, fmt, raiz, cuerpo) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css(marca, fmt, raiz)}</style></head>
<body>${cuerpo}${AJUSTAR}</body></html>`;
}

function marcaHTML(marca, raiz, tam) {
  const logo = marca.logo ? resolve(raiz, "marcas", marca.logo) : "";
  if (logo && existsSync(logo)) return `<img src="${pathToFileURL(logo).href}" alt="${esc(marca.nombre)}">`;
  return `<span style="font-size:${tam}px">${esc(marca.nombre)}</span>`;
}

function sello(fila, x, y, d, escala) {
  const precio = formatearPrecio(fila.precio);
  const antes = aNumero(fila.precio_anterior) ? formatearPrecio(fila.precio_anterior) : "";
  const cuerpoPrecio = precio
    ? `<div class="precio" style="font-size:${180 * escala}px"><sup>$</sup>${esc(precio.slice(1))}</div>`
    : `<div class="precio" style="font-size:${110 * escala}px">CONSULTÁ</div>`;
  return `<div class="abs sello-sombra" style="${caja(x, y, d, d)}"></div>
<div class="abs sello" style="${caja(x, y, d, d)}">
  ${antes ? `<div class="antes" style="font-size:${34 * escala}px">ANTES ${esc(antes)}</div>` : ""}
  <div class="ajuste caja-precio">${cuerpoPrecio}</div>
  ${fila.unidad ? `<div class="unidad" style="font-size:${30 * escala}px">${esc(fila.unidad)}</div>` : ""}
</div>`;
}

function beneficiosHTML(textos, tam) {
  return `<div class="beneficios" style="font-size:${tam}px">
  <div class="cab"><b>//</b>INCLUYE</div>
  <ul>${textos.beneficios.map((b) => `<li>${acentoNumeros(b)}</li>`).join("")}</ul></div>`;
}

const ejemplo = (esEjemplo, derecha, y, tam) =>
  esEjemplo ? `<div class="ejemplo" style="right:${derecha}px;top:${y}px;font-size:${tam}px">DATOS DE EJEMPLO</div>` : "";

function pie(marca, y, alto, ancho, tam, unaLinea = false) {
  const d = unaLinea
    ? `<div>${esc(marca.direccion)} · <span class="d2">${esc(marca.direccion2)}</span></div>`
    : `<div>${esc(marca.direccion)}</div><div class="d2">${esc(marca.direccion2)}</div>`;
  return `<div class="ajedrez" style="top:${y - Math.round(alto * 0.25)}px;height:${Math.round(alto * 0.25)}px;--c:${Math.round(alto * 0.25)}px"></div>
<div class="abs pie" style="${caja(0, y, ancho, alto)};font-size:${tam}px">${d}</div>`;
}

// ---------- Formatos ----------

function historia({ fila, textos, marca, raiz, esEjemplo }) {
  const conB = textos.beneficios.length > 0;
  return `<div class="fondo"></div>
<div class="ajedrez sombra" style="top:0;height:120px;--c:60px"></div>
${ejemplo(esEjemplo, 30, 36, 24)}
<div class="abs marca" style="${caja(0, 150, 1080, 100)};justify-content:center">${marcaHTML(marca, raiz, 84)}</div>
${textos.etiqueta ? `<div class="abs" style="left:0;top:272px;width:1080px;text-align:center"><span class="etiqueta" style="font-size:44px">${esc(textos.etiqueta)}</span></div>` : ""}
<div class="abs ajuste titular" style="${caja(50, 350, 980, 480)}"><div style="font-size:210px">${resaltar(textos.titular)}</div></div>
<div class="abs panel sombra" style="${caja(60, 860, 960, 290)};--ch:44px">
  <div class="abs ajuste bajada" style="${caja(60, 35, 840, 220)}"><div style="font-size:72px">${resaltar(textos.bajada)}</div></div>
</div>
${conB ? `<div class="abs panel" style="${caja(60, 1200, 600, 390)};--ch:36px">
  <div class="abs ajuste" style="${caja(44, 30, 500, 330)}">${beneficiosHTML(textos, 46)}</div></div>` : ""}
${sello(fila, conB ? 610 : 320, 1160, 440, 1)}
<div class="abs ajuste cta" style="${caja(110, 1640, 860, 110)}"><div style="font-size:56px">${esc(textos.cta)}</div></div>
${fila.vigencia ? `<div class="abs vigencia" style="${caja(40, 1772, 1000, 36)};font-size:30px">${esc(fila.vigencia)}</div>` : ""}
${pie(marca, 1840, 80, 1080, 28)}`;
}

function post({ fila, textos, marca, raiz, esEjemplo }) {
  const conB = textos.beneficios.length > 0;
  return `<div class="fondo"></div>
<div class="ajedrez sombra" style="top:0;height:80px;--c:40px"></div>
${ejemplo(esEjemplo, 24, 22, 20)}
<div class="abs marca" style="${caja(0, 100, 1080, 80)};justify-content:center">${marcaHTML(marca, raiz, 64)}</div>
${textos.etiqueta ? `<div class="abs" style="left:0;top:192px;width:1080px;text-align:center"><span class="etiqueta" style="font-size:36px">${esc(textos.etiqueta)}</span></div>` : ""}
<div class="abs ajuste titular" style="${caja(50, 250, 980, 320)}"><div style="font-size:170px">${resaltar(textos.titular)}</div></div>
<div class="abs panel sombra" style="${caja(60, 590, 960, 200)};--ch:36px">
  <div class="abs ajuste bajada" style="${caja(50, 25, 860, 150)}"><div style="font-size:58px">${resaltar(textos.bajada)}</div></div>
</div>
${conB ? `<div class="abs panel" style="${caja(60, 825, 560, 290)};--ch:30px">
  <div class="abs ajuste" style="${caja(36, 24, 480, 245)}">${beneficiosHTML(textos, 36)}</div></div>` : ""}
${sello(fila, conB ? 640 : 375, 805, 330, 0.76)}
<div class="abs ajuste cta" style="${caja(140, 1150, 800, 88)}"><div style="font-size:46px">${esc(textos.cta)}</div></div>
${fila.vigencia ? `<div class="abs vigencia" style="${caja(40, 1244, 1000, 28)};font-size:24px">${esc(fila.vigencia)}</div>` : ""}
${pie(marca, 1290, 60, 1080, 22, true)}`;
}

function pantalla({ fila, textos, marca, raiz, esEjemplo }) {
  const conB = textos.beneficios.length > 0;
  const fila3 = textos.beneficios.map((b) => `<span>${acentoNumeros(b)}</span>`).join(`<b style="color:var(--principal);margin:0 .5em">+</b>`);
  return `<div class="fondo"></div>
<div class="ajedrez sombra" style="top:0;height:70px;--c:35px"></div>
${ejemplo(esEjemplo, 40, 14, 22)}
<div class="abs marca" style="${caja(80, 95, 1100, 80)}">${marcaHTML(marca, raiz, 62)}</div>
${textos.etiqueta ? `<div class="abs" style="left:80px;top:188px"><span class="etiqueta" style="font-size:36px">${esc(textos.etiqueta)}</span></div>` : ""}
<div class="abs ajuste titular" style="${caja(70, 245, 1150, 350)};text-align:left"><div style="font-size:200px;text-align:left">${resaltar(textos.titular)}</div></div>
<div class="abs panel sombra" style="${caja(80, 620, 1120, 190)};--ch:36px">
  <div class="abs ajuste bajada" style="${caja(50, 25, 1020, 140)}"><div style="font-size:58px">${resaltar(textos.bajada)}</div></div>
</div>
${conB ? `<div class="abs panel" style="${caja(80, 835, 1120, 105)};--ch:24px">
  <div class="abs ajuste" style="${caja(40, 15, 1040, 75)};color:var(--claro)"><div style="font-size:36px;font-weight:800;white-space:nowrap">${fila3}</div></div></div>` : ""}
${sello(fila, 1300, 140, 540, 1.15)}
<div class="abs ajuste cta" style="${caja(1300, 760, 540, 100)}"><div style="font-size:44px">${esc(textos.cta)}</div></div>
${fila.vigencia ? `<div class="abs vigencia" style="${caja(1280, 880, 580, 34)};font-size:26px">${esc(fila.vigencia)}</div>` : ""}
${pie(marca, 1000, 80, 1920, 26, true)}`;
}

function a4({ fila, textos, marca, raiz, esEjemplo }) {
  const conB = textos.beneficios.length > 0;
  return `<div class="fondo"></div>
<div class="ajedrez sombra" style="top:0;height:56px;--c:28px"></div>
${ejemplo(esEjemplo, 22, 16, 13)}
<div class="abs marca" style="${caja(0, 72, 794, 60)};justify-content:center">${marcaHTML(marca, raiz, 50)}</div>
${textos.etiqueta ? `<div class="abs" style="left:0;top:142px;width:794px;text-align:center"><span class="etiqueta" style="font-size:24px">${esc(textos.etiqueta)}</span></div>` : ""}
<div class="abs ajuste titular" style="${caja(36, 185, 722, 290)}"><div style="font-size:140px">${resaltar(textos.titular)}</div></div>
<div class="abs panel sombra" style="${caja(44, 495, 706, 160)};--ch:28px">
  <div class="abs ajuste bajada" style="${caja(36, 20, 634, 120)}"><div style="font-size:42px">${resaltar(textos.bajada)}</div></div>
</div>
${conB ? `<div class="abs panel" style="${caja(44, 690, 420, 235)};--ch:24px">
  <div class="abs ajuste" style="${caja(28, 20, 364, 195)}">${beneficiosHTML(textos, 28)}</div></div>` : ""}
${sello(fila, conB ? 470 : 262, 672, 272, 0.62)}
<div class="abs ajuste cta" style="${caja(97, 958, 600, 62)}"><div style="font-size:32px">${esc(textos.cta)}</div></div>
${fila.vigencia ? `<div class="abs vigencia" style="${caja(30, 1030, 734, 22)};font-size:16px">${esc(fila.vigencia)}</div>` : ""}
${pie(marca, 1067, 56, 794, 15)}`;
}

const CONSTRUCTORES = { historia, post, pantalla, a4 };

export function htmlPieza(formato, datos) {
  const fmt = FORMATOS[formato];
  if (!fmt) throw new Error(`Formato desconocido: ${formato}. Opciones: ${Object.keys(FORMATOS).join(", ")}`);
  return pagina(datos.marca, fmt, datos.raiz, CONSTRUCTORES[formato](datos));
}

export function htmlLista({ productos, marca, raiz, esEjemplo, fecha }) {
  const filas = productos
    .filter((p) => aNumero(p.fila.precio) !== null)
    .map(({ fila, textos }) => {
      const antes = aNumero(fila.precio_anterior) ? `<div class="ant">${esc(formatearPrecio(fila.precio_anterior))}</div>` : "";
      return `<div class="fila">
  <div class="izq"><div class="nom">${esc(fila.nombre)}</div>${textos.bajada ? `<div class="det">${esc(sinAsteriscos(textos.bajada))}</div>` : ""}</div>
  <div class="der">${antes}<div class="pre">${esc(formatearPrecio(fila.precio))}</div>${fila.unidad ? `<div class="uni">${esc(fila.unidad)}</div>` : ""}</div>
</div>`;
    })
    .join("");
  const cuerpo = `<div class="fondo"></div>
<div class="ajedrez sombra" style="top:0;height:44px;--c:22px"></div>
${ejemplo(esEjemplo, 22, 10, 13)}
<div class="abs marca" style="${caja(0, 62, 794, 56)};justify-content:center">${marcaHTML(marca, raiz, 46)}</div>
<div class="abs ajuste titular" style="${caja(40, 125, 714, 90)}"><div style="font-size:78px">LISTA DE <em>PRECIOS</em></div></div>
<div class="abs panel sombra" style="${caja(44, 230, 706, 790)};--ch:30px">
  <div class="abs ajuste lista" style="${caja(36, 24, 634, 742)};align-items:flex-start"><div style="font-size:48px">${filas}</div></div>
</div>
<div class="abs vigencia" style="${caja(30, 1032, 734, 22)};font-size:14px">PRECIOS VIGENTES AL ${esc(fecha)}</div>
${pie(marca, 1067, 56, 794, 15)}`;
  return pagina(marca, LISTA, raiz, cuerpo);
}
