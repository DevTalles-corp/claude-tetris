#!/usr/bin/env node
/*
 * Obtiene el clima usando la API gratuita de Open-Meteo (sin API key).
 *
 * Uso:
 *   node weather.js "Ciudad" [--days N]
 *   node weather.js --lat LAT --lon LON [--days N]
 */

// Ubicación por defecto cuando no se indica ciudad ni coordenadas.
const DEFAULT_CITY = "Arboleda, Nariño"; // Arboleda (cabecera: Berruecos), Nariño, Colombia

const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// Códigos WMO -> descripción en español
const WMO = {
  0: "Despejado", 1: "Mayormente despejado", 2: "Parcialmente nublado", 3: "Nublado",
  45: "Niebla", 48: "Niebla con escarcha",
  51: "Llovizna ligera", 53: "Llovizna moderada", 55: "Llovizna densa",
  56: "Llovizna helada ligera", 57: "Llovizna helada densa",
  61: "Lluvia ligera", 63: "Lluvia moderada", 65: "Lluvia fuerte",
  66: "Lluvia helada ligera", 67: "Lluvia helada fuerte",
  71: "Nevada ligera", 73: "Nevada moderada", 75: "Nevada fuerte", 77: "Granos de nieve",
  80: "Chubascos ligeros", 81: "Chubascos moderados", 82: "Chubascos violentos",
  85: "Chubascos de nieve ligeros", 86: "Chubascos de nieve fuertes",
  95: "Tormenta", 96: "Tormenta con granizo ligero", 99: "Tormenta con granizo fuerte",
};

const desc = (code) => WMO[code] ?? `Código ${code}`;

async function fetchJSON(url, params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${url}?${qs}`, { headers: { "User-Agent": "weather-skill/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} al consultar ${url}`);
  return res.json();
}

async function geocode(city) {
  const data = await fetchJSON(GEOCODE_URL, { name: city, count: 1, language: "es", format: "json" });
  const r = data.results?.[0];
  if (!r) return null;
  const label = [r.name, r.admin1, r.country].filter(Boolean).join(", ");
  return { lat: r.latitude, lon: r.longitude, label };
}

async function getWeather(lat, lon, days) {
  const params = {
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
    timezone: "auto",
  };
  if (days > 0) {
    params.daily = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max";
    params.forecast_days = Math.min(days, 16);
  }
  return fetchJSON(FORECAST_URL, params);
}

function parseArgs(argv) {
  const out = { city: null, lat: null, lon: null, days: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--days") out.days = parseInt(argv[++i], 10) || 0;
    else if (a === "--lat") out.lat = parseFloat(argv[++i]);
    else if (a === "--lon") out.lon = parseFloat(argv[++i]);
    else if (!a.startsWith("--") && out.city === null) out.city = a;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let lat, lon, label;

  if (args.lat !== null && args.lon !== null && !Number.isNaN(args.lat) && !Number.isNaN(args.lon)) {
    lat = args.lat; lon = args.lon; label = `${args.lat}, ${args.lon}`;
  } else if (args.city) {
    const loc = await geocode(args.city);
    if (!loc) {
      console.error(`No se encontró la ciudad '${args.city}'. Prueba con --lat y --lon.`);
      process.exit(1);
    }
    ({ lat, lon, label } = loc);
  } else {
    const loc = await geocode(DEFAULT_CITY);
    if (!loc) {
      console.error(`No se encontró la ubicación por defecto '${DEFAULT_CITY}'.`);
      process.exit(1);
    }
    ({ lat, lon, label } = loc);
  }

  const data = await getWeather(lat, lon, args.days);
  const cur = data.current ?? {};
  const u = data.current_units ?? {};

  console.log(`Clima en ${label}`);
  console.log("-".repeat(label.length + 10));
  console.log(`Estado:       ${desc(cur.weather_code)}`);
  console.log(`Temperatura:  ${cur.temperature_2m}${u.temperature_2m ?? "°C"} (sensación ${cur.apparent_temperature}${u.apparent_temperature ?? "°C"})`);
  console.log(`Humedad:      ${cur.relative_humidity_2m}${u.relative_humidity_2m ?? "%"}`);
  console.log(`Viento:       ${cur.wind_speed_10m} ${u.wind_speed_10m ?? "km/h"}`);

  const d = data.daily;
  if (d) {
    console.log("\nPronóstico:");
    d.time.forEach((day, i) => {
      console.log(`  ${day}: ${desc(d.weather_code[i])}, min ${d.temperature_2m_min[i]}° / max ${d.temperature_2m_max[i]}°, prob. lluvia ${d.precipitation_probability_max[i]}%`);
    });
  }
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
