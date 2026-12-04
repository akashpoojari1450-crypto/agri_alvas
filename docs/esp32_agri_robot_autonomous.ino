// AgriConnect AI – Autonomous GPS + MPU6050 + HC-SR04 Agri-Bot Firmware (ESP32)
// Libraries required:
//   - TinyGPSPlus (by Mikal Hart)
//   - MPU6050_light (or Wire I2C raw) -> uses Wire.h directly (no extra MPU library needed!)
//   - LiquidCrystal_I2C
//   - ESP32Servo
//   - ArduinoJson (optional, simple string parsing used below for zero extra deps)

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <TinyGPSPlus.h>
#include <ESP32Servo.h>
#include <LiquidCrystal_I2C.h>

// =====================================================
// 1. Wi-Fi & AgriConnect AI Server Configuration
// =====================================================
const char *WIFI_SSID     = "Hello";
const char *WIFI_PASSWORD = "sharath12";

// Set to your PC LAN IP (from `python backend/app.py` startup banner)
const char *SERVER_BASE = "http://192.168.198.16:5000";
const char *DEVICE_KEY  = "dev_xxxxxxxxxxxxxxxxxxxxxxxx"; // From Farmer Dashboard -> Sensor Setup

// =====================================================
// 2. Pin Definitions (Compatible with existing chassis)
// =====================================================
// L298N Drive Wheels
#define L_IN1 23
#define L_IN2 19
#define L_IN3 13
#define L_IN4 27
#define R_IN1 25
#define R_IN2 26
#define R_IN3 32
#define R_IN4 33

// L298N Rear Pesticide Sprayer
#define PUMP_IN3 18
#define PUMP_IN4 17

// Relay Module for Water Pump (Active LOW on most 5V relays; adjust RELAY_ON if Active HIGH)
#define WATER_RELAY_PIN 4
#define RELAY_ON  LOW
#define RELAY_OFF HIGH

// Soil Probe Servo & Moisture Sensor
#define SERVO_PIN       14
#define SOIL_SENSOR_PIN 34
const int SOIL_DRY_VALUE = 3200;
const int SOIL_WET_VALUE = 1500;
const int DRY_THRESHOLD_PCT = 35;

// HC-SR04 Ultrasonic Sensor (Use 1k/2k voltage divider on ECHO!)
#define TRIG_PIN 5
#define ECHO_PIN 35

// NEO-6M GPS on Serial2 (RX = GPIO 16)
#define GPS_RX_PIN 16
TinyGPSPlus gps;
HardwareSerial gpsSerial(2);

// I2C Bus (Shared by LCD + MPU6050)
#define I2C_SDA 21
#define I2C_SCL 22
#define MPU_ADDR 0x68

LiquidCrystal_I2C *lcd = nullptr;
Servo probeServo;

// =====================================================
// 3. Navigation & Mission State Machine
// =====================================================
enum BotState { STATE_IDLE, STATE_GPS_NAV, STATE_AVOIDING, STATE_ARRIVED };
BotState currentState = STATE_IDLE;

double targetLat = 0.0, targetLon = 0.0;
bool hasTarget = false;
double botLat = 13.024078, botLon = 74.966998; // Moodbidri default, updated from NEO-6M when fix available
float yawDeg = 0.0, gyroZOffset = 0.0;
unsigned long lastMpuMs = 0;

long obstacleCm = 999;
double distanceM = 0.0;
bool pumpOn = false;
bool sprayOn = false;

unsigned long lastPollMs = 0;
unsigned long lastTelemetryMs = 0;
unsigned long avoidStartMs = 0;
int avoidPhase = 0; // 0: backup, 1: pivot, 2: drive past 1.5s

// =====================================================
// 4. Motor & Actuator Helpers
// =====================================================
void stopMotors() {
  digitalWrite(L_IN1, LOW); digitalWrite(L_IN2, LOW);
  digitalWrite(L_IN3, LOW); digitalWrite(L_IN4, LOW);
  digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, LOW);
}

void moveForward() {
  digitalWrite(L_IN1, HIGH); digitalWrite(L_IN2, LOW);
  digitalWrite(L_IN3, HIGH); digitalWrite(L_IN4, LOW);
  digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
}

void moveBackward() {
  digitalWrite(L_IN1, LOW); digitalWrite(L_IN2, HIGH);
  digitalWrite(L_IN3, LOW); digitalWrite(L_IN4, HIGH);
  digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, HIGH);
  digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, HIGH);
}

void pivotLeft() {
  digitalWrite(L_IN1, LOW);  digitalWrite(L_IN2, HIGH);
  digitalWrite(L_IN3, LOW);  digitalWrite(L_IN4, HIGH);
  digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
  digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
}

