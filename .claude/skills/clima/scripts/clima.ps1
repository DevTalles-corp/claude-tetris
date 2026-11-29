<#
.SYNOPSIS
  Consulta el clima actual y el pronóstico usando Open-Meteo (sin API key).
.PARAMETER Ciudad
  Nombre de la ciudad (ej. "Madrid", "Bogota, Colombia"). Por defecto "Madrid, España".
.PARAMETER Dias
  Días de pronóstico (1-7). Por defecto 3.
.PARAMETER PorIP
  Ignora la ciudad y detecta la ubicación por IP.
.EXAMPLE
  powershell -File clima.ps1 -Ciudad "Ciudad de Mexico" -Dias 5
#>
param(
  [string]$Ciudad = "Madrid, España",
  [ValidateRange(1, 7)][int]$Dias = 3,
  [switch]$PorIP
)

if ($PorIP) { $Ciudad = "" }

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Get-Descripcion([int]$code) {
  switch ($code) {
    0 { 'Despejado' }
    1 { 'Mayormente despejado' }
    2 { 'Parcialmente nublado' }
    3 { 'Nublado' }
    { $_ -in 45, 48 } { 'Niebla' }
    { $_ -in 51, 53, 55 } { 'Llovizna' }
    { $_ -in 56, 57 } { 'Llovizna helada' }
    { $_ -in 61, 63, 65 } { 'Lluvia' }
    { $_ -in 66, 67 } { 'Lluvia helada' }
    { $_ -in 71, 73, 75, 77 } { 'Nieve' }
    { $_ -in 80, 81, 82 } { 'Chubascos' }
    { $_ -in 85, 86 } { 'Chubascos de nieve' }
    95 { 'Tormenta' }
    { $_ -in 96, 99 } { 'Tormenta con granizo' }
    default { "Código $code" }
  }
}

# 1. Resolver ubicación
if ($Ciudad) {
  $q = [uri]::EscapeDataString(($Ciudad -split ',')[0].Trim())
  $geo = Invoke-RestMethod "https://geocoding-api.open-meteo.com/v1/search?name=$q&count=5&language=es&format=json"
  if (-not $geo.results) { Write-Error "No se encontró la ciudad '$Ciudad'."; exit 1 }
  $lugar = $geo.results[0]
  # Si se indicó país/región tras la coma, intentar filtrar
  if ($Ciudad -match ',') {
    $filtro = ($Ciudad -split ',', 2)[1].Trim()
    $match = $geo.results | Where-Object { $_.country -like "*$filtro*" -or $_.admin1 -like "*$filtro*" } | Select-Object -First 1
    if ($match) { $lugar = $match }
  }
  $lat = $lugar.latitude; $lon = $lugar.longitude
  $nombre = (@($lugar.name, $lugar.admin1, $lugar.country) | Where-Object { $_ }) -join ', '
} else {
  $ip = Invoke-RestMethod "http://ip-api.com/json/?lang=es"
  if ($ip.status -ne 'success') { Write-Error "No se pudo detectar la ubicación por IP."; exit 1 }
  $lat = $ip.lat; $lon = $ip.lon
  $nombre = "$($ip.city), $($ip.regionName), $($ip.country) (detectado por IP)"
}

# 2. Consultar clima
$latS = ([double]$lat).ToString([cultureinfo]::InvariantCulture)
$lonS = ([double]$lon).ToString([cultureinfo]::InvariantCulture)
$url = "https://api.open-meteo.com/v1/forecast?latitude=$latS&longitude=$lonS" +
  "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
  "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
  "&timezone=auto&forecast_days=$Dias"
$w = Invoke-RestMethod $url
$c = $w.current

# 3. Mostrar
"Ubicación: $nombre"
"Hora local: $($c.time) ($($w.timezone))"
""
"Ahora: $(Get-Descripcion $c.weather_code)"
"  Temperatura: $($c.temperature_2m) °C (sensación $($c.apparent_temperature) °C)"
"  Humedad: $($c.relative_humidity_2m) %"
"  Viento: $($c.wind_speed_10m) km/h"
"  Precipitación: $($c.precipitation) mm"
""
"Pronóstico:"
for ($i = 0; $i -lt $w.daily.time.Count; $i++) {
  $d = $w.daily
  "  $($d.time[$i]): $(Get-Descripcion $d.weather_code[$i]), min $($d.temperature_2m_min[$i]) °C / max $($d.temperature_2m_max[$i]) °C, lluvia $($d.precipitation_probability_max[$i]) %"
}
