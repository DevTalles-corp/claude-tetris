---
name: clima
description: Consulta el clima actual y el pronóstico de los próximos días para una ciudad (por defecto Madrid, España) o para la ubicación actual del usuario (detectada por IP). Úsala cuando el usuario pregunte por el clima, el tiempo, la temperatura, si va a llover, o invoque /clima.
argument-hint: "[ciudad[, país]] [días]"
allowed-tools: PowerShell, Bash
---

# Clima

Obtiene el clima con la API pública de [Open-Meteo](https://open-meteo.com/) (gratuita, sin API key).

## Cómo usarla

1. Interpreta los argumentos (`$ARGUMENTS`) o la pregunta del usuario:
   - **Ciudad**: opcional. Puede incluir país o región tras una coma (`"Guadalajara, Mexico"`) para desambiguar.
     **Si no se indica, usa siempre "Madrid, España"** (es el valor por defecto del script).
   - **Días**: opcional, de 1 a 7 (por defecto 3).
2. Ejecuta el script con PowerShell:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File ".claude/skills/clima/scripts/clima.ps1" -Ciudad "<ciudad>" -Dias <n>
   ```

   Omite `-Ciudad` para usar Madrid, España. Solo si el usuario pide expresamente su ubicación
   actual ("aquí", "donde estoy", "por IP"), añade `-PorIP` para detectarla por IP.
3. Responde en español con un resumen breve: condición actual, temperatura (y sensación térmica),
   y el pronóstico de los días pedidos. Añade una recomendación corta si es útil (paraguas, abrigo, etc.).

## Notas

- Si la ciudad es ambigua (p. ej. "Santiago"), menciona qué ubicación se usó y sugiere añadir el país.
- La detección por IP es aproximada (nivel ciudad) y puede fallar con VPN; si el resultado parece incorrecto, pide la ciudad al usuario.
- Si no hay conexión o la API falla, informa el error tal cual en lugar de inventar datos.
