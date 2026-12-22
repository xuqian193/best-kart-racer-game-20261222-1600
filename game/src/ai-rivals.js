// Seven named rivals with personalities. They take a racing line, drift the
// hard bends (laying their own soap), dodge suds when they can, use items,
// and their pace is banded by at most four percent — never teleported.

import { RUBBER_BAND_CAP_PERCENT, SEG_LEN } from "./config.js";
import { segmentAt } from "./tracks-washhouses.js";
import { soapAhead } from "./soap-trails.js";
import { clamp } from "./random.js";

export const RIVAL_ROSTER = [
  { name: "MRS. MOP", colour: "#6c4ab6", number: 2, style: "drifter", pace: 0.985 },
  { name: "CAPTAIN SUDS", colour: "#2e7fb8", number: 3, style: "steady", pace: 0.978 },
  { name: "PEARL", colour: "#f2a7c3", number: 4, style: "item", pace: 0.972 },
  { name: "BARON BUBBLE", colour: "#7b5ea7", number: 5, style: "drifter", pace: 0.968 },
  { name: "TINY TOWEL", colour: "#3fae6a", number: 6, style: "steady", pace: 0.962 },
  { name: "DUKE OF DRAIN", colour: "#f0b429", number: 7, style: "shortcut", pace: 0.966 },
  { name: "MISS RINSE", colour: "#37b8c9", number: 8, style: "item", pace: 0.958 },
];

export function racingLineLateralTarget(kart, race) {
  // Aim for the inside of the bend ahead, with a per-rival lane preference.
  const ahead = segmentAt(race.segments, kart.dist + SEG_LEN * 16);
  const inside = clamp(-ahead.curve * 0.14, -0.72, 0.72);
  return clamp(inside + kart.ai.laneBias, -0.95, 0.95);
}

export function avoidSoapTrails(kart, race, target) {
  const threat = soapAhead(race.soapField, kart, 16, race.now);
  if (!threat) return target;
  // Steer to whichever side of the suds has more road.
  return threat.offset > 0 ? Math.min(target, threat.offset - 0.62)
    : Math.max(target, threat.offset + 0.62);
}

export function rubberBandPaceCappedAtFourPercent(kart, race) {
  const player = race.karts[0];
  const gap = (player.dist - kart.dist) / SEG_LEN; // segments behind player
  const band = clamp(gap * 0.0002, -RUBBER_BAND_CAP_PERCENT / 100,
    RUBBER_BAND_CAP_PERCENT / 100);
  return kart.ai.pace * (1 + band);
}

export function makeAiBrain(rival, rng) {
  return {
    style: rival.style,
    pace: rival.pace * rng.range(0.995, 1.005),
    laneBias: rng.range(-0.28, 0.28),
    driftUntil: 0,
    itemAt: 0,
    wobblePhase: rng.range(0, Math.PI * 2),
  };
}

// Returns the same input shape the player's keyboard produces.
export function decideAiInput(kart, race, dt) {
  const now = race.now;
  const seg = segmentAt(race.segments, kart.dist + SEG_LEN * 8);
  let target = racingLineLateralTarget(kart, race);
  target = avoidSoapTrails(kart, race, target);

  // The Duke hunts the drain lane when the ramp is coming up.
  if (kart.ai.style === "shortcut") {
    const rampDist = race.rampSeg * SEG_LEN;
    const toRamp = ((rampDist - kart.dist) % race.trackLength + race.trackLength)
      % race.trackLength;
    if (toRamp < SEG_LEN * 55 && toRamp > 0) target = 0.78;
  }

  const wobble = Math.sin(now * 0.9 + kart.ai.wobblePhase) * 0.05;
  const error = target + wobble - kart.offset;
  const steer = clamp(error * 2.4, -1, 1);

  // Drift the hard bends if that is your style; release on the straight.
  const bend = Math.abs(seg.curve);
  let drift = false;
  if (kart.ai.style === "drifter" && bend >= 2.6 && kart.speed > race.classTopSpeed * 0.55) {
    drift = true;
    if (kart.ai.driftUntil === 0) kart.ai.driftUntil = now + race.rng.range(1.0, 2.2);
  }
  if (kart.drifting && (bend < 1.6 || now > kart.ai.driftUntil)) {
    drift = false;
    kart.ai.driftUntil = 0;
  }

  // Pace: cap speed by personality + rubber band, brake for the sharpest bends.
  const paceTop = race.classTopSpeed * rubberBandPaceCappedAtFourPercent(kart, race);
  const bendTop = race.classTopSpeed * (bend >= 5.5 ? 0.86 : bend >= 4 ? 0.93 : 1.02);
  const desired = Math.min(paceTop, bendTop);
  const throttle = kart.speed < desired;
  const brake = kart.speed > desired * 1.06 && bend >= 4;

  // Items: use them with intent, not instantly.
  let useItem = false;
  if (kart.item && now > kart.ai.itemAt) {
    const pos = race.positionOf(kart);
    if (kart.item.id === "steam" || kart.item.id === "spincycle") useItem = bend < 3;
    else if (kart.item.id === "towel") useItem = true;
    else if (kart.item.id === "soap") useItem = pos <= 3;
    else if (kart.item.id === "bucket" || kart.item.id === "plunger") useItem = pos >= 2;
    if (now > kart.ai.itemAt + 9) useItem = true; // never hoard forever
    if (useItem) kart.ai.itemAt = now + race.rng.range(2, 5);
  }

  return { steer, throttle, brake, drift, useItem, desiredTop: desired };
}
