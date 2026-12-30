---
name: clima-mexico
description: Consulta el clima actual y el pronóstico (hasta 16 días) de cualquier ciudad de México con Open-Meteo, sin API key. Usar cuando el usuario pregunte por el clima, tiempo, temperatura, lluvia, viento o pronóstico en México; si no indica ciudad, da el de Ciudad de México. P. ej. "¿qué clima hace?", "¿va a llover mañana en Puebla?", "weather in Monterrey".
argument-hint: "[ciudad[, estado]] [días]"
allowed-tools: Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/clima.py *)
---

# Clima en México

Ejecuta el script (Python 3, sin dependencias):

```bash
python3 ${CLAUDE_SKILL_DIR}/scripts/clima.py "Mérida, Yucatán" --dias 3
```

- **Ciudad**: opcional. Si el usuario no indica una en su petición, ejecuta el
  script sin ciudad: da el clima de Ciudad de México. No preguntes cuál quiere.
- **Estado**: agrégalo tras una coma cuando el nombre sea ambiguo.
- `--dias N`: días de pronóstico, de 1 a 16 (3 por defecto). El primero es hoy,
  así que "mañana" requiere al menos 2.
- `--json`: datos completos para procesarlos.

## Respuesta

Contesta en el idioma del usuario, primero lo que preguntó y luego los datos
relevantes. Menciona ciudad y estado, para que se note si se eligió el lugar
equivocado. Si la salida lista otras coincidencias y hay duda real, pregunta cuál.

Si el script falla, comunica el error; nunca inventes datos del clima. Para
alertas oficiales (huracanes, frentes fríos), remite al Servicio Meteorológico
Nacional: https://smn.conagua.gob.mx
