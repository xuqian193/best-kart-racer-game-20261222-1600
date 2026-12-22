// SUDSLINE tuning: every number the HUD prints is computed from here.
// Drift lays the soap — charge white to aqua to gold, slick the corner,
// spin the pack behind you.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const SEG_LEN = 200;            // world units per road segment
export const RUMBLE = 3;               // segments per colour band
export const ROAD_W = 2100;            // half-width of the tiled road
export const DRAW_SEGMENTS = 110;      // segments projected per frame
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;      // 1 / tan(fov/2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

export const RACE_LAPS = 3;
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

// Speed classes: gentle, warm and hot wash. Top speed in world units per second;
// the HUD prints km/h = speed / 60, so hot wash tops out near 183 km/h.
export const SPEED_CLASSES = [
  { name: "GENTLE WASH", topSpeed: 8200 },
  { name: "WARM WASH", topSpeed: 9600 },
  { name: "HOT WASH", topSpeed: 11000 },
];
export const ACCEL = 5200;
export const BRAKE = 9000;
export const COAST_DECEL = 1800;
export const OFFROAD_TOP_RATIO = 0.42; // wet stone off the tiles is slow
export const OFFROAD_DECEL = 6500;
export const STEER_RATE = 2.35;        // lateral offsets per second at speed
export const CENTRIFUGAL = 0.42;       // curve pushes you wide

// Drift tiers: hold the slide, charge white -> aqua -> gold, release to boost.
export const DRIFT_TIERS = [
  { name: "WHITE", chargeSeconds: 0.45, boostSeconds: 0.6, boostRatio: 1.18, colour: "#ffffff" },
  { name: "AQUA", chargeSeconds: 0.95, boostSeconds: 1.1, boostRatio: 1.26, colour: "#37d5e8" },
  { name: "GOLD", chargeSeconds: 1.5, boostSeconds: 1.8, boostRatio: 1.34, colour: "#ffc21f" },
];
export const DRIFT_MIN_SPEED_RATIO = 0.42;
export const DRIFT_SPEED_KEEP = 0.985; // sliding scrubs a little speed

// Soap trails: laid while drifting, life grows with the tier you have charged.
// Gold suds hold 6 seconds — long enough to catch the pack behind.
export const SOAP_TRAIL_BASE_LIFE = 2;
export const SOAP_TRAIL_MAX_LIFE = 6;
export const OWN_SUDS_GRACE_SECONDS = 0.8;
export const SOAP_LAY_INTERVAL = 0.07;
export const SPIN_SECONDS = 1.2;       // a hit spins you exactly once
export const SPIN_SPEED_KEEP = 0.3;
export const INVULNERABLE_SECONDS = 2;

// Slipstream: sit in the wash behind a rival, then slingshot past.
export const SLIPSTREAM_SECONDS = 1.2;
export const SLIPSTREAM_BOOST_SECONDS = 1.0;
export const SLIPSTREAM_RANGE = 5200;

// Drain-ramp shortcut: take the drain lane fast enough or splash.
export const RAMP_MIN_SPEED_RATIO = 0.72;
export const RAMP_AIR_SECONDS = 1.1;
export const RAMP_AIR_SPEED_RATIO = 1.9;
export const SPLASH_SPEED_KEEP = 0.45;

// AI pace is banded, never teleported: rubber band capped at four percent.
export const RUBBER_BAND_CAP_PERCENT = 4;
export const ITEM_BOX_RESPAWN_SECONDS = 6;
export const ITEM_ROULETTE_SECONDS = 0.8;

export const MECHANISM_LINE = "DRIFT LAYS THE SOAP — SLICK THE CORNER, SPIN THE PACK";
export const TOTALS_LINE = "8 KARTS · 4 WASH-HOUSES x 2 WAYS · 6 ITEMS · 3 LAPS · 24 RACE CONFIGS";

export function kmh(speed) { return Math.round(speed / 60); }
export function driftTierForCharge(chargeSeconds) {
  let tier = -1;
  for (let i = 0; i < DRIFT_TIERS.length; i++) {
    if (chargeSeconds >= DRIFT_TIERS[i].chargeSeconds) tier = i;
  }
  return tier;
}
export function soapLifeForTier(tier) {
  // Uncharged slide: 2s. White 3s, aqua 4.5s, gold the full 6s.
  if (tier < 0) return SOAP_TRAIL_BASE_LIFE;
  return Math.min(SOAP_TRAIL_MAX_LIFE, 3 + tier * 1.5);
}
export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return "--:--.---";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(3);
}
export function ordinal(n) {
  const s = ["TH", "ST", "ND", "RD"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
