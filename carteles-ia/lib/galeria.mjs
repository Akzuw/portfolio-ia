// Página index.html para revisar todo lo generado y copiar los textos para redes.
import { FORMATOS } from "./plantillas.mjs";
import { formatearPrecio } from "./csv.mjs";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function htmlGaleria({ marca, productos, formatos, informe, esEjemplo }) {
  const tarjetas = productos
    .map((p) => {
      const imgs = formatos
        .map((f) => `<a href="png/${p.fila.id}-${f}.png" target="_blank" title="${esc(FORMATOS[f].nombre)}">
          <img src="png/${p.fila.id}-${f}.png" alt="${esc(FORMATOS[f].nombre)}" class="f-${f}"><span>${esc(f)}</span></a>`)
        .join("");
      const redes = `${p.textos.texto_redes}\n\n${p.textos.hashtags.join(" ")}`;
      return `<article>
  <header><h2>${esc(p.fila.nombre)}</h2><span class="precio">${esc(formatearPrecio(p.fila.precio))}</span>
    <span class="origen">${p.origen === "ia" ? `IA · ${esc(p.modelo_usado || "")}` : "sin IA"}</span></header>
  ${p.alertas.length ? `<ul class="alertas">${p.alertas.map((a) => `<li>⚠ ${esc(a)}</li>`).join("")}</ul>` : `<p class="ok">✓ Controles automáticos sin alertas</p>`}
  <div class="piezas">${imgs}</div>
  ${formatos.includes("a4") ? `<p class="pdf"><a href="pdf/${p.fila.id}-a4.pdf" target="_blank">Abrir PDF A4 para imprimir</a></p>` : ""}
  <div class="redes"><pre>${esc(redes)}</pre><button data-texto="${esc(redes)}">Copiar texto para redes</button></div>
</article>`;
    })
    .join("\n");

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Carteles · ${esc(marca.nombre)}</title>
<style>
:root{--p:${marca.colores.principal}}
*{box-sizing:border-box}body{margin:0;font-family:Segoe UI,system-ui,sans-serif;background:#15161a;color:#eee}
main{max-width:1200px;margin:0 auto;padding:24px 16px 60px}
h1{margin:0 0 4px}.sub{color:#aaa;margin:0 0 20px}
.resumen{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:24px}
.resumen div{background:#22242b;border-radius:10px;padding:10px 14px}.resumen b{display:block;font-size:22px;color:var(--p)}
.aviso{background:#FFE14D;color:#111;padding:10px 14px;border-radius:8px;margin-bottom:20px;font-weight:600}
article{background:#1d1f25;border-radius:14px;padding:18px;margin-bottom:22px}
article header{display:flex;flex-wrap:wrap;align-items:baseline;gap:12px}
h2{margin:0;font-size:20px}.precio{color:var(--p);font-weight:700}.origen{color:#888;font-size:13px}
.alertas{background:#3a2a10;color:#ffcf7a;border-radius:8px;padding:8px 8px 8px 28px;font-size:14px}
.ok{color:#7bd88f;font-size:14px}
.piezas{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;margin:12px 0}
.piezas a{display:flex;flex-direction:column;align-items:center;gap:4px;color:#aaa;text-decoration:none;font-size:12px}
.piezas img{height:240px;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.piezas img.f-pantalla{height:150px}
.pdf a{color:var(--p)}
.redes{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start}
.redes pre{flex:1;min-width:260px;white-space:pre-wrap;background:#121317;padding:10px;border-radius:8px;margin:0;font-family:inherit;font-size:14px}
button{background:var(--p);color:#fff;border:0;border-radius:8px;padding:9px 14px;font-weight:600;cursor:pointer}
</style></head><body><main>
<h1>Carteles · ${esc(marca.nombre)}</h1>
<p class="sub">Generado el ${esc(informe.fecha_legible)} · datos: ${esc(informe.datos)}</p>
${esEjemplo ? `<div class="aviso">Estos carteles usan datos de ejemplo: los precios no son reales.</div>` : ""}
<div class="resumen">
  <div><b>${informe.productos}</b>productos</div>
  <div><b>${informe.piezas}</b>piezas generadas</div>
  <div><b>${informe.segundos_total.toFixed(1)} s</b>tiempo total</div>
  <div><b>${informe.segundos_textos.toFixed(1)} s</b>textos (${esc(informe.modo_textos)})</div>
  <div><b>${informe.segundos_render.toFixed(1)} s</b>diseño y exportación</div>
  <div><b>${informe.alertas}</b>alertas para revisar</div>
</div>
${tarjetas}
${informe.piezas_extra.includes("lista") ? `<article><header><h2>Lista de precios</h2></header>
<div class="piezas"><a href="png/lista-precios.png" target="_blank"><img src="png/lista-precios.png" alt="Lista de precios"><span>lista A4</span></a></div>
<p class="pdf"><a href="pdf/lista-precios.pdf" target="_blank">Abrir PDF para imprimir</a></p></article>` : ""}
</main>
<script>
document.querySelectorAll('button[data-texto]').forEach(function(b){
  b.addEventListener('click',function(){
    navigator.clipboard.writeText(b.dataset.texto).then(function(){ b.textContent='¡Copiado!'; setTimeout(function(){ b.textContent='Copiar texto para redes'; },1500); });
  });
});
</script></body></html>`;
}
