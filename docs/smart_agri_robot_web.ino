#include <Arduino.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <WebServer.h>
#include <WiFi.h>
#include <ESP32Servo.h>   // Install the "ESP32Servo" library
#include <DHT.h>          // Install "DHT sensor library" (Adafruit) and "Adafruit Unified Sensor"

// =====================================================
// Wi-Fi
// =====================================================

const char *WIFI_SSID = "Hello";
const char *WIFI_PASSWORD = "sharath12";

WebServer server(80);

// Sends a reply with the CORS header so the AgriConnect web app can read it.
void corsSend(int code, const char *type, const String &body)
{
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.send(code, type, body);
}

// =====================================================
// SERVO + SOIL MOISTURE SENSOR
// =====================================================

#define SERVO_PIN 14
#define SOIL_SENSOR_PIN 34   // Analog output (AO) from resistive sensor

Servo probeServo;
int servoAngle = 90;          // Initial servo position

const int SOIL_DRY_VALUE = 3200;
const int SOIL_WET_VALUE = 1500;

int soilRawValue = 0;
int soilMoisturePercent = 0;
unsigned long lastSoilRead = 0;
const unsigned long SOIL_READ_INTERVAL = 2000;

// =====================================================
// DHT22 TEMPERATURE + HUMIDITY SENSOR
// =====================================================

#define DHT_PIN 5

DHT dht22(DHT_PIN, DHT22);
DHT dht11(DHT_PIN, DHT11);

int dhtModel = 0;             // 0 = not found yet, 22 = DHT22, 11 = DHT11

float temperature = 0;
float humidity = 0;
bool dhtValid = false;

unsigned long lastDhtRead = 0;
const unsigned long DHT_READ_INTERVAL = 2000;

// =====================================================
// MQ-3 GAS SENSOR
// =====================================================

#define GAS_SENSOR_PIN 36

int gasRawValue = 0;
float gasVoltage = 0;
int gasPercent = 0;

unsigned long lastGasRead = 0;
const unsigned long GAS_READ_INTERVAL = 2000;
const unsigned long GAS_WARMUP_TIME = 180000;   // 3 minutes

// =====================================================
// MOTOR PINS + PWM SPEED CONTROL
// =====================================================

// LEFT MOTOR DRIVER
#define L_IN1 23
#define L_IN2 19
#define L_IN3 13
#define L_IN4 27

// RIGHT MOTOR DRIVER
#define R_IN1 25
#define R_IN2 26
#define R_IN3 32
#define R_IN4 33

// Adjustable motor speed (0 to 255). Default 200 (~78% speed).
int motorSpeed = 200;
String currentMotion = "stopped";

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

// =====================================================
// SPRAY VARIABLES
// =====================================================

bool spraying = false;
unsigned long sprayStartTime = 0;
unsigned long sprayDuration = 0;
String sprayStatus = "OFF";

// =====================================================
// LCD DETECTION & DISPLAY
// =====================================================

