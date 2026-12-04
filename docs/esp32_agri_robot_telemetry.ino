// AgriConnect AI + Smart Agri Robot (ESP32) Integration Sketch
// Keeps all robot motor, spray, LCD, servo probe, and ESP32-C3 irrigation logic intact,
// and streams real soil moisture + optional MQ-series gas sensor readings to AgriConnect AI (Flask).

#include <Arduino.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <WebServer.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>   // Install the "ESP32Servo" library
#include <TinyGPSPlus.h>  // Install the "TinyGPSPlus" library

// =====================================================
// Wi-Fi & AgriConnect AI Server Configuration
// =====================================================

const char *WIFI_SSID = "Hello";
const char *WIFI_PASSWORD = "sharath12";

// CHANGE THESE 3 VALUES from Farmer Dashboard -> Agri-Bot Map / Sensor Setup
const char *AGRICONNECT_BASE = "http://192.168.1.50:5000"; // Use your PC LAN IP (not 127.0.0.1)
const char *AGRICONNECT_URL  = "http://192.168.1.50:5000/api/sensor/ingest";
const char *DEVICE_KEY      = "dev_xxxxxxxxxxxxxxxxxxxxxxxx";
const long  LISTING_ID      = 0; // Optional: set > 0 to pin to a specific crop listing, or 0 to use active listing set on dashboard

const unsigned long TELEMETRY_INTERVAL = 5000; // Send real sensor reading every 5 seconds
unsigned long lastTelemetryPost = 0;

WebServer server(80);

// =====================================================
// SERVO + SOIL MOISTURE SENSOR
// =====================================================

#define SERVO_PIN 14
#define SOIL_SENSOR_PIN 34   // ADC1 analog output (AO) from resistive soil moisture sensor

// =====================================================
// GAS SENSOR (MQ-SERIES, OPTIONAL - RAW ADC)
// =====================================================
// Set ENABLE_GAS_SENSOR to true once your MQ-series analog output (AO) is wired to GAS_SENSOR_PIN.
// Use an ADC1 pin (GPIO 32, 33, 35, 36, 39) when Wi-Fi is active. Note: GPIO 32 & 33 are used by right motor driver below,
// so GPIO 35, 36 (VP), or 39 (VN) are free ADC1 pins on ESP32.
// Note: MQ-series voltage is 5V on heater; use a voltage divider on AO so ESP32 pin receives <= 3.3V!
const bool ENABLE_GAS_SENSOR = false;
#define GAS_SENSOR_PIN 35

Servo probeServo;
int servoAngle = 90;
const int SOIL_PROBE_INSERTED_ANGLE = 120;
bool probeWasInserted = false;
unsigned long probeInsertedAt = 0;
const unsigned long PROBE_SETTLE_TIME = 1000;

// Two-point calibration matching AgriConnect dashboard config
const int SOIL_DRY_VALUE = 3200;
const int SOIL_WET_VALUE = 1500;

int soilRawValue = 0;
int soilMoisturePercent = 0;
int gasRawValue = 0;
unsigned long lastSoilRead = 0;
const unsigned long SOIL_READ_INTERVAL = 2000;

// =====================================================
// AUTOMATIC IRRIGATION - ESP32-C3 RECEIVER
// =====================================================

const char *IRRIGATION_C3_IP = "10.79.84.155";
const int IRRIGATION_DRY_THRESHOLD = 35;  // Pump ON below this %
const int IRRIGATION_WET_THRESHOLD = 55;  // Pump OFF at/above this %

bool soilReadingAvailable = false;
bool irrigationPumpCommandedOn = false;
unsigned long lastIrrigationAttempt = 0;
const unsigned long IRRIGATION_RETRY_INTERVAL = 5000;

// =====================================================
// MOTOR PINS
// =====================================================

#define L_IN1 23
#define L_IN2 19
#define L_IN3 13
#define L_IN4 27

#define R_IN1 25
#define R_IN2 26
#define R_IN3 32
#define R_IN4 33

// =====================================================
// SPRAY SYSTEM
// =====================================================

#define RED_LED     4
#define YELLOW_LED  2
#define GREEN_LED   15

#define PUMP_IN3 18
#define PUMP_IN4 17

// =====================================================
// LCD
// =====================================================

#define LCD_SDA 21
#define LCD_SCL 22

LiquidCrystal_I2C *lcd = nullptr;
bool lcdFound = false;

bool spraying = false;
unsigned long sprayStartTime = 0;
unsigned long sprayDuration = 0;
String sprayStatus = "OFF";

