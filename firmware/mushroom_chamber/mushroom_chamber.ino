#include <Arduino.h>
#include <Wire.h>
#include <Preferences.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_SHT31.h>
#include <SensirionI2cScd4x.h>

// ===========================================
// MUSHROOM CHAMBER - ALL IN ONE
// NO LED INDICATORS
// ===========================================

// ESP32 GPIO CONNECTIONS
#define SDA_PIN 21
#define SCL_PIN 22

#define TRIG_PIN 16
#define ECHO_PIN 17

#define PUMP_RELAY_PIN 26
#define FAN_RELAY_PIN 27

// Check your actual relay polarity
const bool RELAY_ACTIVE_LOW = true;

// ===========================================
// AUTOMATIC CONTROL SETTINGS
// ===========================================

// HUMIDITY - WATER PUMP
const float RH_PUMP_ON = 85.0f;
const float RH_PUMP_OFF = 90.0f;

// WATER SAFETY
const float MIN_WATER_PERCENT = 30.0f;

// TEMPERATURE - FAN
const float DAY_FAN_ON_C = 30.0f;
const float DAY_FAN_OFF_C = 28.0f;

const float NIGHT_FAN_ON_C = 30.0f;
const float NIGHT_FAN_OFF_C = 28.0f;

// CO2 - FAN
const uint16_t CO2_FAN_ON = 1000;
const uint16_t CO2_FAN_OFF = 800;

// TIMING
const unsigned long SENSOR_INTERVAL_MS = 2000UL;
const unsigned long WATER_MAX_AGE_MS = 5000UL;
const unsigned long CO2_MAX_AGE_MS = 20000UL;

const unsigned long PUMP_PULSE_MS = 1000UL;
const unsigned long PUMP_REST_MS = 60000UL;

const unsigned long FAN_MIN_RUN_MS = 30000UL;

// DAY/NIGHT SCHEDULE
const int DAY_START_HOUR = 8;
const int NIGHT_START_HOUR = 20;

// MANUAL MODE (web dashboard / serial "mode manual")
const unsigned long MANUAL_PUMP_MAX_MS = 5000UL;     // pump stops by itself after 5 s
const unsigned long MANUAL_TIMEOUT_MS = 600000UL;    // manual ends after 10 min without a press

// ===========================================
// SENSOR OBJECTS
// ===========================================
Adafruit_SSD1306 oled(128, 64, &Wire, -1);
Adafruit_SHT31 sht31;
SensirionI2cScd4x scd40;

Preferences envStore;
Preferences distStore;
Preferences waterStore;

// ===========================================
// VARIABLES
// ===========================================
bool oledOK = false;
bool shtOK = false;
bool scdOK = false;

bool systemArmed = false;   // true only in AUTO mode (kept in sync by setMode)

// CONTROL MODE
enum ControlMode { MODE_OFF, MODE_AUTO, MODE_MANUAL };
ControlMode controlMode = MODE_OFF;
ControlMode modeBeforeManual = MODE_OFF;
unsigned long manualLastPress = 0;

bool pumpON = false;
bool fanON = false;

bool humidityNeedsWater = false;
bool pumpHasRun = false;

// SENSOR READINGS
float rawTemp = NAN;
float rawHumidity = NAN;
float rawDistance = NAN;

uint16_t co2ppm = 0;

// CALIBRATION
float tempOffset = 0;
float humOffset = 0;
float distOffset = 0;

float emptyDistance = NAN;
float fullDistance = NAN;

bool emptySaved = false;
bool fullSaved = false;

// TIMERS
unsigned long lastCO2Read = 0;
unsigned long lastWaterRead = 0;

unsigned long pumpStarted = 0;
unsigned long pumpStopped = 0;
unsigned long fanStarted = 0;

// DAY/NIGHT CLOCK
bool clockSet = false;
int clockStartMinute = 0;
unsigned long clockSetAt = 0;

// ===========================================
// RELAY CONTROL
// ===========================================
void setRelay(uint8_t pin, bool on) {

  digitalWrite(
    pin,
    RELAY_ACTIVE_LOW
      ? (on ? LOW : HIGH)
      : (on ? HIGH : LOW)
  );
}