bool detectLCD()
{
    Wire.begin(LCD_SDA, LCD_SCL);
    byte foundAddress = 0;
    for (byte address = 1; address < 127; address++)
    {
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

void lcdDisplay(String line1, String line2 = "")
{
    if (!lcdFound) return;
    lcd->clear();
    lcd->setCursor(0, 0);
    lcd->print(line1.substring(0, 16));
    lcd->setCursor(0, 1);
    lcd->print(line2.substring(0, 16));
}

void showStartupSequence()
{
    lcdDisplay("SMART AGRI", "INITIALIZING"); delay(1500);
    lcdDisplay("SYSTEM", "READY"); delay(1200);
    lcdDisplay("AUTONOMOUS", "MODE"); delay(1500);
}

void showLeafDetectionSequence()
{
    lcdDisplay("SCANNING", "CROP"); delay(1200);
    lcdDisplay("LEAF", "DETECTED"); delay(1000);
    lcdDisplay("PHOTO", "CAPTURED"); delay(1000);
    lcdDisplay("ANALYZING", "LEAF..."); delay(1200);
}

// =====================================================
// MOTOR FUNCTIONS (PWM SPEED ADJUSTABLE)
// =====================================================

void forward()
{
    currentMotion = "forward";
    analogWrite(L_IN1, motorSpeed); analogWrite(L_IN2, 0);
    analogWrite(L_IN3, motorSpeed); analogWrite(L_IN4, 0);
    analogWrite(R_IN1, motorSpeed); analogWrite(R_IN2, 0);
    analogWrite(R_IN3, motorSpeed); analogWrite(R_IN4, 0);
    Serial.printf("MOTOR: FORWARD (speed=%d)\n", motorSpeed);
    lcdDisplay("MOVING FORWARD", "SPD: " + String((motorSpeed * 100) / 255) + "%");
}

void backward()
{
    currentMotion = "backward";
    analogWrite(L_IN1, 0); analogWrite(L_IN2, motorSpeed);
    analogWrite(L_IN3, 0); analogWrite(L_IN4, motorSpeed);
    analogWrite(R_IN1, 0); analogWrite(R_IN2, motorSpeed);
    analogWrite(R_IN3, 0); analogWrite(R_IN4, motorSpeed);
    Serial.printf("MOTOR: BACKWARD (speed=%d)\n", motorSpeed);
    lcdDisplay("MOVING BACK", "SPD: " + String((motorSpeed * 100) / 255) + "%");
}

void left()
{
    currentMotion = "left";
    analogWrite(L_IN1, 0);          analogWrite(L_IN2, motorSpeed);
    analogWrite(L_IN3, 0);          analogWrite(L_IN4, motorSpeed);
    analogWrite(R_IN1, motorSpeed); analogWrite(R_IN2, 0);
    analogWrite(R_IN3, motorSpeed); analogWrite(R_IN4, 0);
    Serial.printf("MOTOR: LEFT (speed=%d)\n", motorSpeed);
    lcdDisplay("TURNING LEFT", "SPD: " + String((motorSpeed * 100) / 255) + "%");
}

void right()
{
    currentMotion = "right";
    analogWrite(L_IN1, motorSpeed); analogWrite(L_IN2, 0);
    analogWrite(L_IN3, motorSpeed); analogWrite(L_IN4, 0);
    analogWrite(R_IN1, 0);          analogWrite(R_IN2, motorSpeed);
    analogWrite(R_IN3, 0);          analogWrite(R_IN4, motorSpeed);
    Serial.printf("MOTOR: RIGHT (speed=%d)\n", motorSpeed);
    lcdDisplay("TURNING RIGHT", "SPD: " + String((motorSpeed * 100) / 255) + "%");
}

void stopMotors()
{
    currentMotion = "stopped";
    analogWrite(L_IN1, 0); analogWrite(L_IN2, 0);
    analogWrite(L_IN3, 0); analogWrite(L_IN4, 0);
    analogWrite(R_IN1, 0); analogWrite(R_IN2, 0);
    analogWrite(R_IN3, 0); analogWrite(R_IN4, 0);
    Serial.println("MOTOR: STOP");
    lcdDisplay("SCANNING", "CROP");
}

void applyCurrentSpeed()
{
    if (currentMotion == "forward") forward();
    else if (currentMotion == "backward") backward();
    else if (currentMotion == "left") left();
    else if (currentMotion == "right") right();
}

// =====================================================
// PUMP & SPRAY CONTROL
// =====================================================

void pumpOn()  { digitalWrite(PUMP_IN3, HIGH); digitalWrite(PUMP_IN4, LOW); }
void pumpOff() { digitalWrite(PUMP_IN3, LOW);  digitalWrite(PUMP_IN4, LOW); }

void sprayNormal()
{
    showLeafDetectionSequence();
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, HIGH);
    lcdDisplay("SPRAYING", "NORMAL");
    pumpOn();
    sprayStartTime = millis();
    sprayDuration = 2000;
    spraying = true;
    sprayStatus = "NORMAL";
}

void sprayModerate()
{
    showLeafDetectionSequence();
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, HIGH); digitalWrite(GREEN_LED, LOW);
    lcdDisplay("SPRAYING", "MODERATE");
    pumpOn();
    sprayStartTime = millis();
    sprayDuration = 4000;
    spraying = true;
    sprayStatus = "MODERATE";
}