bool detectLCD() {
    Wire.begin(LCD_SDA, LCD_SCL);
    byte foundAddress = 0;
    for (byte address = 1; address < 127; address++) {
        Wire.beginTransmission(address);
        if (Wire.endTransmission() == 0) foundAddress = address;
    }
    if (foundAddress == 0) return false;
    lcd = new LiquidCrystal_I2C(foundAddress, 16, 2);
    lcd->init();
    lcd->backlight();
    lcd->clear();
    lcdFound = true;
    return true;
}

void lcdDisplay(String line1, String line2 = "") {
    if (!lcdFound) return;
    lcd->clear();
    lcd->setCursor(0, 0);
    lcd->print(line1.substring(0, 16));
    lcd->setCursor(0, 1);
    lcd->print(line2.substring(0, 16));
}

void showStartupSequence() {
    lcdDisplay("SMART AGRI", "INITIALIZING"); delay(1500);
    lcdDisplay("RASPBERRY PI", "READY"); delay(1500);
    lcdDisplay("SYSTEM", "READY"); delay(1200);
    lcdDisplay("AUTONOMOUS", "MODE"); delay(1500);
}

void showLeafDetectionSequence() {
    lcdDisplay("SCANNING", "CROP"); delay(1200);
    lcdDisplay("LEAF", "DETECTED"); delay(1000);
    lcdDisplay("PHOTO", "CAPTURED"); delay(1000);
    lcdDisplay("ANALYZING", "LEAF..."); delay(1200);
}

void forward() {
    digitalWrite(L_IN1, HIGH); digitalWrite(L_IN2, LOW);
    digitalWrite(L_IN3, HIGH); digitalWrite(L_IN4, LOW);
    digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
    digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
    lcdDisplay("MOVING", "FORWARD");
}

void backward() {
    digitalWrite(L_IN1, LOW); digitalWrite(L_IN2, HIGH);
    digitalWrite(L_IN3, LOW); digitalWrite(L_IN4, HIGH);
    digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, HIGH);
    digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, HIGH);
    lcdDisplay("MOVING", "BACKWARD");
}

void left() {
    digitalWrite(L_IN1, LOW); digitalWrite(L_IN2, HIGH);
    digitalWrite(L_IN3, LOW); digitalWrite(L_IN4, HIGH);
    digitalWrite(R_IN1, HIGH); digitalWrite(R_IN2, LOW);
    digitalWrite(R_IN3, HIGH); digitalWrite(R_IN4, LOW);
    lcdDisplay("TURNING", "LEFT");
}

void right() {
    digitalWrite(L_IN1, HIGH); digitalWrite(L_IN2, LOW);
    digitalWrite(L_IN3, HIGH); digitalWrite(L_IN4, LOW);
    digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, HIGH);
    digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, HIGH);
    lcdDisplay("TURNING", "RIGHT");
}

void stopMotors() {
    digitalWrite(L_IN1, LOW); digitalWrite(L_IN2, LOW);
    digitalWrite(L_IN3, LOW); digitalWrite(L_IN4, LOW);
    digitalWrite(R_IN1, LOW); digitalWrite(R_IN2, LOW);
    digitalWrite(R_IN3, LOW); digitalWrite(R_IN4, LOW);
    lcdDisplay("SCANNING", "CROP");
}

void pumpOn()  { digitalWrite(PUMP_IN3, HIGH); digitalWrite(PUMP_IN4, LOW); }
void pumpOff() { digitalWrite(PUMP_IN3, LOW);  digitalWrite(PUMP_IN4, LOW); }

void sprayNormal() {
    showLeafDetectionSequence();
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, HIGH);
    lcdDisplay("SPRAYING", "NORMAL");
    pumpOn(); sprayStartTime = millis(); sprayDuration = 2000; spraying = true; sprayStatus = "NORMAL";
}

void sprayModerate() {
    showLeafDetectionSequence();
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, HIGH); digitalWrite(GREEN_LED, LOW);
    lcdDisplay("SPRAYING", "MODERATE");
    pumpOn(); sprayStartTime = millis(); sprayDuration = 4000; spraying = true; sprayStatus = "MODERATE";
}

void sprayHigh() {
    showLeafDetectionSequence();
    digitalWrite(RED_LED, HIGH); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);
    lcdDisplay("SPRAYING", "HIGH");
    pumpOn(); sprayStartTime = millis(); sprayDuration = 6000; spraying = true; sprayStatus = "HIGH";
}

