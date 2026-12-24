---
name: clima-local
description: Obtiene el clima actual y el pronóstico de Ciudad del Carmen, Campeche (o de otra ciudad indicada) usando wttr.in, sin API key. Úsala cuando el usuario pregunte por el clima, la temperatura, si va a llover o el pronóstico, o invoque /clima-local.
argument-hint: "[ciudad opcional]"
allowed-tools: Bash(curl *)
---

# Clima local

Consulta el clima con [wttr.in](https://wttr.in). No requiere API key ni instalación; solo `curl`.

## Pasos

1. Determina la ubicación:
   - Si el usuario pasó una ciudad (`$ARGUMENTS`), úsala. Reemplaza los espacios por `+` (ej. `Ciudad+de+Mexico`).
   - Si no, usa por defecto la ciudad del usuario: `Ciudad+del+Carmen,Campeche,Mexico`.

2. Obtén los datos en JSON (idioma español):

   ```bash
   curl -s --max-time 10 "https://wttr.in/<UBICACION>?format=j1&lang=es"
   ```

   Por defecto: `https://wttr.in/Ciudad+del+Carmen,Campeche,Mexico?format=j1&lang=es`.

3. Si solo se necesita un resumen rápido de una línea, usa:

   ```bash
   curl -s --max-time 10 "https://wttr.in/<UBICACION>?format=%l:+%c+%t+(sensación+%f),+humedad+%h,+viento+%w&lang=es"
   ```

4. Extrae del JSON los campos relevantes:
   - `nearest_area[0].areaName[0].value` y `country[0].value`: lugar detectado.
   - `current_condition[0]`: `temp_C`, `FeelsLikeC`, `humidity`, `windspeedKmph`, `winddir16Point`, `lang_es[0].value` (o `weatherDesc[0].value`), `precipMM`, `uvIndex`.
   - `weather[0..2]`: `date`, `mintempC`, `maxtempC`, y `hourly[*].chanceofrain` para la probabilidad de lluvia.

## Formato de respuesta

Responde siempre en español, de forma breve:

```
📍 <Ciudad, País>
Ahora: <descripción>, <temp>°C (sensación <f>°C), humedad <h>%, viento <v> km/h <dir>
Hoy: mín <x>°C / máx <y>°C, prob. de lluvia <p>%
Mañana: mín <x>°C / máx <y>°C, <descripción>
```

Añade una recomendación corta solo si es útil (paraguas, protector solar, abrigo).

## Notas y errores

- Verifica que `nearest_area` corresponda a Ciudad del Carmen; si wttr.in devuelve otra localidad cercana, menciónalo.
- Si `curl` falla, expira o devuelve algo que no es JSON, informa que no se pudo obtener el clima y sugiere reintentar o indicar la ciudad manualmente. No inventes datos.
- Temperaturas en °C y viento en km/h.