void sprayHigh()
{
    showLeafDetectionSequence();
    digitalWrite(RED_LED, HIGH); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);
    lcdDisplay("SPRAYING", "HIGH");
    pumpOn();
    sprayStartTime = millis();
    sprayDuration = 6000;
    spraying = true;
    sprayStatus = "HIGH";
}

void stopSpray()
{
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);
    pumpOff();
    spraying = false;
    sprayStatus = "OFF";
    lcdDisplay("SPRAY", "COMPLETE");
    delay(1000);
    lcdDisplay("SCANNING", "CROP");
}

void updateSprayTimer()
{
    if (spraying && (millis() - sprayStartTime >= sprayDuration)) stopSpray();
}

// =====================================================
// SENSORS: SERVO + SOIL + GAS + DHT
// =====================================================

void setServoAngle(int angle)
{
    servoAngle = constrain(angle, 0, 180);
    probeServo.write(servoAngle);
}

int readSoilRaw()
{
    long total = 0;
    for (int i = 0; i < 10; i++) { total += analogRead(SOIL_SENSOR_PIN); delay(5); }
    return total / 10;
}

void updateSoilMoisture()
{
    if (millis() - lastSoilRead >= SOIL_READ_INTERVAL || lastSoilRead == 0)
    {
        lastSoilRead = millis();
        soilRawValue = readSoilRaw();
        soilMoisturePercent = constrain(map(soilRawValue, SOIL_DRY_VALUE, SOIL_WET_VALUE, 0, 100), 0, 100);
    }
}

int readGasRaw()
{
    long total = 0;
    for (int i = 0; i < 10; i++) { total += analogRead(GAS_SENSOR_PIN); delay(2); }
    return total / 10;
}

void updateGasSensor()
{
    if (millis() - lastGasRead >= GAS_READ_INTERVAL || lastGasRead == 0)
    {
        lastGasRead = millis();
        gasRawValue = readGasRaw();
        gasVoltage = gasRawValue * (3.3 / 4095.0);
        gasPercent = (gasRawValue * 100) / 4095;
    }
}

bool readDht(DHT &sensor, float &h, float &t)
{
    h = sensor.readHumidity();
    t = sensor.readTemperature();
    return !isnan(h) && !isnan(t);
}

void updateDht()
{
    if (millis() - lastDhtRead >= DHT_READ_INTERVAL || lastDhtRead == 0)
    {
        lastDhtRead = millis();
        float nh = 0, nt = 0;
        bool ok = false;
        if (dhtModel == 22 || dhtModel == 0) { ok = readDht(dht22, nh, nt); if (ok) dhtModel = 22; }
        if (!ok && (dhtModel == 11 || dhtModel == 0)) { ok = readDht(dht11, nh, nt); if (ok) dhtModel = 11; }
        if (ok) { humidity = nh; temperature = nt; dhtValid = true; }
        else { dhtValid = false; dhtModel = 0; }
    }
}

// =====================================================
// WIFI
// =====================================================

void connectWiFi()
{
    lcdDisplay("SMART AGRI", "CONNECTING...");
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    unsigned long startTime = millis();
    while (WiFi.status() != WL_CONNECTED)
    {
        delay(500);
        if (millis() - startTime > 20000) { lcdDisplay("NETWORK", "ERROR"); delay(1500); return; }
    }
    Serial.print("IP Address: "); Serial.println(WiFi.localIP());
}

// =====================================================
// WEB PAGE (with Speed Slider)
// =====================================================