void setPump(bool on) {

  // Always update the relay output
  setRelay(PUMP_RELAY_PIN, on);

  if (pumpON == on) return;

  pumpON = on;

  if (on) {
    pumpStarted = millis();
    Serial.println("PUMP COMMAND -> ON");
  }
  else {
    pumpStopped = millis();
    pumpHasRun = true;
    Serial.println("PUMP COMMAND -> OFF");
  }
}

void setFan(bool on) {

  setRelay(FAN_RELAY_PIN, on);

  if (fanON == on) return;

  fanON = on;

  if (on) {
    fanStarted = millis();
  }

  Serial.println(
    on ? "FAN COMMAND -> ON"
       : "FAN COMMAND -> OFF"
  );
}

// ===========================================
// CONTROL MODE: OFF / AUTO / MANUAL
// ===========================================
const char* modeName(ControlMode m) {
  return m == MODE_AUTO ? "auto"
       : m == MODE_MANUAL ? "manual"
       : "off";
}

void setMode(ControlMode m) {

  if (m == MODE_MANUAL && controlMode != MODE_MANUAL) {
    modeBeforeManual = controlMode;
    manualLastPress = millis();
  }

  controlMode = m;
  systemArmed = (m == MODE_AUTO);
  humidityNeedsWater = false;

  // Pump always starts from OFF after a mode change
  setPump(false);

  // OFF: everything off. AUTO: controlFan() decides.
  // MANUAL: fan keeps its current state until pressed.
  if (m == MODE_OFF) {
    setFan(false);
  }

  Serial.print("MODE -> ");
  Serial.println(modeName(m));
}

// Manual mode ends after MANUAL_TIMEOUT_MS without a press
void checkManualTimeout() {

  if (
    controlMode == MODE_MANUAL &&
    millis() - manualLastPress >= MANUAL_TIMEOUT_MS
  ) {

    Serial.println("MANUAL TIMEOUT");

    // Return to AUTO only if it was AUTO before and the sensor is OK
    ControlMode back =
      (modeBeforeManual == MODE_AUTO && !isnan(rawTemp))
        ? MODE_AUTO
        : MODE_OFF;

    setMode(back);
  }
}

// ===========================================
// DAY/NIGHT CLOCK
// ===========================================
int currentMinuteOfDay() {

  if (!clockSet) return -1;

  unsigned long elapsedMinutes =
    (millis() - clockSetAt) / 60000UL;

  return (
    clockStartMinute + elapsedMinutes
  ) % 1440;
}

bool isDaytime() {

  int minute = currentMinuteOfDay();

  if (minute < 0) {
    return true;
  }

  return minute >= DAY_START_HOUR * 60 &&
         minute < NIGHT_START_HOUR * 60;
}

// ===========================================
// I2C DEVICE CHECK
// ===========================================
bool deviceFound(uint8_t address) {

  Wire.beginTransmission(address);

  return Wire.endTransmission() == 0;
}

// ===========================================
// HC-SR04 DISTANCE SENSOR
// ===========================================
float readDistanceOnce() {

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);

  digitalWrite(TRIG_PIN, LOW);

  unsigned long duration =
    pulseIn(ECHO_PIN, HIGH, 25000UL);

  if (duration == 0) {
    return NAN;
  }

  float cm =
    duration * 0.0343f / 2.0f;

  if (cm < 2.0f || cm > 400.0f) {
    return NAN;
  }

  return cm;
}

// ===========================================
// FILTER WATER DISTANCE
// ===========================================
float readDistance() {

  float values[5];
  int count = 0;

  for (int i = 0; i < 5; i++) {

    float distance = readDistanceOnce();

    if (!isnan(distance)) {
      values[count++] = distance;
    }

    delay(70);
  }

  if (count < 3) {
    return NAN;
  }

  // SORT READINGS
  for (int i = 0; i < count - 1; i++) {

    for (int j = i + 1; j < count; j++) {

      if (values[j] < values[i]) {

        float temp = values[i];
        values[i] = values[j];
        values[j] = temp;
      }
    }
  }

  return values[count / 2];
}

// ===========================================
// WATER CALIBRATION
// ===========================================
bool waterCalibrated() {

  return emptySaved &&
         fullSaved &&
         !isnan(emptyDistance) &&
         !isnan(fullDistance) &&
         emptyDistance > fullDistance + 2.0f;
}