void stopSpray() {
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);
    pumpOff(); spraying = false; sprayStatus = "OFF";
    lcdDisplay("SPRAY", "COMPLETE"); delay(1000); lcdDisplay("SCANNING", "CROP");
}

void updateSprayTimer() {
    if (spraying && (millis() - sprayStartTime >= sprayDuration)) stopSpray();
}

void setServoAngle(int angle) {
    servoAngle = constrain(angle, 0, 180);
    probeServo.write(servoAngle);
}

int readAdcAverage(int pin, int samples = 10) {
    long total = 0;
    for (int i = 0; i < samples; i++) {
        total += analogRead(pin);
        delay(5);
    }
    return total / samples;
}

bool isSoilProbeInserted() {
    return servoAngle >= SOIL_PROBE_INSERTED_ANGLE;
}

void updateSoilMoisture() {
    if (!isSoilProbeInserted()) {
        soilReadingAvailable = false;
        probeWasInserted = false;
        return;
    }
    if (!probeWasInserted) {
        probeWasInserted = true;
        soilReadingAvailable = false;
        probeInsertedAt = millis();
        lastSoilRead = 0;
    }
    if (millis() - probeInsertedAt < PROBE_SETTLE_TIME) return;

    if (millis() - lastSoilRead >= SOIL_READ_INTERVAL || lastSoilRead == 0) {
        lastSoilRead = millis();
        soilRawValue = readAdcAverage(SOIL_SENSOR_PIN);
        soilReadingAvailable = true;
        soilMoisturePercent = map(soilRawValue, SOIL_DRY_VALUE, SOIL_WET_VALUE, 0, 100);
        soilMoisturePercent = constrain(soilMoisturePercent, 0, 100);
    }
}

bool sendIrrigationCommand(const char *endpoint) {
    if (WiFi.status() != WL_CONNECTED) return false;
    HTTPClient http;
    String url = String("http://") + IRRIGATION_C3_IP + "/" + endpoint;
    http.begin(url);
    http.setTimeout(3000);
    int code = http.GET();
    http.end();
    return (code == HTTP_CODE_OK);
}

void updateAutomaticIrrigation() {
    if (!isSoilProbeInserted()) {
        if (irrigationPumpCommandedOn && millis() - lastIrrigationAttempt >= IRRIGATION_RETRY_INTERVAL) {
            lastIrrigationAttempt = millis();
            if (sendIrrigationCommand("water_off")) irrigationPumpCommandedOn = false;
        }
        return;
    }
    if (!soilReadingAvailable) return;
    bool requestWaterOn  = (soilMoisturePercent < IRRIGATION_DRY_THRESHOLD) && !irrigationPumpCommandedOn;
    bool requestWaterOff = (soilMoisturePercent >= IRRIGATION_WET_THRESHOLD) && irrigationPumpCommandedOn;
    if (!requestWaterOn && !requestWaterOff) return;
    if (millis() - lastIrrigationAttempt < IRRIGATION_RETRY_INTERVAL) return;
    lastIrrigationAttempt = millis();
    if (requestWaterOn && sendIrrigationCommand("water_on")) irrigationPumpCommandedOn = true;
    else if (requestWaterOff && sendIrrigationCommand("water_off")) irrigationPumpCommandedOn = false;
}

// =====================================================
// AGRICONNECT AI TELEMETRY SENDER (NEW)
// =====================================================

void sendTelemetryToAgriConnect() {
    if (WiFi.status() != WL_CONNECTED) return;
    if (millis() - lastTelemetryPost < TELEMETRY_INTERVAL) return;

    // Only send real readings when at least one real sensor value is ready
    bool hasSoil = isSoilProbeInserted() && soilReadingAvailable;
    bool hasGas  = ENABLE_GAS_SENSOR;
    if (!hasSoil && !hasGas) return;

    lastTelemetryPost = millis();

    String json = "{";
    bool first = true;
    if (hasSoil) {
        json += "\"soil_raw\":" + String(soilRawValue);
        json += ",\"moisture\":" + String(soilMoisturePercent);
        json += ",\"probe_inserted\":true";
        first = false;
    }
    if (hasGas) {
        gasRawValue = readAdcAverage(GAS_SENSOR_PIN);
        if (!first) json += ",";
        json += "\"gas_raw\":" + String(gasRawValue);
        first = false;
    }
    if (LISTING_ID > 0) {
        json += ",\"listing_id\":" + String(LISTING_ID);
    }
    json += "}";

    HTTPClient http;
    http.begin(AGRICONNECT_URL);
    http.setTimeout(3000);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.POST(json);
    Serial.printf("AgriConnect POST -> %d : %s\n", code, json.c_str());
    http.end();
}