void handleRoot()
{
    String html = R"rawliteral(
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Smart Agri Robot</title>
<style>
body { font-family: Arial; text-align: center; background: #f2f2f2; margin: 0; padding: 20px; }
button { width: 140px; height: 55px; margin: 6px; font-size: 16px; font-weight: bold; border: none; border-radius: 12px; cursor: pointer; }
.motor { background: #2196F3; color: white; }
.stop { background: #f44336; color: white; }
.normal { background: #4CAF50; color: white; }
.moderate { background: #FFC107; color: black; }
.high { background: #F44336; color: white; }
.spraystop { background: #555; color: white; }
.soil-panel { max-width: 520px; margin: 18px auto; padding: 16px; background: white; border-radius: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.10); }
input[type=range] { width: 90%; margin: 12px 0; }
</style>
</head>
<body>
<h1>Smart Agri Robot</h1>
<div class="soil-panel">
  <h3>Motor Speed: <span id="spdVal">78%</span></h3>
  <input type="range" id="spdSlider" min="30" max="100" value="78"
         oninput="document.getElementById('spdVal').innerText=this.value+'%'"
         onchange="sendCommand('/speed?pct='+this.value)">
</div>
<div><button class="motor" onclick="sendCommand('/forward')">FORWARD</button></div>
<div>
  <button class="motor" onclick="sendCommand('/left')">LEFT</button>
  <button class="stop" onclick="sendCommand('/stop')">STOP</button>
  <button class="motor" onclick="sendCommand('/right')">RIGHT</button>
</div>
<div><button class="motor" onclick="sendCommand('/backward')">BACKWARD</button></div>
<hr>
<h2>Spray Control</h2>
<button class="normal" onclick="sendCommand('/spray_normal')">NORMAL (2s)</button>
<button class="moderate" onclick="sendCommand('/spray_moderate')">MODERATE (4s)</button>
<button class="high" onclick="sendCommand('/spray_high')">HIGH (6s)</button>
<button class="spraystop" onclick="sendCommand('/spray_stop')">STOP SPRAY</button>
<div id="status" style="margin-top:16px;font-weight:bold">Status: Ready</div>
<script>
function sendCommand(cmd) {
  fetch(cmd).then(r => r.text()).then(d => document.getElementById('status').innerText = 'Status: ' + d);
}
</script>
</body>
</html>
)rawliteral";
    server.send(200, "text/html", html);
}

// =====================================================
// WEB HANDLERS
// =====================================================

void handleForward()  { forward();    corsSend(200, "text/plain", "MOVING FORWARD"); }
void handleBackward() { backward();   corsSend(200, "text/plain", "MOVING BACKWARD"); }
void handleLeft()     { left();       corsSend(200, "text/plain", "TURNING LEFT"); }
void handleRight()    { right();      corsSend(200, "text/plain", "TURNING RIGHT"); }
void handleStop()     { stopMotors(); corsSend(200, "text/plain", "SCANNING CROP"); }

void handleSpeed()
{
    if (server.hasArg("val"))
    {
        motorSpeed = constrain(server.arg("val").toInt(), 0, 255);
    }
    else if (server.hasArg("pct"))
    {
        int pct = constrain(server.arg("pct").toInt(), 0, 100);
        motorSpeed = map(pct, 0, 100, 0, 255);
    }
    else
    {
        corsSend(400, "text/plain", "Missing val or pct");
        return;
    }
    applyCurrentSpeed();
    corsSend(200, "text/plain", "SPEED SET TO " + String((motorSpeed * 100) / 255) + "% (" + String(motorSpeed) + "/255)");
}

void handleSprayNormal()   { sprayNormal();   corsSend(200, "text/plain", "NORMAL SPRAY"); }
void handleSprayModerate() { sprayModerate(); corsSend(200, "text/plain", "MODERATE SPRAY"); }
void handleSprayHigh()     { sprayHigh();     corsSend(200, "text/plain", "HIGH SPRAY"); }
void handleSprayStop()     { stopSpray();     corsSend(200, "text/plain", "SPRAY COMPLETE"); }

void handleServo()
{
    if (!server.hasArg("angle")) { corsSend(400, "text/plain", "Missing angle"); return; }
    setServoAngle(server.arg("angle").toInt());
    corsSend(200, "text/plain", "SERVO " + String(servoAngle) + " DEG");
}

void handleSoil()
{
    updateSoilMoisture();
    corsSend(200, "application/json", "{\"raw\":" + String(soilRawValue) + ",\"moisture\":" + String(soilMoisturePercent) + "}");
}

void handleGas()
{
    updateGasSensor();
    corsSend(200, "application/json", "{\"gasRaw\":" + String(gasRawValue) + ",\"gasVoltage\":" + String(gasVoltage, 3) + ",\"gasPercent\":" + String(gasPercent) + ",\"warmingUp\":" + String(millis() < GAS_WARMUP_TIME ? "true" : "false") + "}");
}

void handleEnvironment()
{
    updateGasSensor();
    updateDht();
    corsSend(200, "application/json", "{\"temperature\":" + String(temperature, 1) + ",\"humidity\":" + String(humidity, 1) + ",\"dhtValid\":" + String(dhtValid ? "true" : "false") + ",\"dhtModel\":" + String(dhtModel) + ",\"gasRaw\":" + String(gasRawValue) + ",\"gasVoltage\":" + String(gasVoltage, 3) + ",\"gasPercent\":" + String(gasPercent) + ",\"warmingUp\":" + String(millis() < GAS_WARMUP_TIME ? "true" : "false") + "}");
}

void handleTest()     { corsSend(200, "text/plain", "ESP32 WEB SERVER WORKING"); }
void handleNotFound() { corsSend(404, "text/plain", "404 - Not Found"); }

// =====================================================
// SETUP & LOOP
// =====================================================

void setup()
{
    Serial.begin(115200);

    pinMode(PUMP_IN3, OUTPUT); pinMode(PUMP_IN4, OUTPUT); pumpOff();
    pinMode(L_IN1, OUTPUT); pinMode(L_IN2, OUTPUT); pinMode(L_IN3, OUTPUT); pinMode(L_IN4, OUTPUT);
    pinMode(R_IN1, OUTPUT); pinMode(R_IN2, OUTPUT); pinMode(R_IN3, OUTPUT); pinMode(R_IN4, OUTPUT);
    stopMotors();

    pinMode(RED_LED, OUTPUT); pinMode(YELLOW_LED, OUTPUT); pinMode(GREEN_LED, OUTPUT);
    digitalWrite(RED_LED, LOW); digitalWrite(YELLOW_LED, LOW); digitalWrite(GREEN_LED, LOW);

    analogReadResolution(12);
    pinMode(SOIL_SENSOR_PIN, INPUT);
    pinMode(GAS_SENSOR_PIN, INPUT);
    analogSetPinAttenuation(GAS_SENSOR_PIN, ADC_11db);
    analogSetPinAttenuation(SOIL_SENSOR_PIN, ADC_11db);

    dht22.begin();
    dht11.begin();

    probeServo.setPeriodHertz(50);
    probeServo.attach(SERVO_PIN, 500, 2400);
    setServoAngle(90);

    detectLCD();
    if (lcdFound) showStartupSequence();
    connectWiFi();

    server.on("/", handleRoot);
    server.on("/forward", handleForward);
    server.on("/backward", handleBackward);
    server.on("/left", handleLeft);
    server.on("/right", handleRight);
    server.on("/stop", handleStop);
    server.on("/speed", handleSpeed);
    server.on("/spray_normal", handleSprayNormal);
    server.on("/spray_moderate", handleSprayModerate);
    server.on("/spray_high", handleSprayHigh);
    server.on("/spray_stop", handleSprayStop);
    server.on("/servo", handleServo);
    server.on("/soil", handleSoil);
    server.on("/gas", handleGas);
    server.on("/environment", handleEnvironment);
    server.on("/test", handleTest);
    server.onNotFound(handleNotFound);

    server.begin();
    lcdDisplay("AUTONOMOUS", "MODE");
}

void loop()
{
    server.handleClient();
    updateSprayTimer();
    updateSoilMoisture();
    updateGasSensor();
    updateDht();
}