// ===========================================
// WATER LEVEL PERCENTAGE
// ===========================================
float getWaterLevel() {

  if (!waterCalibrated() ||
      isnan(rawDistance)) {

    return NAN;
  }

  float percentage =
    100.0f *
    (emptyDistance - rawDistance) /
    (emptyDistance - fullDistance);

  return constrain(
    percentage,
    0.0f,
    100.0f
  );
}

// ===========================================
// WATER SAFETY
// ===========================================
bool waterSafe() {

  bool fresh =
    lastWaterRead != 0 &&
    millis() - lastWaterRead <=
      WATER_MAX_AGE_MS;

  if (!fresh) {
    return false;
  }

  float water = getWaterLevel();

  if (isnan(water)) {
    return false;
  }

  // Water must be 30% or higher
  return water >= MIN_WATER_PERCENT;
}

// ===========================================
// TEMPERATURE AND HUMIDITY
// ===========================================
float getTemperature() {

  if (isnan(rawTemp)) {
    return NAN;
  }

  return rawTemp + tempOffset;
}

float getHumidity() {

  if (isnan(rawHumidity)) {
    return NAN;
  }

  return constrain(
    rawHumidity + humOffset,
    0.0f,
    100.0f
  );
}

// ===========================================
// CO2 VALIDITY
// ===========================================
bool co2Valid() {

  return scdOK &&
         co2ppm > 0 &&
         lastCO2Read != 0 &&
         millis() - lastCO2Read <=
           CO2_MAX_AGE_MS;
}

// ===========================================
// READ ALL SENSORS
// ===========================================
void readSensors() {

  // SHT31
  if (shtOK) {

    rawTemp = sht31.readTemperature();
    rawHumidity = sht31.readHumidity();

  }
  else {

    rawTemp = NAN;
    rawHumidity = NAN;
  }

  // SCD40
  if (scdOK) {

    bool ready = false;

    if (
      scd40.getDataReadyStatus(ready) == 0 &&
      ready
    ) {

      uint16_t newCO2 = 0;

      float scdTemp = 0;
      float scdHumidity = 0;

      if (
        scd40.readMeasurement(
          newCO2,
          scdTemp,
          scdHumidity
        ) == 0 &&
        newCO2 > 0
      ) {

        co2ppm = newCO2;
        lastCO2Read = millis();
      }
    }
  }

  // HC-SR04
  rawDistance = readDistance();

  lastWaterRead = millis();
}

// ===========================================
// AUTOMATIC FAN CONTROL
// TEMPERATURE OR CO2
// ===========================================
void controlFan() {

  // MANUAL: fan only changes on "fan on"/"fan off"
  if (controlMode == MODE_MANUAL) {
    return;
  }

  // SYSTEM NOT ARMED
  if (!systemArmed) {

    setFan(false);
    return;
  }

  float t = getTemperature();

  bool tempValid = !isnan(t);
  bool carbonValid = co2Valid();

  // BOTH SENSORS INVALID
  if (!tempValid && !carbonValid) {

    setFan(false);
    return;
  }

  // DAY/NIGHT TEMPERATURE THRESHOLDS
  float onTemp = isDaytime()
    ? DAY_FAN_ON_C
    : NIGHT_FAN_ON_C;

  float offTemp = isDaytime()
    ? DAY_FAN_OFF_C
    : NIGHT_FAN_OFF_C;

  // FAN ON WHEN HOT OR CO2 HIGH
  bool fanNeeded =
    (tempValid && t >= onTemp) ||
    (carbonValid && co2ppm >= CO2_FAN_ON);

  if (!fanON) {

    if (fanNeeded) {
      setFan(true);
    }

    return;
  }

  // FAN OFF CONDITIONS
  bool tempCool =
    !tempValid || t <= offTemp;

  bool carbonLow =
    !carbonValid || co2ppm <= CO2_FAN_OFF;

  bool minimumRunComplete =
    millis() - fanStarted >=
      FAN_MIN_RUN_MS;

  if (
    tempCool &&
    carbonLow &&
    minimumRunComplete
  ) {

    setFan(false);
  }
}

