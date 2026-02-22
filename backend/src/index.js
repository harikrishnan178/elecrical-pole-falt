/**
 * PoleFault — Express + Socket.IO + raw WebSocket backend
 * ────────────────────────────────────────────────────────
 *  Single port 8000:
 *    /socket.io  → browser dashboard real-time (Socket.IO)
 *    /ws         → ESP32 raw WebSocket  (ws package)
 *    /api/*      → REST endpoints
 *
 *  Pole hierarchy: Chennai → Zone 1 → P_CHE_Z1_S1_P1
 */

const http    = require("http");
const express = require("express");
const cors    = require("cors");
const { Server: IOServer } = require("socket.io");
const WebSocket = require("ws");
const { v4: uuidv4 } = require("uuid");
const db = require("./db");

const PORT = 8000;

// ─── Express ──────────────────────────────────────────────────────────────────
const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

// ─── Shared HTTP server ───────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── Socket.IO — browser real-time (/socket.io) ──────────────────────────────
const io = new IOServer(server, {
  cors: { origin: "*" },
  path: "/socket.io",
});

io.on("connection", async (socket) => {
  console.log(`[Browser] ✅ ${socket.id}`);
  socket.emit("all_poles", await db.getAllPoles());
  socket.on("disconnect", () => console.log(`[Browser] ❌ ${socket.id}`));
});

// ─── ws — ESP32 raw WebSocket (/ws) ──────────────────────────────────────────
const wss = new WebSocket.Server({ server, path: "/ws" });

wss.on("connection", (ws, req) => {
  const ip = req.socket.remoteAddress;
  console.log(`[ESP32] ✅ Connected from ${ip}`);

  ws.on("message", async (buf) => {
    const raw = buf.toString();
    let data;
    try { data = JSON.parse(raw); } catch {
      ws.send(JSON.stringify({ error: "invalid JSON" })); return;
    }

    const { pole_id, status, voltage, current, power, frequency, pf } = data;
    if (!pole_id) { ws.send(JSON.stringify({ error: "missing pole_id" })); return; }

    await db.updatePoleFull(
      pole_id,
      status    || "Green",
      parseFloat(voltage   || 0),
      parseFloat(current   || 0),
      parseFloat(power     || 0),
      parseFloat(frequency || 0),
      parseFloat(pf        || 1)
    );

    if (status === "Red") {
      await db.logEvent(pole_id, "FAULT",
        `V=${parseFloat(voltage).toFixed(1)}V I=${parseFloat(current).toFixed(2)}A`);
    }

    const pole = await db.getPoleById(pole_id);
    if (pole) {
      io.emit("pole_update", pole);
      console.log(`[ESP32] ${pole_id} → ${status} | V=${parseFloat(voltage).toFixed(1)} I=${parseFloat(current).toFixed(2)}`);
    }
    ws.send(JSON.stringify({ ack: "ok", pole_id }));
  });

  ws.on("close", () => console.log(`[ESP32] Disconnected ${ip}`));
  ws.on("error", (e) => console.error(`[ESP32] Error: ${e.message}`));
});

// ─── Auth token store ─────────────────────────────────────────────────────────
const tokens = new Map(); // token → user

