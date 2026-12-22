// Soap trails: drifting lays them, crossing them spins you exactly once.
// A trail remembers its owner — your own fresh suds are safe for a breath,
// your own aged suds are not. That is the whole game.

import {
  OWN_SUDS_GRACE_SECONDS, SOAP_LAY_INTERVAL, soapLifeForTier, SEG_LEN,
} from "./config.js";

export function makeSoapField(segmentCount) {
  return {
    bySegment: Array.from({ length: segmentCount }, () => []),
    hazards: [], // dropped soap bars: {seg, offset, owner, bornAt, life}
    laid: 0,
  };
}

export function laySoapTrailWhileDrifting(field, kart, now, tier) {
  const seg = ((Math.floor(kart.dist / SEG_LEN) % field.bySegment.length)
    + field.bySegment.length) % field.bySegment.length;
  const life = soapLifeForTier(tier);
  field.bySegment[seg].push({
    offset: kart.offset,
    owner: kart.id,
    bornAt: now,
    life,
    tier,
  });
  field.laid++;
  return seg;
}

export function dropSoapBar(field, kart, now) {
  const behind = kart.dist - SEG_LEN * 3;
  const seg = ((Math.floor(behind / SEG_LEN) % field.bySegment.length)
    + field.bySegment.length) % field.bySegment.length;
  field.hazards.push({ seg, offset: kart.offset, owner: kart.id, bornAt: now, life: 7 });
  return seg;
}

export function pruneSoapField(field, now) {
  for (const list of field.bySegment) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (now - list[i].bornAt > list[i].life) list.splice(i, 1);
    }
  }
  field.hazards = field.hazards.filter((h) => now - h.bornAt <= h.life);
}

// Returns the trail that spins this kart, or null. Shield, spin-cycle and
// post-spin invulnerability are the caller's business; grace is ours.
export function soapTrailSpinCheck(field, kart, now) {
  const n = field.bySegment.length;
  const seg = ((Math.floor(kart.dist / SEG_LEN) % n) + n) % n;
  for (const trail of field.bySegment[seg]) {
    if (Math.abs(trail.offset - kart.offset) > 0.3) continue;
    const age = now - trail.bornAt;
    if (trail.owner === kart.id && age <= OWN_SUDS_GRACE_SECONDS) continue;
    if (age < 0.05 && trail.owner === kart.id) continue;
    return { ...trail, own: trail.owner === kart.id, seg };
  }
  for (const hazard of field.hazards) {
    if (hazard.seg !== seg) continue;
    if (Math.abs(hazard.offset - kart.offset) > 0.32) continue;
    if (hazard.owner === kart.id && now - hazard.bornAt <= 1.2) continue;
    return { ...hazard, own: hazard.owner === kart.id, seg, bar: true };
  }
  return null;
}

export function ownSudsGraceWindow(trail, kart, now) {
  return trail.owner === kart.id && now - trail.bornAt <= OWN_SUDS_GRACE_SECONDS;
}

// Nearest trail ahead of a kart, for AI avoidance and the minimap heat dots.
export function soapAhead(field, kart, lookSegments, now) {
  const n = field.bySegment.length;
  const start = ((Math.floor(kart.dist / SEG_LEN) % n) + n) % n;
  for (let d = 2; d < lookSegments; d++) {
    const list = field.bySegment[(start + d) % n];
    for (const trail of list) {
      if (now - trail.bornAt > trail.life) continue;
      if (Math.abs(trail.offset - kart.offset) < 0.42) {
        return { ahead: d, offset: trail.offset };
      }
    }
    for (const hazard of field.hazards) {
      if (hazard.seg !== (start + d) % n) continue;
      if (now - hazard.bornAt > hazard.life) continue;
      if (Math.abs(hazard.offset - kart.offset) < 0.42) {
        return { ahead: d, offset: hazard.offset };
      }
    }
  }
  return null;
}

export { SOAP_LAY_INTERVAL };