// ===========================================
// AUTOMATIC WATER PUMP CONTROL
// ===========================================
void controlPump() {

  unsigned long now = millis();

  float rh = getHumidity();

  // =======================================
  // MANUAL MODE: 5 s cap + water lock still apply
  // =======================================
  if (controlMode == MODE_MANUAL) {

    if (
      pumpON &&
      (now - pumpStarted >= MANUAL_PUMP_MAX_MS || !waterSafe())
    ) {
      setPump(false);
    }

    return;
  }

  // =======================================
  // HIGHEST PRIORITY: SAFETY
  // =======================================
  if (
    !systemArmed ||
    !waterSafe() ||
    isnan(rh) ||
    isnan(getTemperature())
  ) {

    humidityNeedsWater = false;

    setPump(false);
    return;
  }

  // =======================================
  // HUMIDITY CONTROL
  // =======================================

  // Humidity below 85%
  if (rh < RH_PUMP_ON) {

    humidityNeedsWater = true;
  }

  // Humidity reaches 90%
  else if (rh >= RH_PUMP_OFF) {

    humidityNeedsWater = false;
  }

  // =======================================
  // MAXIMUM 1-SECOND PUMP PULSE
  // =======================================
  if (pumpON) {

    if (
      !humidityNeedsWater ||
      now - pumpStarted >= PUMP_PULSE_MS
    ) {

      setPump(false);
    }

    return;
  }

  // =======================================
  // MINIMUM 60-SECOND REST
  // =======================================
  bool restedEnough =
    !pumpHasRun ||
    now - pumpStopped >= PUMP_REST_MS;

  if (
    humidityNeedsWater &&
    restedEnough
  ) {

    setPump(true);
  }
  else {

    setPump(false);
  }
}

// ===========================================
// OLED DISPLAY
// ===========================================
void updateOLED() {

  if (!oledOK) {
    return;
  }

  oled.clearDisplay();
  oled.setTextSize(1);
  oled.setTextColor(SSD1306_WHITE);

  oled.setCursor(0, 0);
  oled.print("MUSHROOM CHAMBER");

  if (clockSet) {

    oled.print(
      isDaytime() ? " D" : " N"
    );
  }

  oled.drawLine(
    0, 11, 127, 11, SSD1306_WHITE
  );

  // CO2
  oled.setCursor(0, 15);
  oled.print("CO2: ");

  if (co2Valid()) {

    oled.print(co2ppm);
    oled.println(" ppm");

  }
  else {

    oled.println("WAIT/ERR");
  }

  // TEMPERATURE
  oled.setCursor(0, 25);
  oled.print("Temp: ");

  float t = getTemperature();

  if (!isnan(t)) {

    oled.print(t, 1);
    oled.println(" C");

  }
  else {

    oled.println("ERROR");
  }

  // HUMIDITY
  oled.setCursor(0, 35);
  oled.print("RH: ");

  float rh = getHumidity();

  if (!isnan(rh)) {

    oled.print(rh, 1);
    oled.println(" %");

  }
  else {

    oled.println("ERROR");
  }

  // WATER LEVEL
  oled.setCursor(0, 45);
  oled.print("Water: ");

  float water = getWaterLevel();

  bool waterReadingValid =
    waterCalibrated() &&
    !isnan(water) &&
    lastWaterRead != 0 &&
    millis() - lastWaterRead <=
      WATER_MAX_AGE_MS;

  if (!waterCalibrated()) {

    oled.println("NOT SET");

  }
  else if (!waterReadingValid) {

    oled.println("NO ECHO");

  }
  else {

    oled.print(water, 1);
    oled.println(" %");
  }

  // PUMP AND FAN STATUS
  oled.setCursor(0, 55);

  if (controlMode == MODE_MANUAL) {

    oled.print("MAN P:");
    oled.print(pumpON ? "ON " : "OFF ");

  }
  else if (!systemArmed) {

    oled.print("SAFE OFF ");

  }
  else if (!waterSafe()) {

    oled.print("P:LOCK ");

  }
  else {

    oled.print("P:");
    oled.print(pumpON ? "ON " : "OFF ");
  }

  oled.print("F:");
  oled.println(fanON ? "ON" : "OFF");

  oled.display();
}