void pivotRight() {
  digitalWrite(L_IN1, HIGH); digitalWrite(L_IN2, LOW);
  digitalWrite(L_IN3, HIGH); digitalWrite(L_IN4, LOW);
  digitalWrite(R_IN1, LOW);  digitalWrite(R_IN2, HIGH);
  digitalWrite(R_IN3, LOW);  digitalWrite(R_IN4, HIGH);
}

void setWaterPump(bool on) {
  pumpOn = on;
  digitalWrite(WATER_RELAY_PIN, on ? RELAY_ON : RELAY_OFF);
}

void triggerPesticideSpray(unsigned long durationMs = 2500) {
  sprayOn = true;
  digitalWrite(PUMP_IN3, HIGH);
  digitalWrite(PUMP_IN4, LOW);
  delay(durationMs);
  digitalWrite(PUMP_IN3, LOW);
  digitalWrite(PUMP_IN4, LOW);
  sprayOn = false;
}

// =====================================================
// 5. Sensors: MPU6050, HC-SR04, Soil
// =====================================================
void initMPU6050() {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B); // PWR_MGMT_1
  Wire.write(0);
  Wire.endTransmission(true);

  // Quick Z-gyro bias calibration while stationary
  long sum = 0;
  for (int i = 0; i < 200; i++) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x47); // GYRO_ZOUT_H
    Wire.endTransmission(false);
    Wire.requestFrom(MPU_ADDR, 2, true);
    if (Wire.available() >= 2) {
      int16_t gz = (Wire.read() << 8) | Wire.read();
      sum += gz;
    }
    delay(3);
  }
  gyroZOffset = sum / 200.0f;
  lastMpuMs = millis();
}

void updateMPU6050() {
  unsigned long now = millis();
  float dt = (now - lastMpuMs) / 1000.0f;
  lastMpuMs = now;
  if (dt <= 0 || dt > 0.5f) return;

  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x47);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, 2, true);
  if (Wire.available() >= 2) {
    int16_t gz = (Wire.read() << 8) | Wire.read();
    float degPerSec = (gz - gyroZOffset) / 131.0f;
    if (fabs(degPerSec) > 0.6f) { // deadband to prevent drift
      yawDeg += degPerSec * dt;
      while (yawDeg >= 360.0f) yawDeg -= 360.0f;
      while (yawDeg < 0.0f) yawDeg += 360.0f;
    }
  }
}

long readUltrasonicCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long dur = pulseIn(ECHO_PIN, HIGH, 25000); // 25ms timeout (~4.3m)
  if (dur <= 0) return 999;
  return dur * 0.034 / 2;
}

int readSoilMoisturePct() {
  probeServo.write(120); // Dip soil probe
  delay(1000);
  long sum = 0;
  for (int i = 0; i < 10; i++) {
    sum += analogRead(SOIL_SENSOR_PIN);
    delay(20);
  }
  int raw = sum / 10;
  int pct = map(raw, SOIL_DRY_VALUE, SOIL_WET_VALUE, 0, 100);
  pct = constrain(pct, 0, 100);
  probeServo.write(90); // Retract probe
  return pct;
}

// =====================================================
// 6. AgriConnect AI HTTP Communication
// =====================================================
const char* stateToStr(BotState s) {
  switch (s) {
    case STATE_GPS_NAV:  return "GPS_NAV";
    case STATE_AVOIDING: return "AVOIDING";
    case STATE_ARRIVED:  return "ARRIVED";
    default:             return "IDLE";
  }
}

void postTelemetry(int soilPct = -1, const char* disease = "") {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(String(SERVER_BASE) + "/api/bot/telemetry");
  http.setTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);

  String json = "{";
  json += "\"bot_lat\":" + String(botLat, 6);
  json += ",\"bot_lon\":" + String(botLon, 6);
  json += ",\"heading\":" + String(yawDeg, 1);
  json += ",\"distance_m\":" + String(distanceM, 2);
  json += ",\"obstacle_cm\":" + String(obstacleCm);
  json += ",\"state\":\"" + String(stateToStr(currentState)) + "\"";
  json += ",\"pump_on\":" + String(pumpOn ? "true" : "false");
  json += ",\"spray_on\":" + String(sprayOn ? "true" : "false");
  if (strlen(disease) > 0) json += ",\"disease_detected\":\"" + String(disease) + "\"";
  json += "}";

  http.POST(json);
  http.end();

  // Also send soil reading to /api/sensor/ingest if measured
  if (soilPct >= 0) {
    HTTPClient sh;
    sh.begin(String(SERVER_BASE) + "/api/sensor/ingest");
    sh.setTimeout(2500);
    sh.addHeader("Content-Type", "application/json");
    sh.addHeader("X-Device-Key", DEVICE_KEY);
    String sjson = "{\"moisture\":" + String(soilPct) + ",\"probe_inserted\":true}";
    sh.POST(sjson);
    sh.end();
  }
}