void connectWiFi() {
    lcdDisplay("SMART AGRI", "CONNECTING...");
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    unsigned long startTime = millis();
    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        if (millis() - startTime > 20000) {
            lcdDisplay("NETWORK", "ERROR");
            delay(1500);
            return;
        }
    }
    Serial.print("Wi-Fi IP: "); Serial.println(WiFi.localIP());
}

void handleRoot() { server.send(200, "text/plain", "Smart Agri Robot + AgriConnect Telemetry Active"); }
void handleForward()       { forward(); server.send(200, "text/plain", "MOVING FORWARD"); }
void handleBackward()      { backward(); server.send(200, "text/plain", "MOVING BACKWARD"); }
void handleLeft()          { left(); server.send(200, "text/plain", "TURNING LEFT"); }
void handleRight()         { right(); server.send(200, "text/plain", "TURNING RIGHT"); }
void handleStop()          { stopMotors(); server.send(200, "text/plain", "SCANNING CROP"); }
void handleSprayNormal()   { sprayNormal(); server.send(200, "text/plain", "NORMAL SPRAY"); }
void handleSprayModerate() { sprayModerate(); server.send(200, "text/plain", "MODERATE SPRAY"); }
void handleSprayHigh()     { sprayHigh(); server.send(200, "text/plain", "HIGH SPRAY"); }
void handleSprayStop()     { stopSpray(); server.send(200, "text/plain", "SPRAY COMPLETE"); }
void handleServo() {
    if (!server.hasArg("angle")) { server.send(400, "text/plain", "Missing angle"); return; }
    setServoAngle(constrain(server.arg("angle").toInt(), 0, 180));
    server.send(200, "text/plain", "SOIL PROBE SERVO MOVED TO " + String(servoAngle) + " DEGREES");
}
void handleSoil() {
    String json = "{\"probeInserted\":" + String(probeInsertedAt ? "true" : "false") +
                  ",\"valid\":" + String(soilReadingAvailable ? "true" : "false") +
                  ",\"raw\":" + String(soilRawValue) +
                  ",\"moisture\":" + String(soilMoisturePercent) + "}";
    server.send(200, "application/json", json);
}
void handleTest()     { server.send(200, "text/plain", "ESP32 WEB SERVER WORKING"); }
void handleNotFound() { server.send(404, "text/plain", "404 - Not Found"); }

// =====================================================
// AUTONOMOUS NAVIGATION: NEO-6M GPS + MPU6050 + HC-SR04
// =====================================================

#define GPS_RX_PIN    16   // Connect NEO-6M TX -> ESP32 GPIO 16
#define TRIG_PIN       5   // HC-SR04 TRIG
#define ECHO_PIN      35   // HC-SR04 ECHO (use 1k/2k voltage divider from 5V -> 3.3V!)
#define MPU_ADDR    0x68   // Shares I2C bus (SDA=21, SCL=22) with LCD

TinyGPSPlus gps;
HardwareSerial gpsSerial(2);

float mpuHeadingDeg = 0.0f;
float mpuGyroZBias  = 0.0f;
bool  mpuReady      = false;
unsigned long lastMpuUs = 0;

double targetLat = 0.0, targetLon = 0.0;
bool   hasTarget = false;
String botStatus = "IDLE"; // IDLE | GPS_NAV | AVOIDING | ARRIVED | STOPPED
float  lastObstacleCm = 150.0f;
float  lastDistanceM  = 0.0f;

unsigned long lastBotPoll = 0;
unsigned long lastBotPost = 0;
unsigned long avoidStepMs = 0;
int avoidPhase = 0; // 0=none, 1=backing, 2=turning, 3=passing

void initMPU6050() {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x6B); // PWR_MGMT_1
    Wire.write(0x00); // wake up
    if (Wire.endTransmission() != 0) { mpuReady = false; return; }
    // Quick stationary Z-bias calibration
    long sum = 0;
    for (int i = 0; i < 100; i++) {
        Wire.beginTransmission(MPU_ADDR);
        Wire.write(0x47); // GYRO_ZOUT_H
        Wire.endTransmission(false);
        Wire.requestFrom(MPU_ADDR, 2, true);
        int16_t gz = (Wire.read() << 8) | Wire.read();
        sum += gz;
        delay(3);
    }
    mpuGyroZBias = sum / 100.0f;
    lastMpuUs = micros();
    mpuReady = true;
}