// ===========================================
// SERIAL MONITOR OUTPUT
// ===========================================
void printStatus() {

  Serial.println();
  Serial.println("===== MUSHROOM CHAMBER =====");

  Serial.print("Mode: ");
  Serial.println(modeName(controlMode));

  Serial.print("Temperature: ");
  Serial.println(getTemperature(), 1);

  Serial.print("Humidity: ");
  Serial.println(getHumidity(), 1);

  Serial.print("CO2: ");

  if (co2Valid()) {

    Serial.print(co2ppm);
    Serial.println(" ppm");

  }
  else {

    Serial.println("WAIT/ERR");
  }

  Serial.print("Raw HC-SR04: ");
  Serial.println(rawDistance, 2);

  Serial.print("Water Level: ");
  Serial.println(getWaterLevel(), 1);

  Serial.print("Water Safe: ");
  Serial.println(
    waterSafe() ? "YES" : "NO"
  );

  Serial.print("Pump command: ");
  Serial.println(
    pumpON ? "ON" : "OFF"
  );

  Serial.print("Fan command: ");
  Serial.println(
    fanON ? "ON" : "OFF"
  );

  int currentTime = currentMinuteOfDay();

  if (currentTime < 0) {

    Serial.println(
      "Day/Night Clock: NOT SET"
    );

  }
  else {

    Serial.printf(
      "Time: %02d:%02d (%s)\n",
      currentTime / 60,
      currentTime % 60,
      isDaytime() ? "DAY" : "NIGHT"
    );
  }

  Serial.println(
    "No indicator LEDs configured."
  );
}

