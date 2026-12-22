// Kart driving: throttle, steering, the drift that lays the soap, and the
// spin that happens exactly once. Pure state in, events out — no DOM here,
// so tests drive the same code the player does.

import {
  ACCEL, BRAKE, CENTRIFUGAL, COAST_DECEL, DRIFT_MIN_SPEED_RATIO,
  DRIFT_SPEED_KEEP, DRIFT_TIERS, INVULNERABLE_SECONDS, OFFROAD_DECEL,
  OFFROAD_TOP_RATIO, SOAP_LAY_INTERVAL, SPIN_SECONDS, SPIN_SPEED_KEEP,
  STEER_RATE, driftTierForCharge,
} from "./config.js";
import { laySoapTrailWhileDrifting } from "./soap-trails.js";
import { clamp } from "./random.js";

export function makeKart(id, name, colour, number, isPlayer) {
  return {
    id, name, colour, number, isPlayer,
    dist: 0, offset: 0, speed: 0, steerVisual: 0,
    item: null, rouletteUntil: 0, shield: false,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: -1,
    boostUntil: 0, boostRatio: 1, steamUntil: 0, cycleUntil: 0,
    spinUntil: 0, invulnerableUntil: 0, airUntil: 0, splashUntil: 0,
    slipTimer: 0, finishedAt: null, lapTimes: [], lapStartAt: 0,
    lastSoapLayAt: 0, ai: null,
    stats: {
      goldDrifts: 0, rivalsSpun: 0, ownSpins: 0, shortcuts: 0,
      slipstreams: 0, itemsUsed: 0, hitsLanded: 0, spinsTaken: 0,
    },
  };
}

export function isImmuneToSuds(kart, now) {
  return now < kart.invulnerableUntil || now < kart.steamUntil
    || now < kart.cycleUntil || now < kart.airUntil;
}

// A hit spins you exactly once, then you are untouchable while you recover.
// A towel shield eats the hit instead. Returns what happened.
export function spinOutOnceThenInvulnerable(kart, now, cause) {
  if (now < kart.spinUntil) return "already-spinning";
  if (isImmuneToSuds(kart, now)) return "immune";
  if (kart.shield) {
    kart.shield = false;
    kart.invulnerableUntil = now + INVULNERABLE_SECONDS;
    return "shield-blocked";
  }
  kart.spinUntil = now + SPIN_SECONDS;
  kart.invulnerableUntil = now + SPIN_SECONDS + INVULNERABLE_SECONDS;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = -1;
  kart.speed *= SPIN_SPEED_KEEP;
  kart.stats.spinsTaken++;
  if (cause === "own-suds") kart.stats.ownSpins++;
  return "spun";
}

export function chargeDriftTierWhileSliding(kart, dt, now, soapField) {
  const before = kart.driftTier;
  kart.driftCharge += dt;
  kart.driftTier = driftTierForCharge(kart.driftCharge);
  if (now - kart.lastSoapLayAt >= SOAP_LAY_INTERVAL) {
    kart.lastSoapLayAt = now;
    laySoapTrailWhileDrifting(soapField, kart, now, kart.driftTier);
  }
  return kart.driftTier > before ? kart.driftTier : -1;
}

export function releaseDriftBoost(kart, now) {
  const tier = kart.driftTier;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = -1;
  if (tier < 0) return -1;
  const spec = DRIFT_TIERS[tier];
  kart.boostUntil = now + spec.boostSeconds;
  kart.boostRatio = spec.boostRatio;
  if (tier === 2) kart.stats.goldDrifts++;
  return tier;
}

export function topSpeedFor(kart, now, classTopSpeed) {
  let top = classTopSpeed;
  if (now < kart.boostUntil) top *= kart.boostRatio;
  if (now < kart.steamUntil) top *= 1.3;
  if (now < kart.cycleUntil) top *= 1.32;
  if (Math.abs(kart.offset) > 1 && now >= kart.airUntil) top *= OFFROAD_TOP_RATIO;
  return top;
}

// input: {steer -1..1, throttle, brake, drift}
// env: {now, curve, classTopSpeed, soapField, events, locked}
export function stepKart(kart, input, dt, env) {
  const { now, events } = env;
  const spinning = now < kart.spinUntil;
  const airborne = now < kart.airUntil;
  const top = topSpeedFor(kart, now, env.classTopSpeed);

  if (env.locked || spinning) {
    kart.speed = Math.max(0, kart.speed - BRAKE * 0.55 * dt);
    if (spinning) kart.steerVisual += dt * 9;
  } else if (input.throttle) {
    const boostAccel = now < kart.boostUntil || now < kart.steamUntil
      || now < kart.cycleUntil ? 1.7 : 1;
    kart.speed += ACCEL * boostAccel * dt * Math.max(0, 1 - kart.speed / top);
  } else if (input.brake) {
    kart.speed = Math.max(0, kart.speed - BRAKE * dt);
  } else {
    kart.speed = Math.max(0, kart.speed - COAST_DECEL * dt);
  }
  if (Math.abs(kart.offset) > 1 && !airborne && kart.speed > top) {
    kart.speed = Math.max(top, kart.speed - OFFROAD_DECEL * dt);
  }
  kart.speed = clamp(kart.speed, 0, env.classTopSpeed * 1.45);

  const speedRatio = kart.speed / env.classTopSpeed;
  const wantDrift = input.drift && input.steer !== 0
    && speedRatio > DRIFT_MIN_SPEED_RATIO && !spinning && !airborne && !env.locked;

  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
    kart.driftTier = -1;
    kart.lastSoapLayAt = 0;
  }
  if (kart.drifting) {
    if (!input.drift || spinning || airborne) {
      const tier = releaseDriftBoost(kart, now);
      if (tier >= 0) events.push({ type: "drift-boost", kart: kart.id, tier });
    } else if (Math.abs(input.steer) < 0.25) {
      // No steer, no charge: gold is earned in bends, not farmed on straights.
      const tier = releaseDriftBoost(kart, now);
      if (tier >= 0) events.push({ type: "drift-boost", kart: kart.id, tier });
    } else {
      const bendCharge = dt * (1 + Math.min(0.9, Math.abs(env.curve) * 0.16));
      const newTier = chargeDriftTierWhileSliding(kart, bendCharge, now, env.soapField);
      if (newTier >= 0) events.push({ type: "drift-tier", kart: kart.id, tier: newTier });
      kart.speed *= Math.pow(DRIFT_SPEED_KEEP, dt * 8);
    }
  }

  if (!spinning && !env.locked) {
    const steerPower = STEER_RATE * clamp(speedRatio * 1.6, 0.25, 1.15);
    let lateral = input.steer * steerPower;
    if (kart.drifting) lateral += kart.driftDir * 0.55; // the slide carries you wide
    kart.offset += lateral * dt;
    // Centrifugal push: the corner throws you to the outside.
    kart.offset -= env.curve * speedRatio * CENTRIFUGAL * dt * (kart.drifting ? 0.45 : 1);
    kart.offset = clamp(kart.offset, -2.6, 2.6);
    kart.steerVisual += ((kart.drifting ? kart.driftDir * 0.85 : input.steer * 0.4)
      - kart.steerVisual) * Math.min(1, dt * 7);
  }

  const airRatio = airborne ? 1.9 : 1;
  kart.dist += kart.speed * airRatio * dt;
  return kart;
}
