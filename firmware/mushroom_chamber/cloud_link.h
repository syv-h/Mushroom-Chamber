// ===========================================
// CLOUD LINK - ESP32 <-> AdonisJS backend
// ===========================================
// Included from mushroom_chamber.ino just before setup(), so it can use the
// sketch's globals and functions (getTemperature(), handleCommand(), ...).
//
// Every CLOUD_INTERVAL_MS it POSTs one JSON snapshot to the backend. The
// response is { "commands": ["arm", "time 08:00", ...] }; each string is
// fed into handleCommand() exactly as if typed into the Serial Monitor.
//
// Library needed: ArduinoJson (v7) by Benoit Blanchon - Library Manager.
// ===========================================
#pragma once

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "secrets.h"

// 2 s so web button presses feel responsive (commands ride on this POST)
const unsigned long CLOUD_INTERVAL_MS = 2000UL;
const unsigned long WIFI_RETRY_MS = 15000UL;
const uint16_t HTTP_TIMEOUT_MS = 1500;

unsigned long lastCloudPost = 0;
unsigned long lastWifiAttempt = 0;

// Writes a number, or null when the sensor reads NAN.
static void putOrNull(JsonDocument& doc, const char* key, float value) {
  if (isnan(value)) doc[key] = nullptr;
  else doc[key] = value;
}

void cloudSetup() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);   // non-blocking
  lastWifiAttempt = millis();
  Serial.println("WIFI: CONNECTING...");
}

static bool ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return true;

  if (millis() - lastWifiAttempt >= WIFI_RETRY_MS) {
    lastWifiAttempt = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    Serial.println("WIFI: RETRYING...");
  }
  return false;
}

static void postTelemetry() {
  JsonDocument body;

  putOrNull(body, "temperature", getTemperature());
  putOrNull(body, "humidity", getHumidity());
  if (co2Valid()) body["co2"] = co2ppm;
  else body["co2"] = nullptr;
  putOrNull(body, "waterDistance", rawDistance);
  putOrNull(body, "waterLevel", getWaterLevel());

  body["mode"] = modeName(controlMode);   // "off" | "auto" | "manual"
  body["armed"] = systemArmed;
  body["waterSafe"] = waterSafe();
  body["pumpOn"] = pumpON;
  body["fanOn"] = fanON;
  if (clockSet) body["isDay"] = isDaytime();
  else body["isDay"] = nullptr;

  String payload;
  serializeJson(body, payload);

  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  http.begin(API_TELEMETRY_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Accept", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);

  int status = http.POST(payload);

  if (status != 200) {
    Serial.printf("CLOUD: POST FAILED (%d)\n", status);
    http.end();
    return;
  }

  String response = http.getString();
  http.end();

  JsonDocument res;
  if (deserializeJson(res, response)) {
    Serial.println("CLOUD: BAD RESPONSE");
    return;
  }

  for (JsonVariant cmd : res["commands"].as<JsonArray>()) {
    String command = cmd.as<String>();
    Serial.print("CLOUD COMMAND: ");
    Serial.println(command);

    handleCommand(command);

    // Same follow-up the Serial command path in loop() does
    controlFan();
    controlPump();
    updateOLED();
  }
}

void cloudLoop() {
  // SAFETY: in AUTO never block on the network while the pump runs,
  // otherwise the 1-second pump pulse could overrun.
  // In MANUAL we keep syncing so a "pump off" press can arrive; the 5 s
  // cap can overrun by at most HTTP_TIMEOUT_MS (1.5 s) in the worst case.
  if (pumpON && controlMode != MODE_MANUAL) return;

  if (millis() - lastCloudPost < CLOUD_INTERVAL_MS) return;
  if (!ensureWifi()) return;

  lastCloudPost = millis();
  postTelemetry();
}