void updateMPUHeading() {
    if (!mpuReady) return;
    unsigned long now = micros();
    float dt = (now - lastMpuUs) / 1000000.0f;
    lastMpuUs = now;
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x47);
    if (Wire.endTransmission(false) != 0) return;
    Wire.requestFrom(MPU_ADDR, 2, true);
    if (Wire.available() < 2) return;
    int16_t gz = (Wire.read() << 8) | Wire.read();
    float degPerSec = (gz - mpuGyroZBias) / 131.0f; // +/-250 dps scale
    if (fabs(degPerSec) > 0.4f) {
        mpuHeadingDeg += degPerSec * dt;
        while (mpuHeadingDeg >= 360.0f) mpuHeadingDeg -= 360.0f;
        while (mpuHeadingDeg < 0.0f) mpuHeadingDeg += 360.0f;
    }
}

float readUltrasonicCm() {
    digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);
    long dur = pulseIn(ECHO_PIN, HIGH, 25000);
    if (dur <= 0) return 200.0f;
    return (dur * 0.0343f) / 2.0f;
}

String extractJsonStr(const String &body, const char *key) {
    String pat = String("\"") + key + "\":\"";
    int idx = body.indexOf(pat);
    if (idx < 0) return "";
    int start = idx + pat.length();
    int end = body.indexOf('"', start);
    return (end > start) ? body.substring(start, end) : "";
}

double extractJsonNum(const String &body, const char *key, bool &found) {
    String pat = String("\"") + key + "\":";
    int idx = body.indexOf(pat);
    if (idx < 0) { found = false; return 0.0; }
    int start = idx + pat.length();
    if (body.substring(start, start + 4) == "null") { found = false; return 0.0; }
    found = true;
    return body.substring(start).toDouble();
}

void pollBotCommand() {
    if (WiFi.status() != WL_CONNECTED || millis() - lastBotPoll < 1200) return;
    lastBotPoll = millis();
    HTTPClient http;
    http.begin(String(AGRICONNECT_BASE) + "/api/bot/command");
    http.setTimeout(2500);
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.GET();
    if (code == HTTP_CODE_OK) {
        String res = http.getString();
        String cmd = extractJsonStr(res, "command");
        bool fLat = false, fLon = false;
        double lat = extractJsonNum(res, "target_lat", fLat);
        double lon = extractJsonNum(res, "target_lon", fLon);
        if (cmd == "STOP" || cmd == "IDLE") {
            hasTarget = false; avoidPhase = 0; stopMotors();
            botStatus = (cmd == "IDLE") ? "IDLE" : "STOPPED";
        } else if (cmd == "SPRAY") {
            sprayNormal();
        } else if (cmd == "PROBE") {
            setServoAngle(SOIL_PROBE_INSERTED_ANGLE);
        } else if (cmd == "GO" && fLat && fLon) {
            targetLat = lat; targetLon = lon; hasTarget = true;
            if (botStatus != "AVOIDING") botStatus = "GPS_NAV";
        }
    }
    http.end();
}

void postBotTelemetry(bool clearCmd = false) {
    if (WiFi.status() != WL_CONNECTED || millis() - lastBotPost < 1200) return;
    lastBotPost = millis();
    String json = "{";
    if (gps.location.isValid()) {
        json += "\"bot_lat\":" + String(gps.location.lat(), 6) + ",";
        json += "\"bot_lon\":" + String(gps.location.lng(), 6) + ",";
    }
    json += "\"heading\":" + String(mpuHeadingDeg, 1) + ",";
    json += "\"distance_m\":" + String(lastDistanceM, 1) + ",";
    json += "\"obstacle_cm\":" + String(lastObstacleCm, 0) + ",";
    json += "\"status\":\"" + botStatus + "\",";
    json += "\"pump_on\":" + String(irrigationPumpCommandedOn ? "true" : "false") + ",";
    json += "\"spray_on\":" + String(spraying ? "true" : "false");
    if (soilReadingAvailable) json += ",\"moisture\":" + String(soilMoisturePercent);
    if (clearCmd) json += ",\"clear_command\":true";
    json += "}";

    HTTPClient http;
    http.begin(String(AGRICONNECT_BASE) + "/api/bot/telemetry");
    http.setTimeout(2500);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    http.POST(json);
    http.end();
}

