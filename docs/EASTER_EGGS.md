# Easter eggs

## v5.0.0 — La moneda del mínimo

- **Cuándo aparece:** cuando un producto marca un *Nuevo mínimo* (más barato que cualquier precio que
  viste antes), su etiqueta muestra una monedita dorada que gira dos veces y un brillo que cruza la
  etiqueta una vez. Si le dejás el mouse encima a la moneda dice "¡Cazado!".
- **Dónde está:** `easterCoin()` en `src/ahorroUI.js` y las clases `.ca-coin` / `.ca-shine` en `styles.css`.
- **Cómo se apaga:** en la consola de la página de Coto (F12), con la extensión elegida en el selector
  de contexto: `chrome.storage.local.set({ eeOff: true })`. Para volver a prenderla: `{ eeOff: false }`.
  También respeta "reducir movimiento" del sistema (no anima).