double extractJsonDouble(const String &body, const char *key, double fallback) {
  String k = String("\"") + key + "\":";
  int idx = body.indexOf(k);
  if (idx < 0) return fallback;
  idx += k.length();
  while (idx < (int)body.length() && body[idx] == ' ') idx++;
  if (body.substring(idx, idx + 4) == "null") return fallback;
  return body.substring(idx).toFloat();
}

void pollCommands() {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(String(SERVER_BASE) + "/api/bot/command");
  http.setTimeout(2500);
  http.addHeader("X-Device-Key", DEVICE_KEY);
  int code = http.GET();
  if (code == 200) {
    String body = http.getString();
    if (body.indexOf("\"command\":\"STOP\"") >= 0) {
      stopMotors();
      currentState = STATE_IDLE;
      hasTarget = false;
    } else if (body.indexOf("\"command\":\"WATER_ON\"") >= 0) {
      setWaterPump(true);
    } else if (body.indexOf("\"command\":\"WATER_OFF\"") >= 0) {
      setWaterPump(false);
    } else if (body.indexOf("\"command\":\"SPRAY\"") >= 0) {
      stopMotors();
      triggerPesticideSpray(2500);
    } else if (body.indexOf("\"command\":\"NAVIGATE\"") >= 0) {
      double tLat = extractJsonDouble(body, "target_lat", 0.0);
      double tLon = extractJsonDouble(body, "target_lon", 0.0);
      if (tLat != 0.0 && tLon != 0.0) {
        targetLat = tLat;
        targetLon = tLon;
        hasTarget = true;
        currentState = STATE_GPS_NAV;
      }
    }
  }
  http.end();
}

// =====================================================
// 7. Setup & Main Autonomous Loop
// =====================================================
void setup() {
  Serial.begin(115200);
  gpsSerial.begin(9600, SERIAL_8N1, GPS_RX_PIN, -1);
  Wire.begin(I2C_SDA, I2C_SCL);

  int pins[] = {L_IN1, L_IN2, L_IN3, L_IN4, R_IN1, R_IN2, R_IN3, R_IN4, PUMP_IN3, PUMP_IN4, WATER_RELAY_PIN, TRIG_PIN};
  for (int p : pins) pinMode(p, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  stopMotors();
  setWaterPump(false);

  probeServo.attach(SERVO_PIN);
  probeServo.write(90);

  initMPU6050();

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 12000) {
    delay(300);
  }
}

void loop() {
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }
  if (gps.location.isValid()) {
    botLat = gps.location.lat();
    botLon = gps.location.lng();
  }
  if (gps.course.isValid() && gps.speed.kmph() > 1.0) {
    yawDeg = gps.course.deg(); // Sync gyro heading with GPS course when moving
  }

  updateMPU6050();
  obstacleCm = readUltrasonicCm();

  if (millis() - lastPollMs >= 1500) {
    lastPollMs = millis();
    pollCommands();
  }

  // Autonomous Navigation State Machine
  if (currentState == STATE_GPS_NAV && hasTarget) {
    distanceM = TinyGPSPlus::distanceBetween(botLat, botLon, targetLat, targetLon);
    double courseToTarget = TinyGPSPlus::courseTo(botLat, botLon, targetLat, targetLon);

    if (distanceM <= 2.0) {
      stopMotors();
      currentState = STATE_ARRIVED;
      int moist = readSoilMoisturePct();
      if (moist < DRY_THRESHOLD_PCT) {
        setWaterPump(true);
        delay(3000);
        setWaterPump(false);
      }
      postTelemetry(moist, "");
    } else if (obstacleCm > 0 && obstacleCm < 40) {
      stopMotors();
      currentState = STATE_AVOIDING;
      avoidPhase = 0;
      avoidStartMs = millis();
    } else {
      float err = (float)courseToTarget - yawDeg;
      while (err > 180.0f) err -= 360.0f;
      while (err < -180.0f) err += 360.0f;

      if (err > 55.0f)       pivotRight();
      else if (err < -55.0f) pivotLeft();
      else                   moveForward();
    }
  } else if (currentState == STATE_AVOIDING) {
    unsigned long elapsed = millis() - avoidStartMs;
    if (avoidPhase == 0) {
      moveBackward();
      if (elapsed > 450) { avoidPhase = 1; avoidStartMs = millis(); }
    } else if (avoidPhase == 1) {
      pivotRight();
      if (obstacleCm > 55 || elapsed > 1200) { avoidPhase = 2; avoidStartMs = millis(); }
    } else if (avoidPhase == 2) {
      moveForward();
      if (elapsed > 1500) { currentState = STATE_GPS_NAV; }
    }
  }

  if (millis() - lastTelemetryMs >= 1500) {
    lastTelemetryMs = millis();
    postTelemetry();
  }
}