// ===========================================
// SERIAL MONITOR COMMANDS
// ===========================================
void handleCommand(String cmd) {

  cmd.trim();
  cmd.toLowerCase();

  // MODE OFF (old name: disarm)
  if (cmd == "disarm" || cmd == "mode off") {

    setMode(MODE_OFF);

    Serial.println("SYSTEM DISARMED");
  }

  // MODE AUTO (old name: arm)
  else if (cmd == "arm" || cmd == "mode auto") {

    if (isnan(getTemperature())) {

      Serial.println(
        "ARM REFUSED: SHT31 TEMP NOT READY"
      );

      return;
    }

    setMode(MODE_AUTO);

    Serial.println(
      "AUTOMATIC CONTROL ENABLED"
    );
  }

  // MODE MANUAL
  else if (cmd == "mode manual") {

    setMode(MODE_MANUAL);
  }

  // MANUAL FAN / PUMP
  else if (
    cmd == "fan on" || cmd == "fan off" ||
    cmd == "pump on" || cmd == "pump off"
  ) {

    if (controlMode != MODE_MANUAL) {

      Serial.println("REFUSED: SWITCH TO MANUAL MODE FIRST");
      return;
    }

    manualLastPress = millis();

    if (cmd == "fan on") {
      setFan(true);
    }
    else if (cmd == "fan off") {
      setFan(false);
    }
    else if (cmd == "pump off") {
      setPump(false);
    }
    else {

      if (!waterSafe()) {

        Serial.println("PUMP REFUSED: WATER LOW OR NO ECHO");
        return;
      }

      setPump(true);   // controlPump() stops it after 5 s
    }
  }

  // SET DAY/NIGHT CLOCK
  else if (cmd.startsWith("time ")) {

    if (
      cmd.length() != 10 ||
      cmd.charAt(7) != ':'
    ) {

      Serial.println("Use: time HH:MM");
      return;
    }

    const int digits[4] = {5, 6, 8, 9};

    for (int i = 0; i < 4; i++) {

      char ch = cmd.charAt(digits[i]);

      if (ch < '0' || ch > '9') {

        Serial.println("INVALID TIME FORMAT");
        return;
      }
    }

    int hh = cmd.substring(5, 7).toInt();
    int mm = cmd.substring(8, 10).toInt();

    if (hh > 23 || mm > 59) {

      Serial.println("INVALID TIME");
      return;
    }

    clockStartMinute = hh * 60 + mm;
    clockSetAt = millis();
    clockSet = true;

    Serial.println("DAY/NIGHT CLOCK SET");
  }

  // WATER LEVEL CALIBRATION
  else if (
    cmd == "empty" ||
    cmd == "full"
  ) {

    setMode(MODE_OFF);

    rawDistance = readDistance();
    lastWaterRead = millis();

    if (isnan(rawDistance)) {

      Serial.println("NO ECHO - NOT SAVED");
      return;
    }

    if (cmd == "empty") {

      emptyDistance = rawDistance;
      emptySaved = true;

      waterStore.putFloat(
        "empty", emptyDistance
      );
    }
    else {

      fullDistance = rawDistance;
      fullSaved = true;

      waterStore.putFloat(
        "full", fullDistance
      );
    }

    if (waterCalibrated()) {

      Serial.println(
        "WATER CALIBRATION READY"
      );

    }
    else {

      Serial.println(
        "CHECK EMPTY/FULL CALIBRATION"
      );
    }
  }

  // RESET WATER CALIBRATION
  else if (cmd == "resetwater") {

    setMode(MODE_OFF);

    waterStore.remove("empty");
    waterStore.remove("full");

    emptySaved = false;
    fullSaved = false;

    emptyDistance = NAN;
    fullDistance = NAN;

    rawDistance = NAN;
    lastWaterRead = 0;

    Serial.println(
      "WATER CALIBRATION RESET"
    );
  }

  // STATUS
  else if (cmd == "status") {

    printStatus();

    Serial.print("Empty distance: ");
    Serial.println(emptyDistance, 2);

    Serial.print("Full distance: ");
    Serial.println(fullDistance, 2);
  }

  // RESET DISTANCE OFFSET
  else if (cmd == "r") {

    distOffset = 0;

    distStore.putFloat(
      "offset", 0
    );

    Serial.println(
      "DISTANCE OFFSET RESET"
    );
  }

  // SENSOR CALIBRATION
  else if (
    cmd.startsWith("d ") ||
    cmd.startsWith("t ") ||
    cmd.startsWith("h ")
  ) {

    char type = cmd.charAt(0);

    float reference =
      cmd.substring(2).toFloat();

    if (type == 'd') {

      float measured = readDistance();

      if (
        isnan(measured) ||
        reference < 2 ||
        reference > 400
      ) {

        Serial.println("INVALID DISTANCE");
        return;
      }

      distOffset = reference - measured;

      distStore.putFloat(
        "offset", distOffset
      );

      Serial.println(
        "DISTANCE OFFSET SAVED"
      );
    }

    else {

      if (!shtOK) {

        Serial.println("SHT31 NOT FOUND");
        return;
      }

      float measured =
        type == 't'
          ? sht31.readTemperature()
          : sht31.readHumidity();

      if (
        isnan(measured) ||
        (type == 't' &&
        (reference < 0 || reference > 60)) ||
        (type == 'h' &&
        (reference < 0 || reference > 100))
      ) {

        Serial.println("INVALID REFERENCE");
        return;
      }

      if (type == 't') {

        tempOffset = reference - measured;

        envStore.putFloat(
          "toff", tempOffset
        );
      }
      else {

        humOffset = reference - measured;

        envStore.putFloat(
          "hoff", humOffset
        );
      }

      Serial.println(
        "SENSOR CALIBRATION SAVED"
      );
    }
  }

  // HELP
  else if (cmd == "help") {

    Serial.println("COMMANDS:");

    Serial.println("mode off | mode auto | mode manual");
    Serial.println("fan on | fan off      (manual)");
    Serial.println("pump on | pump off    (manual, max 5 s)");
    Serial.println("arm / disarm          (= mode auto / mode off)");
    Serial.println("status");

    Serial.println("time 08:00");

    Serial.println("empty");
    Serial.println("full");
    Serial.println("resetwater");

    Serial.println("t 27.0");
    Serial.println("h 87.0");
    Serial.println("d 10.0");
    Serial.println("r");
  }

  else {

    Serial.println("UNKNOWN COMMAND");
  }
}

// ===========================================
// WEB DASHBOARD LINK (Wi-Fi + HTTP)
// Posts telemetry to the AdonisJS backend and runs
// commands queued from the web UI via handleCommand().
// ===========================================
#include "cloud_link.h"

