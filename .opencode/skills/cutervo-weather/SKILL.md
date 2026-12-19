---
name: Cutervo Weather
description: Get the current weather temperature in Cutervo, Cajamarca, Peru. Use when the user asks for the temperature, weather, or climate in Cutervo (Cajamarca).
---

# Cutervo Weather

Report the current weather in Cutervo, Cajamarca, Peru, focusing on the temperature.

## Location

- City: Cutervo, Provincia de Cutervo, Departamento de Cajamarca, Perú
- Latitude: -6.36667
- Longitude: -78.85
- Timezone: America/Lima
- Elevation: ~2881 m

## How to get the data

Fetch live weather data using the Open-Meteo API (no API key required). Prefer the `webfetch` tool, or `curl` via shell if needed.

### Primary source (Open-Meteo)

URL:

```
https://api.open-meteo.com/v1/forecast?latitude=-6.36667&longitude=-78.85&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=America%2FLima
```

From the JSON response, read:
- `current.temperature_2m` and `current_units.temperature_2m` (current temperature)
- `current.apparent_temperature` (feels like)
- `current.relative_humidity_2m` (humidity %)
- `current.wind_speed_10m` (wind speed)
- `current.time` (observation time, local time)

### Fallback (wttr.in)

If Open-Meteo is unavailable, fetch:

```
https://wttr.in/Cutervo?format=j1
```

Read `current_condition[0].temp_C` (°C) and `FeelsLikeC`.

## Response format

- Lead with the current temperature in Cutervo (Cajamarca) in °C (and °F if helpful: °F = °C × 9/5 + 32).
- Mention the local observation time.
- Include "feels like", humidity, and a short condition summary when available.
- Keep the answer concise and factual. Do not guess; if the fetch fails, report the error clearly.
- Reply in the same language the user used.

## Weather code (Open-Meteo)

Map `weather_code` to a short description when possible:
- 0: clear sky
- 1-3: mainly clear / partly cloudy / overcast
- 45, 48: fog
- 51-55: drizzle
- 61-65: rain
- 71-75: snow
- 80-82: rain showers
- 95-99: thunderstorm