void updateAutonomousNav() {
    while (gpsSerial.available() > 0) gps.encode(gpsSerial.read());
    updateMPUHeading();
    if (!hasTarget) return;

    lastObstacleCm = readUltrasonicCm();

    // 1. Ultrasonic Obstacle Avoidance State Machine (< 40 cm trigger, > 55 cm clear)
    if (avoidPhase == 0 && lastObstacleCm < 40.0f) {
        avoidPhase = 1; avoidStepMs = millis(); botStatus = "AVOIDING";
        backward();
        return;
    }
    if (avoidPhase == 1) {
        if (millis() - avoidStepMs >= 350) { avoidPhase = 2; avoidStepMs = millis(); right(); }
        return;
    }
    if (avoidPhase == 2) {
        if (lastObstacleCm > 55.0f || millis() - avoidStepMs >= 1500) {
            avoidPhase = 3; avoidStepMs = millis(); forward();
        }
        return;
    }
    if (avoidPhase == 3) {
        if (millis() - avoidStepMs >= 1500) { avoidPhase = 0; botStatus = "GPS_NAV"; }
        return;
    }

    // 2. GPS Waypoint Guidance + 2.0 m Auto-Arrival Cutoff
    if (!gps.location.isValid()) return; // Waiting for outdoor GPS fix
    lastDistanceM = (float)TinyGPSPlus::distanceBetween(gps.location.lat(), gps.location.lng(), targetLat, targetLon);
    if (lastDistanceM <= 2.0f) {
        stopMotors();
        hasTarget = false;
        botStatus = "ARRIVED";
        lcdDisplay("ARRIVED AT PIN", "PROBING SOIL...");
        setServoAngle(SOIL_PROBE_INSERTED_ANGLE); // Dip soil probe on arrival
        postBotTelemetry(true);
        return;
    }

    double targetCourse = TinyGPSPlus::courseTo(gps.location.lat(), gps.location.lng(), targetLat, targetLon);
    float currentHeading = gps.course.isValid() && gps.speed.kmph() > 0.8 ? (float)gps.course.deg() : mpuHeadingDeg;
    float err = (float)targetCourse - currentHeading;
    while (err > 180.0f) err -= 360.0f;
    while (err < -180.0f) err += 360.0f;

    if (err > 55.0f)       right();
    else if (err < -55.0f) left();
    else                   forward();
}

void setup() {
    Serial.begin(115200);
    gpsSerial.begin(9600, SERIAL_8N1, GPS_RX_PIN, -1);
    pinMode(TRIG_PIN, OUTPUT); pinMode(ECHO_PIN, INPUT);
    pinMode(PUMP_IN3, OUTPUT); pinMode(PUMP_IN4, OUTPUT); pumpOff();
    pinMode(L_IN1, OUTPUT); pinMode(L_IN2, OUTPUT); pinMode(L_IN3, OUTPUT); pinMode(L_IN4, OUTPUT);
    pinMode(R_IN1, OUTPUT); pinMode(R_IN2, OUTPUT); pinMode(R_IN3, OUTPUT); pinMode(R_IN4, OUTPUT);
    pinMode(RED_LED, OUTPUT); pinMode(YELLOW_LED, OUTPUT); pinMode(GREEN_LED, OUTPUT);
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);

    analogReadResolution(12);
    pinMode(SOIL_SENSOR_PIN, INPUT);
    if (ENABLE_GAS_SENSOR) pinMode(GAS_SENSOR_PIN, INPUT);

    probeServo.setPeriodHertz(50);
    probeServo.attach(SERVO_PIN, 500, 2400);
    setServoAngle(90);

    detectLCD();
    initMPU6050();
    if (lcdFound) showStartupSequence();
    stopMotors();
    connectWiFi();

    server.on("/", handleRoot);
    server.on("/forward", handleForward);
    server.on("/backward", handleBackward);
    server.on("/left", handleLeft);
    server.on("/right", handleRight);
    server.on("/stop", handleStop);
    server.on("/spray_normal", handleSprayNormal);
    server.on("/spray_moderate", handleSprayModerate);
    server.on("/spray_high", handleSprayHigh);
    server.on("/spray_stop", handleSprayStop);
    server.on("/servo", handleServo);
    server.on("/soil", handleSoil);
    server.on("/test", handleTest);
    server.onNotFound(handleNotFound);
    server.begin();
    lcdDisplay("AUTONOMOUS", "MODE");
}

void loop() {
    server.handleClient();
    updateSprayTimer();
    updateSoilMoisture();
    updateAutomaticIrrigation();
    pollBotCommand();
    updateAutonomousNav();
    postBotTelemetry();
    sendTelemetryToAgriConnect();
}
