/**
 * MongoDB / Mongoose layer
 * Pole: Chennai → Zone 1 → P_CHE_Z1_S1_P1
 */
const mongoose = require("mongoose");

const MONGO_URI = "mongodb://localhost:27017/polefault";
const FAULT_TIMEOUT_MS = 10_000; // 10s — ESP32 sends every 5s

async function connect() {
  await mongoose.connect(MONGO_URI);
  console.log("[DB] MongoDB connected");
}

// ─── Schemas ──────────────────────────────────────────────────────────────────

const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  role:     { type: String, enum: ["admin", "lineman"], required: true },
});

const PoleSchema = new mongoose.Schema({
  pole_id:      { type: String, unique: true, required: true },
  region:       { type: String, default: "Chennai" },
  area:         { type: String, default: "Zone 1" },
  status:       { type: String, default: "Fault" }, // Green | Red | Fault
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
  has_esp32_data: { type: Boolean, default: false }, // true once ESP32 has sent data
  force_fault:    { type: Boolean, default: false }, // when true, ESP32 cannot override status
});

const EventSchema = new mongoose.Schema({
  pole_id:    { type: String, required: true },
  event_type: { type: String, required: true }, // FAULT | RECTIFIED | ASSIGNMENT | NORMAL
  message:    { type: String, default: "" },
  timestamp:  { type: Date,   default: Date.now },
});

const User  = mongoose.model("User",  UserSchema);
const Pole  = mongoose.model("Pole",  PoleSchema);
const Event = mongoose.model("Event", EventSchema);

// ─── Seed ─────────────────────────────────────────────────────────────────────

async function seed() {
  for (const u of [
    { username: "admin",    password: "admin123",   role: "admin"   },
    { username: "lineman1", password: "lineman123", role: "lineman" },
  ]) {
    if (!(await User.findOne({ username: u.username }))) {
      await User.create(u);
      console.log(`[Seed] User '${u.username}' created`);
    }
  }

  // Exactly one pole: Chennai → Zone 1 → P_CHE_Z1_S1_P1
  if (!(await Pole.findOne({ pole_id: "P_CHE_Z1_S1_P1" }))) {
    await Pole.create({
      pole_id: "P_CHE_Z1_S1_P1",
      region:  "Chennai",
      area:    "Zone 1",
    });
    console.log("[Seed] Pole P_CHE_Z1_S1_P1 created (Chennai → Zone 1)");
  }
}

// ─── DB operations ────────────────────────────────────────────────────────────

const verifyUser = async (username, password) => {
  const u = await User.findOne({ username });
  return (u && u.password === password) ? u.toObject() : null;
};

const getUser = async (username) => {
  const u = await User.findOne({ username });
  return u ? u.toObject() : null;
};

const getAllPoles = ()     => Pole.find().lean();
const getPoleById = (id)  => Pole.findOne({ pole_id: id }).lean();
const getFaultedPoles = () => Pole.find({ status: { $in: ["Red","Fault"] } }).lean();

const getUniqueRegions = ()         => Pole.distinct("region");
const getZonesByRegion = (region)   => Pole.distinct("area", { region });
const getPolesByRegionAndZone = (region, area) =>
  Pole.find({ region, area }).lean();
const getPolesAssignedTo = (username) =>
  Pole.find({ assigned_to: username }).lean();

async function updatePoleFull(pole_id, status, voltage, current, power, frequency, pf) {
  const pole = await Pole.findOne({ pole_id }).lean();
  if (!pole) return;

  // If force_fault is active, ESP32 can update sensor readings but cannot change status
  const newStatus = pole.force_fault ? pole.status : (status || "Green");

  await Pole.findOneAndUpdate(
    { pole_id },
    { status: newStatus, voltage, current, power, frequency, pf,
      last_updated: new Date(), has_esp32_data: true }
    // NOTE: assigned_to is NOT cleared here — lineman must click Mark Fixed to close the task
  );
}


async function assignPole(pole_id, lineman) {
  const pole = await Pole.findOne({ pole_id });
  if (!pole)                                  return { ok: false, msg: "Pole not found" };
  if (!["Red","Fault"].includes(pole.status)) return { ok: false, msg: "Pole is not in fault state" };
  if (pole.assigned_to)                       return { ok: false, msg: `Already assigned to ${pole.assigned_to}` };
  // Clear force_fault so ESP32 sending Green will auto-rectify this pole
  await Pole.findOneAndUpdate({ pole_id }, {
    assigned_to: lineman, assigned_at: new Date(), force_fault: false,
  });
  return { ok: true, msg: "Assigned" };
}

async function rectifyPole(pole_id) {
  await Pole.findOneAndUpdate(
    { pole_id },
    { status: "Green", assigned_to: null, assigned_at: null,
      force_fault: false, last_updated: new Date() }  // clear force_fault on rectify
  );
  return { ok: true };
}

const logEvent = (pole_id, event_type, message) =>
  Event.create({ pole_id, event_type, message });

const getHistory = (limit = 200) =>
  Event.find().sort({ timestamp: -1 }).limit(limit).lean();

async function checkTimeouts() {
  // Only timeout poles that have actually received ESP32 data before
  const threshold = new Date(Date.now() - FAULT_TIMEOUT_MS);
  const poles = await Pole.find({
    has_esp32_data: true,
    status: "Green",
    last_updated: { $lt: threshold },
  }).lean();
  if (poles.length) {
    await Pole.updateMany(
      { has_esp32_data: true, status: "Green", last_updated: { $lt: threshold } },
      { status: "Fault", last_updated: new Date() }
    );
  }
  return poles.map(p => p.pole_id);
}

// ─── Lineman user management ──────────────────────────────────────────────────

const getAllLinemen = () => User.find({ role: "lineman" }).select("-__v").lean();

async function createLineman(username, password) {
  const user = await User.create({ username, password, role: "lineman" });
  return user.toObject();
}

async function deleteUser(username) {
  const res = await User.deleteOne({ username, role: "lineman" });
  return res.deletedCount > 0;
}

// Forcefully set a pole to Red and lock it (force_fault=true) — ESP32 cannot override
async function forceFaultPole(pole_id, voltage = 185.0, current = 62.0,
                              power = 11470.0, frequency = 50.0, pf = 0.99) {
  await Pole.findOneAndUpdate(
    { pole_id },
    { status: "Red", voltage, current, power, frequency, pf,
      force_fault: true, last_updated: new Date() }
  );
}

// Clear force_fault and restore Green — ESP32 resumes control
async function clearForceFault(pole_id, voltage = 230.0, current = 10.0,
                               power = 2300.0, frequency = 50.0, pf = 1.0) {
  await Pole.findOneAndUpdate(
    { pole_id },
    { status: "Green", voltage, current, power, frequency, pf,
      force_fault: false, last_updated: new Date() }
  );
}

module.exports = {
  connect, seed,
  verifyUser, getUser,
  getAllPoles, getPoleById, getFaultedPoles,
  getUniqueRegions, getZonesByRegion, getPolesByRegionAndZone, getPolesAssignedTo,
  updatePoleFull, assignPole, rectifyPole,
  logEvent, getHistory, checkTimeouts,
  getAllLinemen, createLineman, deleteUser,
  forceFaultPole, clearForceFault,
};
