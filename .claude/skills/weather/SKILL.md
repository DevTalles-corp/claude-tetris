---
name: weather
description: Obtiene el clima actual y el pronóstico para una ciudad o coordenadas usando la API gratuita de Open-Meteo (sin API key). Úsala cuando el usuario pida el clima, el tiempo, la temperatura, el pronóstico o condiciones meteorológicas de un lugar.
---

# Weather

Obtiene información del clima de forma local, sin necesidad de API key ni registro, usando la API pública y gratuita de [Open-Meteo](https://open-meteo.com).

## Cuándo usarla

Cuando el usuario pida:
- El clima o "el tiempo" actual de un lugar.
- La temperatura, humedad, viento o condiciones de hoy.
- El pronóstico de los próximos días.

## Cómo usarla

Ejecuta el script `weather.js` con Node. Si no pasas ningún argumento, usa la ubicación por defecto (**Arboleda, Nariño** — cabecera Berruecos):

```bash
# Ubicación por defecto (Arboleda, Nariño)
node .claude/skills/weather/weather.js

# Otra ciudad
node .claude/skills/weather/weather.js "Quito"
```

La ubicación por defecto está definida en la constante `DEFAULT_CITY` al inicio de `weather.js`.

Opciones:
- `--days N` → incluye el pronóstico de los próximos `N` días (por defecto solo muestra el clima actual).
- `--lat LAT --lon LON` → usa coordenadas directamente en lugar de buscar por nombre.

Ejemplos:

```bash
# Clima actual de Madrid
node .claude/skills/weather/weather.js "Madrid"

# Clima actual + pronóstico de 3 días
node .claude/skills/weather/weather.js "Bogotá" --days 3

# Por coordenadas
node .claude/skills/weather/weather.js --lat -0.18 --lon -78.47
```

## Notas

- Requiere Node.js 18+ (usa `fetch` nativo) y conexión a internet (la API es remota, pero no exige clave ni cuenta).
- El script no tiene dependencias: solo usa APIs nativas de Node, nada que instalar.
- Si la ciudad no se encuentra, el script lo indica y sugiere probar con `--lat/--lon`.
- Presenta el resultado al usuario en español, de forma clara y breve.
