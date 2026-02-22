/*
  ESP32 + PZEM-004T Sensor → WiFi WebSocket to Dashboard Backend
  ---------------------------------------------------------------
  Reads: Voltage, Current, Power, Frequency, Power Factor
  Connects to WebSocket: ws://<PC_IP>:8000/ws
  Sends JSON sensor data every 5 seconds.

  ⚠️ BEFORE FLASHING — install library:
    Arduino IDE → Sketch → Include Library → Manage Libraries
    Search: "WebSockets" by Markus Sattler → Install

  ⚠️ FILL IN BEFORE FLASHING:
    - WIFI_SSID    : Your WiFi network name
    - WIFI_PASS    : Your WiFi password
    - SERVER_IP    : Your PC's local IP (run `hostname -I` on Linux)
    - SERVER_PORT  : Leave as 8000 (matches backend.py)
    - POLE_ID      : The pole ID matching the database (e.g. "P_CHE_Z1_S1_P1")
*/

#include <Arduino.h>
#include <WiFi.h>
#include <WebSocketsClient.h>
#include <PZEM004Tv30.h>
#include "soc/soc.h"           // Brownout fix
#include "soc/rtc_cntl_reg.h"  // Brownout fix

// ─── CONFIG — EDIT THESE ────────────────────────────────────────────────────
const char* WIFI_SSID   = "Infinix NOTE 50X 5G";
const char* WIFI_PASS   = "";
const char* SERVER_IP   = "10.64.233.126";   // Your PC's local IP (run: hostname -I)
const int   SERVER_PORT = 8000;              // Node.js ws handles /ws separately from /socket.io
const char* POLE_ID     = "P_CHE_Z1_S1_P1"; // Match your DB pole_id
// ─────────────────────────────────────────────────────────────────────────────

// PZEM on Serial2 (RX=16, TX=17)
#define PZEM_RX_PIN 16
#define PZEM_TX_PIN 17
PZEM004Tv30 pzem(Serial2, PZEM_RX_PIN, PZEM_TX_PIN);

// Fault thresholds
#define VOLTAGE_LOW  200.0
#define VOLTAGE_HIGH 250.0
#define CURRENT_MAX  50.0

// WebSocket client
WebSocketsClient webSocket;

// Timing
unsigned long lastSendTime = 0;
const unsigned long SEND_INTERVAL_MS = 5000; // Send every 5 seconds

// ─── WebSocket Event Handler ─────────────────────────────────────────────────
void webSocketEvent(WStype_t type, uint8_t* payload, size_t length) {
    switch (type) {
        case WStype_DISCONNECTED:
            Serial.println("[WS] ❌ Disconnected from server. Auto-reconnecting in 5s...");
            break;
        case WStype_CONNECTED:
            Serial.println("[WS] ✅ Connected to backend WebSocket server!");
            Serial.printf("[WS]    ws://%s:%d/ws\n", SERVER_IP, SERVER_PORT);
            break;
        case WStype_TEXT:
            Serial.printf("[WS] Server replied: %s\n", payload);
            break;
        case WStype_ERROR:
            Serial.println("[WS] ⚠️  WebSocket error!");
            break;
        default:
            break;
    }
}

