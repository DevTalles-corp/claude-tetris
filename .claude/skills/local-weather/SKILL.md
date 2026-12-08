---
name: local-weather
description: Get the current temperature, feels-like temperature and sky conditions for a city. Trigger: user asks for the weather, temperature or climate locally or for a city. Defaults to Nueva Esparta, Venezuela.
---

# Local Weather

Fetch current weather for a city and report it briefly in the user's language.

## Inputs

- City: taken from the user's request. If none is given, use `Nueva+Esparta,Venezuela` (report it as "Nueva Esparta").

## Steps

1. Fetch fresh data with curl (avoids the WebFetch 15-minute cache):

   ```bash
   curl -s "https://wttr.in/<City>?format=j1"
   ```

   URL-encode spaces as `+` (for example `New+York`).

   The service sometimes returns an empty or non-JSON body. Retry once before reporting a failure.

2. Read these fields from `current_condition[0]`:
   - `temp_C`: temperature
   - `FeelsLikeC`: feels-like temperature
   - `weatherDesc[0].value`: sky conditions
   - `humidity`, `windspeedKmph`, `winddir16Point`: optional extras
   - `localObsDateTime`: observation time

3. Report in a short form, in the language the user is writing in:

   ```
   <City>: <temp_C> °C (feels like <FeelsLikeC> °C), <conditions>.
   ```

   Add humidity and wind only if the user asked for details.

## Rules

- The data source updates on its own schedule, so repeated calls may return the same observation. Mention `localObsDateTime` when the value looks unchanged.
- If curl fails or returns no `current_condition`, say so plainly. Do not invent values.
- Read-only: never write files or change configuration.