function auth(req, res, next) {
  const hdr = req.headers.authorization || "";
  if (!hdr.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  const user = tokens.get(hdr.slice(7));
  if (!user) return res.status(401).json({ error: "Invalid token" });
  req.user = user; next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
  next();
}

// ─── Auth routes ──────────────────────────────────────────────────────────────

app.post("/api/auth/login", async (req, res) => {
  const user = await db.verifyUser(req.body.username, req.body.password);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const token = uuidv4();
  tokens.set(token, user);
  res.json({ token, username: user.username, role: user.role });
});

app.post("/api/auth/logout", auth, (req, res) => {
  tokens.delete((req.headers.authorization || "").slice(7));
  res.json({ message: "Logged out" });
});

// ─── Pole routes ──────────────────────────────────────────────────────────────

app.get("/api/poles",        async (_, res) => res.json(await db.getAllPoles()));
app.get("/api/poles/faults", async (_, res) => res.json(await db.getFaultedPoles()));

app.get("/api/regions", async (_, res) => res.json(await db.getUniqueRegions()));

app.get("/api/regions/:region/zones", async (req, res) =>
  res.json(await db.getZonesByRegion(req.params.region))
);

app.get("/api/regions/:region/zones/:zone/poles", async (req, res) => {
  const poles = await db.getPolesByRegionAndZone(req.params.region, req.params.zone);
  poles.sort((a, b) =>
    (["Red","Fault"].includes(b.status) ? 1 : 0) - (["Red","Fault"].includes(a.status) ? 1 : 0)
  );
  res.json(poles);
});

app.post("/api/poles/:pole_id/assign", auth, adminOnly, async (req, res) => {
  const { pole_id } = req.params;
  const { lineman } = req.body;
  if (!lineman) return res.status(400).json({ error: "lineman required" });

  const lm = await db.getUser(lineman);
  if (!lm || lm.role !== "lineman")
    return res.status(400).json({ error: `'${lineman}' is not a valid lineman` });

  const result = await db.assignPole(pole_id, lineman);
  if (!result.ok) return res.status(409).json({ error: result.msg });

  await db.logEvent(pole_id, "ASSIGNMENT", `Assigned to ${lineman} by admin`);
  const pole = await db.getPoleById(pole_id);
  io.emit("pole_update", pole);
  res.json({ message: result.msg, pole_id, assigned_to: lineman });
});

app.post("/api/poles/:pole_id/rectify", auth, async (req, res) => {
  const { pole_id } = req.params;
  const pole = await db.getPoleById(pole_id);
  if (!pole) return res.status(404).json({ error: "Pole not found" });

  if (req.user.role === "lineman" && pole.assigned_to !== req.user.username)
    return res.status(403).json({ error: "Only rectify your assigned poles" });

  await db.rectifyPole(pole_id);
  await db.logEvent(pole_id, "RECTIFIED", `Fixed by ${req.user.username}`);
  const updated = await db.getPoleById(pole_id);
  io.emit("pole_update", updated);
  res.json({ message: "Rectified", pole_id });
});


// ─── Lineman route ────────────────────────────────────────────────────────────

app.get("/api/lineman/my-tasks", auth, async (req, res) => {
  if (req.user.role !== "lineman") return res.status(403).json({ error: "Lineman only" });
  res.json(await db.getPolesAssignedTo(req.user.username));
});

// ─── Admin: Lineman management ────────────────────────────────────────────────

// List all linemen
app.get("/api/admin/linemen", auth, adminOnly, async (_req, res) => {
  res.json(await db.getAllLinemen());
});

// Create a new lineman
app.post("/api/admin/linemen", auth, adminOnly, async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "username and password required" });

  const exists = await db.getUser(username);
  if (exists) return res.status(409).json({ error: `User '${username}' already exists` });

  const user = await db.createLineman(username, password);
  res.status(201).json({ message: "Lineman created", username: user.username, role: user.role });
});

// Delete a lineman
app.delete("/api/admin/linemen/:username", auth, adminOnly, async (req, res) => {
  const { username } = req.params;
  if (username === "admin") return res.status(400).json({ error: "Cannot delete admin" });
  const result = await db.deleteUser(username);
  if (!result) return res.status(404).json({ error: "User not found" });
  res.json({ message: `'${username}' deleted` });
});

// ─── History ──────────────────────────────────────────────────────────────────

app.get("/api/history", async (_, res) => res.json(await db.getHistory()));

// ─── Dev: simulate ────────────────────────────────────────────────────────────

app.post("/api/test/simulate-fault", async (_, res) => {
  const pole_id = "P_CHE_Z1_S1_P1";
  await db.forceFaultPole(pole_id); // sets status=Red + force_fault=true
  await db.logEvent(pole_id, "FAULT", "Simulated fault (dev button)");
  const pole = await db.getPoleById(pole_id);
  io.emit("pole_update", pole);
  res.json({ message: "Fault simulated — persists until Rectify", pole });
});

app.post("/api/test/simulate-green", async (_, res) => {
  const pole_id = "P_CHE_Z1_S1_P1";
  await db.clearForceFault(pole_id); // clears force_fault, sets Green
  const pole = await db.getPoleById(pole_id);
  io.emit("pole_update", pole);
  res.json({ message: "Normal simulated — ESP32 controls status again", pole });
});

// ─── Timeout watcher ─────────────────────────────────────────────────────────
// Only faults poles that ESP32 has previously sent data to (has_esp32_data=true)

async function timeoutWatcher() {
  const timed = await db.checkTimeouts();
  for (const pole_id of timed) {
    console.log(`[Timeout] ${pole_id} → FAULT (no data 10s)`);
    await db.logEvent(pole_id, "FAULT", "No data received (10s timeout)");
    const pole = await db.getPoleById(pole_id);
    if (pole) io.emit("pole_update", pole);
  }
}

// ─── Start ────────────────────────────────────────────────────────────────────

async function start() {
  await db.connect();
  // Note: run `node src/reset.js` to seed/reset. No auto-seed here.

  setInterval(timeoutWatcher, 5_000);

  server.listen(PORT, "0.0.0.0", () => {
    console.log("=".repeat(58));
    console.log("  PoleFault — Express + Socket.IO + MongoDB");
    console.log(`  API + Socket.IO  : http://0.0.0.0:${PORT}`);
    console.log(`  ESP32 WebSocket  : ws://0.0.0.0:${PORT}/ws`);
    console.log("  Pole             : Chennai → Zone 1 → P_CHE_Z1_S1_P1");
    console.log("  Auto-fault       : 10 seconds (ESP32 poles only)");
    console.log("=".repeat(58));
  });
}

start().catch(console.error);
