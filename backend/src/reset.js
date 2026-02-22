/**
 * reset.js — Wipe all poles + users, then seed fresh with ONE pole
 * Run: node src/reset.js
 */
const mongoose = require("mongoose");
const MONGO_URI = "mongodb://localhost:27017/polefault";

const User = mongoose.model("User", new mongoose.Schema({ username: String, password: String, role: String }));
const Pole = mongoose.model("Pole", new mongoose.Schema({}, { strict: false }));

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log("[DB] Connected");

  // Wipe everything
  const pd = await Pole.deleteMany({});
  const ud = await User.deleteMany({});
  console.log(`Deleted ${pd.deletedCount} poles, ${ud.deletedCount} users`);

  // Recreate 2 users
  await User.create({ username: "admin",    password: "admin",    role: "admin"   });
  await User.create({ username: "lineman1", password: "lineman1", role: "lineman" });
  console.log("Created: admin / admin  &  lineman1 / lineman1");

  // Exactly ONE real pole
  await Pole.create({
    pole_id:     "P_CHE_Z1_S1_P1",
    region:      "Chennai",
    area:        "Zone 1",
    status:      "Fault",         // starts as Fault until ESP32 sends Green
    voltage:     0, current: 0, power: 0, frequency: 0, pf: 0,
    lat: 13.0927, lon: 80.2807,
    assigned_to: null, assigned_at: null,
    last_updated: new Date(),
  });
  console.log("Created: P_CHE_Z1_S1_P1  (Chennai → Zone 1)");

  console.log("\n══ Reset Complete ══");
  console.log("  admin    / admin");
  console.log("  lineman1 / lineman1");
  console.log("  1 pole: P_CHE_Z1_S1_P1");
  await mongoose.disconnect();
}

run().catch(e => { console.error(e); process.exit(1); });