// ===========================================
// SETUP
// ===========================================
void setup() {

  // INITIAL RELAY OFF STATE
  digitalWrite(
    PUMP_RELAY_PIN,
    RELAY_ACTIVE_LOW ? HIGH : LOW
  );

  digitalWrite(
    FAN_RELAY_PIN,
    RELAY_ACTIVE_LOW ? HIGH : LOW
  );

  pinMode(PUMP_RELAY_PIN, OUTPUT);
  pinMode(FAN_RELAY_PIN, OUTPUT);

  setPump(false);
  setFan(false);

  // SERIAL MONITOR
  Serial.begin(115200);
  Serial.setTimeout(150);

  // HC-SR04
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  digitalWrite(TRIG_PIN, LOW);

  // I2C
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(100000);

  delay(500);

  // LOAD STORED CALIBRATION
  envStore.begin("mushcal", false);
  distStore.begin("hccal", false);
  waterStore.begin("watercal", false);

  tempOffset =
    envStore.getFloat("toff", 0);

  humOffset =
    envStore.getFloat("hoff", 0);

  distOffset =
    distStore.getFloat("offset", 0);

  emptySaved =
    waterStore.isKey("empty");

  fullSaved =
    waterStore.isKey("full");

  if (emptySaved) {

    emptyDistance =
      waterStore.getFloat("empty", NAN);
  }

  if (fullSaved) {

    fullDistance =
      waterStore.getFloat("full", NAN);
  }

  // OLED
  uint8_t oledAddress = 0;

  if (deviceFound(0x3C)) {

    oledAddress = 0x3C;

  }
  else if (deviceFound(0x3D)) {

    oledAddress = 0x3D;
  }

  if (oledAddress) {

    oledOK = oled.begin(
      SSD1306_SWITCHCAPVCC,
      oledAddress
    );
  }

  // SHT31
  if (deviceFound(0x44)) {

    shtOK = sht31.begin(0x44);

  }
  else if (deviceFound(0x45)) {

    shtOK = sht31.begin(0x45);
  }

  // SCD40
  if (deviceFound(0x62)) {

    scd40.begin(Wire, 0x62);

    scd40.stopPeriodicMeasurement();

    delay(600);

    scdOK =
      scd40.startPeriodicMeasurement() == 0;
  }

  // STARTUP STATUS
  Serial.println();
  Serial.println("IOT MUSHROOM CHAMBER");
  Serial.println("ALL-IN-ONE NO LED");

  Serial.println(
    oledOK ? "OLED OK" : "OLED ERROR"
  );

  Serial.println(
    shtOK ? "SHT31 OK" : "SHT31 ERROR"
  );

  Serial.println(
    scdOK ? "SCD40 OK" : "SCD40 ERROR"
  );

  Serial.println(
    "FAN: ON >=30C OR CO2 >=1000"
  );

  Serial.println(
    "FAN: OFF <=28C AND CO2 <=800"
  );

  Serial.println(
    "PUMP: RH BELOW 85%"
  );

  Serial.println(
    "PUMP: STOP REQUEST AT RH 90%"
  );

  Serial.println(
    "PUMP: LOCK BELOW 30% WATER"
  );

  Serial.println(
    "PUMP: LOCK ON NO ECHO"
  );

  Serial.println(
    "SYSTEM STARTS IN MODE OFF"
  );

  Serial.println(
    "MANUAL: PUMP MAX 5 S, TIMEOUT 10 MIN"
  );

  Serial.println(
    "TYPE help FOR COMMANDS"
  );

  updateOLED();

  cloudSetup();
}

// ===========================================
// MAIN LOOP
// ===========================================
void loop() {

  static unsigned long lastSensorRead = 0;

  // MANUAL MODE TIMEOUT
  checkManualTimeout();

  // AUTOMATIC CONTROLS
  controlFan();
  controlPump();

  // SENSOR UPDATE EVERY 2 SECONDS
  if (
    millis() - lastSensorRead >=
    SENSOR_INTERVAL_MS
  ) {

    lastSensorRead = millis();

    readSensors();

    controlFan();
    controlPump();

    updateOLED();
    printStatus();
  }

  // SERIAL COMMANDS
  if (Serial.available()) {

    String command =
      Serial.readStringUntil('\n');

    handleCommand(command);

    controlFan();
    controlPump();

    updateOLED();
  }

  // WEB DASHBOARD SYNC
  cloudLoop();

  delay(10);
}