// ─── WiFi Connect ────────────────────────────────────────────────────────────
void connectWiFi() {
    Serial.println("\n==============================");
    Serial.print("[WiFi] Connecting to: ");
    Serial.println(WIFI_SSID);
    WiFi.disconnect(true);
    delay(500);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);

    int tries = 0;
    while (WiFi.status() != WL_CONNECTED) {
        delay(1000);
        tries++;
        int s = WiFi.status();
        Serial.printf("[WiFi] Attempt %d — status=%d ", tries, s);
        // Print human-readable status
        if      (s == WL_NO_SSID_AVAIL)  Serial.println("(SSID not found — check hotspot is ON)");
        else if (s == WL_CONNECT_FAILED) Serial.println("(Wrong password?)");
        else if (s == WL_IDLE_STATUS)    Serial.println("(Idle...)");
        else if (s == WL_DISCONNECTED)   Serial.println("(Disconnected, retrying...)");
        else                             Serial.println();

        if (tries >= 30) {
            Serial.println("[WiFi] 30 attempts failed. Restarting ESP32 in 3s...");
            delay(3000);
            ESP.restart();
        }
    }
    Serial.println("==============================");
    Serial.println("[WiFi] ✅ Connected!");
    Serial.print("[WiFi] IP Address: ");
    Serial.println(WiFi.localIP());
    Serial.print("[WiFi] Signal (RSSI): ");
    Serial.print(WiFi.RSSI());
    Serial.println(" dBm");
    Serial.println("==============================\n");
}

// ─── Setup ───────────────────────────────────────────────────────────────────
void setup() {
    // ─── Disable brownout detector ───────────────────────────────────────────
    // ESP32 resets when WiFi draws high current. This prevents that.
    WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);
    // ─────────────────────────────────────────────────────────────────────────

    Serial.begin(115200);
    Serial2.begin(9600, SERIAL_8N1, PZEM_RX_PIN, PZEM_TX_PIN);

    connectWiFi();

    // Connect WebSocket to ws://<SERVER_IP>:8000/ws
    webSocket.begin(SERVER_IP, SERVER_PORT, "/ws");
    webSocket.onEvent(webSocketEvent);
    webSocket.setReconnectInterval(5000); // Auto-reconnect every 5s if dropped
}

// ─── Main Loop ───────────────────────────────────────────────────────────────
void loop() {
    // Must call this every loop — handles connection, ping/pong, reconnect
    webSocket.loop();

    // Reconnect WiFi if dropped
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("WiFi lost. Reconnecting...");
        connectWiFi();
        return;
    }

    // Send sensor data every SEND_INTERVAL_MS
    unsigned long now = millis();
    if (now - lastSendTime >= SEND_INTERVAL_MS) {
        lastSendTime = now;

        // Read PZEM sensor values
        float voltage   = pzem.voltage();
        float current   = pzem.current();
        float power     = pzem.power();
        float frequency = pzem.frequency();
        float pf        = pzem.pf();

        // Validate readings — NaN means PZEM wiring/communication error
        if (isnan(voltage) || isnan(current) || isnan(power) || isnan(frequency) || isnan(pf)) {
            Serial.println("⚠️  Sensor read error — check PZEM wiring. Skipping send.");
            return;
        }

        // Print to Serial Monitor
        Serial.println("─────────────────────────────");
        Serial.printf("Voltage     : %.2f V\n",  voltage);
        Serial.printf("Current     : %.2f A\n",  current);
        Serial.printf("Power       : %.2f W\n",  power);
        Serial.printf("Frequency   : %.1f Hz\n", frequency);
        Serial.printf("Power Factor: %.3f\n",    pf);

        // Determine fault status
        String status = "Green";
        if (voltage < VOLTAGE_LOW || voltage > VOLTAGE_HIGH || current > CURRENT_MAX) {
            status = "Red";
            Serial.println("🚨 FAULT DETECTED!");
        } else {
            Serial.println("✅ Status: Normal");
        }

        // Build JSON payload (same format as the old HTTP POST)
        String payload = "{";
        payload += "\"pole_id\":\"" + String(POLE_ID) + "\",";
        payload += "\"status\":\""  + status + "\",";
        payload += "\"voltage\":"   + String(voltage,   2) + ",";
        payload += "\"current\":"   + String(current,   2) + ",";
        payload += "\"power\":"     + String(power,     2) + ",";
        payload += "\"frequency\":" + String(frequency, 2) + ",";
        payload += "\"pf\":"        + String(pf,        3);
        payload += "}";

        Serial.println("[WS] Sending: " + payload);
        webSocket.sendTXT(payload);
    }
}