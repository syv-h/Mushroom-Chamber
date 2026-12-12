// Copy this file to secrets.h and fill in your values.
// secrets.h is git-ignored so your Wi-Fi password and device key stay local.
#pragma once

#define WIFI_SSID     "your-wifi-name"
#define WIFI_PASSWORD "your-wifi-password"

// PC/server running the AdonisJS backend, reachable from the ESP32's network.
// Use the computer's LAN IP, NOT localhost.
#define API_TELEMETRY_URL "http://192.168.1.50:3333/api/v1/device/telemetry"

// From the web UI: Devices -> Register a chamber.
// The seeded dev device uses "dev-chamber-key-change-me".
#define DEVICE_KEY "dev-chamber-key-change-me"
