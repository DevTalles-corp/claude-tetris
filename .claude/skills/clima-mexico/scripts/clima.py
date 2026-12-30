#!/usr/bin/env python3
"""Current weather and forecast for Mexican cities, using Open-Meteo (no API key)."""
import argparse
import json
import sys
import unicodedata
from datetime import date
from urllib.parse import urlencode
from urllib.request import urlopen

DEFAULT_CITY = "Ciudad de México"
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]
ALIASES = {"cdmx": DEFAULT_CITY, "df": DEFAULT_CITY, "edomex": "México"}

# WMO weather interpretation codes
CONDITIONS = {
    0: "Despejado", 1: "Mayormente despejado", 2: "Parcialmente nublado", 3: "Nublado",
    45: "Niebla", 48: "Niebla con escarcha",
    51: "Llovizna ligera", 53: "Llovizna", 55: "Llovizna intensa",
    56: "Llovizna helada ligera", 57: "Llovizna helada",
    61: "Lluvia ligera", 63: "Lluvia", 65: "Lluvia fuerte",
    66: "Lluvia helada ligera", 67: "Lluvia helada",
    71: "Nevada ligera", 73: "Nevada", 75: "Nevada fuerte", 77: "Granos de nieve",
    80: "Chubascos ligeros", 81: "Chubascos", 82: "Chubascos fuertes",
    85: "Chubascos de nieve ligeros", 86: "Chubascos de nieve fuertes",
    95: "Tormenta eléctrica", 96: "Tormenta con granizo ligero", 99: "Tormenta con granizo fuerte",
}


def fetch(url, params):
    with urlopen(url + "?" + urlencode(params), timeout=15) as response:
        return json.load(response)


def normalize(text):
    decomposed = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in decomposed if not unicodedata.combining(c)).strip()


def expand(text):
    return ALIASES.get(normalize(text).replace(".", ""), text.strip())


def find_places(query):
    city, _, state = query.partition(",")
    data = fetch(GEOCODING_URL, {
        "name": expand(city), "count": 100, "language": "es", "countryCode": "MX",
    })
    places = data.get("results", [])
    if state.strip():
        wanted = normalize(expand(state))
        places = [p for p in places if wanted in normalize(p.get("admin1", ""))]
    return places


def label(place):
    parts = filter(None, [place["name"], place.get("admin2"), place.get("admin1")])
    return ", ".join(dict.fromkeys(parts))  # drops repeats such as "Mérida, Mérida"


def condition(code):
    return CONDITIONS.get(code, "Código WMO {}".format(code))


def days_arg(value):
    days = int(value)
    if not 1 <= days <= 16:
        raise argparse.ArgumentTypeError("debe estar entre 1 y 16")
    return days


def main():
    parser = argparse.ArgumentParser(description="Clima en ciudades de México")
    parser.add_argument("ciudad", nargs="?", default=DEFAULT_CITY, help='"Ciudad" o "Ciudad, Estado"')
    parser.add_argument("--dias", type=days_arg, default=3, help="días de pronóstico (1-16)")
    parser.add_argument("--json", action="store_true", help="salida en JSON")
    args = parser.parse_args()

    try:
        places = find_places(args.ciudad)
        if not places:
            sys.exit("No se encontró «{}» en México.".format(args.ciudad))
        place = places[0]
        weather = fetch(FORECAST_URL, {
            "latitude": place["latitude"],
            "longitude": place["longitude"],
            "timezone": "auto",
            "forecast_days": args.dias,
            "current": "temperature_2m,apparent_temperature,relative_humidity_2m,"
                       "precipitation,weather_code,wind_speed_10m",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min,"
                     "precipitation_probability_max,precipitation_sum",
        })
    except (OSError, ValueError) as error:
        sys.exit("Error al consultar Open-Meteo: {}".format(error))

    if args.json:
        print(json.dumps({"lugar": place, "clima": weather}, ensure_ascii=False, indent=2))
        return

    now = weather["current"]
    print("{} ({}, hora local)".format(label(place), now["time"].replace("T", " ")))
    print("Ahora: {}, {} °C (sensación {} °C)".format(
        condition(now["weather_code"]), now["temperature_2m"], now["apparent_temperature"]))
    print("Humedad: {} % | Viento: {} km/h | Precipitación: {} mm".format(
        now["relative_humidity_2m"], now["wind_speed_10m"], now["precipitation"]))

    print("\nPronóstico:")
    daily = weather["daily"]
    for i, day in enumerate(daily["time"]):
        print("  {} {}: {}, {} a {} °C, prob. de lluvia {} % ({} mm)".format(
            WEEKDAYS[date.fromisoformat(day).weekday()], day, condition(daily["weather_code"][i]),
            daily["temperature_2m_min"][i], daily["temperature_2m_max"][i],
            daily["precipitation_probability_max"][i], daily["precipitation_sum"][i]))

    if len(places) > 1:
        print("\nOtras coincidencias: " + "; ".join(label(p) for p in places[1:4]))


if __name__ == "__main__":
    main()
