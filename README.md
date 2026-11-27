# Portfolio IA · Alejandro Lucero

Soporte técnico IT con IA · Buenos Aires, Argentina · [LinkedIn](https://www.linkedin.com/in/alejandro-lucero-u03/)

Dos herramientas con IA para problemas que veo todos los días en mi trabajo en un local de simuladores de carreras: hacer carteles cada vez que cambia un precio y contestar las mismas consultas de clientes una y otra vez. Las dos funcionan de punta a punta, tienen controles para que la IA no invente datos y se pueden probar en una PC.

| Proyecto | Qué hace | Qué muestra |
|---|---|---|
| [**Asistente de consultas con IA**](asistente-ia/) | Chat de atención para un negocio: responde con los datos del local, toma pedidos de reserva y pasa a una persona lo que no debe resolver un bot. Incluye una bandeja para el equipo y un set de 26 casos de prueba. | Atención al cliente con IA, derivación a una persona, resistencia a manipulación, **evaluación con casos de prueba** (v1: 25/26 → v2: 26/26 tras corregir un falso positivo del control) |
| [**Carteles IA**](carteles-ia/) | De un CSV con productos y precios saca carteles para imprimir, pantallas y redes, con los textos escritos por la IA. | Automatización de un proceso real, prompts con salida estructurada, controles sobre lo que escribe la IA, revisión humana antes de publicar (21 piezas en ~14 s) |

<p>
  <a href="asistente-ia/"><img src="asistente-ia/docs/chat.png" alt="Asistente de consultas" height="380"></a>
  <a href="carteles-ia/"><img src="carteles-ia/docs/cumple-historia.png" alt="Cartel generado" height="380"></a>
  <a href="carteles-ia/"><img src="carteles-ia/docs/lista-precios.png" alt="Lista de precios generada" height="380"></a>
</p>

## Cómo los hice

Los desarrollé con **Claude Code** (programación asistida por IA). Las ideas salen de problemas reales de mi trabajo. Yo decidí qué tenía que hacer cada herramienta y qué no podía hacer nunca (inventar precios, confirmar reservas), probé los resultados y pedí correcciones. El código lo escribió Claude.

El negocio de las demos ("Pista 9") y todos sus datos son **ficticios**.

## Lo que tienen en común

- **La IA solo usa los datos que le doy:** precios, horarios y condiciones salen de archivos, nunca de lo que el modelo "cree".
- **Controles sin IA:** código que revisa cada respuesta antes de mostrarla. Si aparece un número que no está en los datos, o se intenta confirmar una reserva, la respuesta se frena.
- **Salida con formato fijo:** Claude responde un JSON validado contra un esquema, así el resto del sistema siempre recibe los mismos campos.
- **Una persona en el circuito:** la galería de carteles para revisar antes de imprimir y la bandeja del equipo para lo que el asistente deriva.
- **Medido, no estimado:** tiempos, tokens y resultados de las pruebas quedan registrados en cada corrida.
- **Sin clave de API:** corren con el plan mensual de Claude, a través de Claude Code (`claude -p`). Carteles IA también funciona con la API de Anthropic.

---

**English.** Two small, end-to-end AI tools built around problems I see at my job at a sim-racing venue.

- **AI customer-support assistant** for a fictitious business. It answers only from the business data, hands off to a human when it should, and resists prompt injection. It comes with a staff inbox and a 26-case evaluation set. Run v1 scored 25/26: the failure was a false positive in my own guardrail. After the fix, v2 scored 26/26.
- **Carteles IA** turns a price spreadsheet into print, in-store-screen and social-media signage, with AI-written copy and deterministic checks.

Both were built with Claude Code (AI-assisted development). I defined what each tool must and must never do, tested the results and directed the fixes; Claude wrote the code. Stack: Node.js, Claude (structured outputs), Playwright.
