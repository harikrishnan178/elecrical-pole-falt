/**
 * seed.js — Seed MongoDB with users and ONE pole
 * Run: node src/seed.js
 */
const mongoose = require("mongoose");
const MONGO_URI = "mongodb://localhost:27017/polefault";

const User = mongoose.model("User", new mongoose.Schema({
  username: { type: String, unique: true },
  password: String,
  role:     String,
}));

const Pole = mongoose.model("Pole", new mongoose.Schema({
  pole_id:      { type: String, unique: true },
  region:       String,
  area:         String,
  status:       { type: String, default: "Fault" },
  voltage:      { type: Number, default: 0 },
  current:      { type: Number, default: 0 },
  power:        { type: Number, default: 0 },
  frequency:    { type: Number, default: 0 },
  pf:           { type: Number, default: 0 },
  lat:          { type: Number, default: 13.0927 },
  lon:          { type: Number, default: 80.2807 },
  assigned_to:  { type: String, default: null },
  assigned_at:  { type: Date,   default: null },
  last_updated: { type: Date,   default: Date.now },
  has_esp32_data:{ type: Boolean, default: false },
}));

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log("[Seed] Connected to MongoDB\n");

  // ── Users ──────────────────────────────────────────────────────────────────
  for (const u of [
    { username: "admin",    password: "admin",    role: "admin"   },
    { username: "lineman1", password: "lineman1", role: "lineman" },
  ]) {
    await User.findOneAndUpdate({ username: u.username }, u, { upsert: true });
    console.log(`  ✅ User: ${u.username} / ${u.password} (${u.role})`);
  }

  // ── Single pole ────────────────────────────────────────────────────────────
  await Pole.findOneAndUpdate(
    { pole_id: "P_CHE_Z1_S1_P1" },
    {
      pole_id:  "P_CHE_Z1_S1_P1",
      region:   "Chennai",
      area:     "Zone 1",
      status:   "Fault",        // starts Fault until ESP32 connects
      lat:      13.0927,
      lon:      80.2807,
    },
    { upsert: true }
  );
  console.log("  ✅ Pole: P_CHE_Z1_S1_P1  (Chennai → Zone 1)");

  console.log("\n══ Seed complete ══════════════");
  console.log("  admin    / admin");
  console.log("  lineman1 / lineman1");
  console.log("  1 pole   : P_CHE_Z1_S1_P1");
  console.log("═══════════════════════════════\n");

  await mongoose.disconnect();
}

run().catch(e => { console.error(e); process.exit(1); });
