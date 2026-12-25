---
name: clima
description: Obtiene el clima actual y el pronóstico de los próximos días para la ubicación local del usuario (o una ciudad que indique). Úsala cuando pregunte por el clima, la temperatura, si lloverá o el pronóstico.
argument-hint: "[ciudad opcional]"
allowed-tools: Bash(curl:*)
---

# Clima local

Consulta el clima sin API key usando [wttr.in](https://wttr.in) (formato JSON), y responde en español.

## Pasos

1. Determina la ubicación:
   - Si el usuario pasó una ciudad en `$ARGUMENTS`, úsala (reemplaza espacios por `+`).
   - Si no, déjala vacía: wttr.in estima la ubicación a partir de la IP.
   - No envíes datos personales del usuario (nombre, email, proyecto) en la petición.

2. Ejecuta:

   ```bash
   curl -s --max-time 15 "https://wttr.in/<CIUDAD>?format=j1&lang=es"
   ```

3. Del JSON, extrae:
   - `nearest_area[0]`: `areaName[0].value` y `country[0].value` (confirma la ubicación detectada).
   - `current_condition[0]`: `temp_C`, `FeelsLikeC`, `humidity`, `windspeedKmph`, `winddir16Point`, `precipMM`, `lang_es[0].value` (o `weatherDesc[0].value`).
   - `weather[0..2]`: `date`, `mintempC`, `maxtempC`, y `hourly[*].chanceofrain` (usa el máximo como probabilidad de lluvia).

4. Responde breve, en este formato:

   ```
   📍 <Ciudad, País>
   Ahora: <temp>°C (sensación <x>°C), <descripción>
   Humedad <h>% · Viento <v> km/h <dir> · Precip. <p> mm

   Próximos días:
   - <fecha>: <min>°C – <max>°C, lluvia <p>%
   ```

   Añade una línea de recomendación práctica solo si aplica (paraguas, abrigo, etc.).

## Fallos

- Si `curl` falla, da timeout o devuelve algo que no es JSON, dilo claramente e indica que no hay conexión o que el servicio no respondió. No inventes datos.
- Si la ubicación detectada por IP parece incorrecta, avisa al usuario y sugiere `/clima <ciudad>`.
- Fallback opcional (necesita coordenadas): `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`
