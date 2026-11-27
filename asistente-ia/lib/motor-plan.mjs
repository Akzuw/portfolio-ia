// Motor "plan": usa Claude a través de Claude Code (claude -p) con la sesión del plan
// mensual de Claude, sin clave de API. Cada pedido cuenta dentro del uso del plan.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, delimiter } from "node:path";

// Busca el ejecutable: CLAUDE_BIN, luego "claude" en el PATH, luego el que trae la app de escritorio.
export function buscarClaude() {
  if (process.env.CLAUDE_BIN && existsSync(process.env.CLAUDE_BIN)) return process.env.CLAUDE_BIN;
  const nombres = process.platform === "win32" ? ["claude.exe", "claude.cmd"] : ["claude"];
  for (const dir of (process.env.PATH || "").split(delimiter)) {
    for (const n of nombres) if (dir && existsSync(join(dir, n))) return join(dir, n);
  }
  const base = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "Claude-Data") : null;
  if (base && existsSync(base)) {
    const candidatos = [];
    for (const app of readdirSync(base)) {
      const cc = join(base, app, "claude-code");
      if (!existsSync(cc)) continue;
      for (const ver of readdirSync(cc)) {
        const dv = join(cc, ver);
        if (!statSync(dv).isDirectory()) continue;
        for (const h of readdirSync(dv)) {
          const exe = join(dv, h, "claude.exe");
          if (existsSync(exe)) candidatos.push(exe);
        }
      }
    }
    candidatos.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (candidatos[0]) return candidatos[0];
  }
  return null;
}

// Un pedido sin herramientas, sin MCP y sin historial: solo el prompt, el esquema y la respuesta.
export function pedirAlPlan({ binario, sistema, mensaje, esquema, modelo, esfuerzo = "low", timeoutMs = 120000 }) {
  const args = [
    "-p",
    "--system-prompt", sistema,
    "--tools", "",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--setting-sources", "",
    "--effort", esfuerzo,
    "--json-schema", JSON.stringify(esquema),
    "--output-format", "json",
  ];
  if (modelo) args.push("--model", modelo);
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(binario, args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let salida = "";
    let errores = "";
    const reloj = setTimeout(() => { hijo.kill(); rechazar(new Error("Claude Code no respondió a tiempo")); }, timeoutMs);
    hijo.stdout.on("data", (d) => (salida += d));
    hijo.stderr.on("data", (d) => (errores += d));
    hijo.on("error", (e) => { clearTimeout(reloj); rechazar(e); });
    hijo.on("close", (codigo) => {
      clearTimeout(reloj);
      let r;
      try { r = JSON.parse(salida); } catch {
        return rechazar(new Error(`respuesta ilegible de Claude Code (código ${codigo}): ${(errores || salida).slice(0, 300)}`));
      }
      if (r.is_error || !r.structured_output) {
        return rechazar(new Error(`Claude Code devolvió un error: ${String(r.result || r.subtype || "sin detalle").slice(0, 300)}`));
      }
      resolver({
        datos: r.structured_output,
        modelo_usado: Object.keys(r.modelUsage || {})[0] ?? null,
        tokens: {
          entrada: (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0),
          salida: r.usage?.output_tokens ?? 0,
        },
        costo_equivalente_usd: r.total_cost_usd ?? null,
      });
    });
    hijo.stdin.end(mensaje);
  });
}
