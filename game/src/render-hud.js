// HUD and screens: lap/position hero numbers, standings with gaps, the item
// card that names its effect, drift decision box, minimap, Mrs. Mop radio,
// menu, cup board and the finish receipt. Density with hierarchy.

import {
  DRIFT_TIERS, MECHANISM_LINE, RACE_LAPS, TOTALS_LINE, VIEW_H, VIEW_W,
  formatTime, kmh, ordinal,
} from "./config.js";
import { lapAndPositionFromProgress, lapOf, gapSeconds, finishOrderAndCupPoints } from "./race-director.js";
import { FOUR_WASHHOUSE_TRACKS } from "./tracks-washhouses.js";

const INK = "#0d3b42";
const CREAM = "#fffdf4";
const CORAL = "#ff6b57";
const AQUA = "#37b8c9";
const GOLD = "#ffc21f";

function panel(ctx, x, y, w, h, fill = "rgba(13,59,66,0.88)") {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,253,244,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = CREAM, align = "left", weight = 900) {
  ctx.fillStyle = colour;
  ctx.font = weight + " " + size + "px 'Arial Black', Arial, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function drawLapPositionHeroNumbers(ctx, race) {
  const player = race.karts[0];
  const pos = race.positionOf(player);
  panel(ctx, 22, 18, 356, 146);
  text(ctx, "SUDSLINE", 42, 44, 34, CREAM);
  text(ctx, "DRIFT LAYS THE SOAP", 42, 74, 16, "#aef3fb");
  text(ctx, "LAP " + lapOf(race, player) + "/" + RACE_LAPS, 42, 108, 40, GOLD);
  text(ctx, "POS " + pos + "/8", 218, 108, 40, CREAM);
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  text(ctx, formatTime(race.raceTime) + (best ? "  BEST " + formatTime(best) : ""),
    42, 150, 19, "#d8f4f8", "left", 700);
}

export function drawStandingsAndMinimap(ctx, race) {
  const order = lapAndPositionFromProgress(race);
  const leader = order[0];
  panel(ctx, VIEW_W - 272, 18, 250, 252);
  text(ctx, "STANDINGS", VIEW_W - 252, 42, 19, "#aef3fb");
  order.forEach((kart, i) => {
    const y = 72 + i * 24;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,107,87,0.85)";
      ctx.beginPath(); ctx.roundRect(VIEW_W - 262, y - 12, 230, 24, 7); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(VIEW_W - 240, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = CREAM; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, (i + 1) + " " + kart.name, VIEW_W - 224, y + 1, 15, CREAM, "left", 800);
    const gap = i === 0 ? "LEADER" : "+" + gapSeconds(race, kart, leader).toFixed(1) + "s";
    text(ctx, gap, VIEW_W - 40, y + 1, 16, i === 0 ? GOLD : "#d8f4f8", "right", 800);
  });
  drawMinimap(ctx, race, 22, 176, 216, 158);
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, "rgba(13,59,66,0.78)");
  text(ctx, race.def.name + (race.reversed ? " REV" : ""), x + 14, y + 20, 15, "#aef3fb");
  const mm = race.minimap;
  const sx = (w - 28) / Math.max(1, mm.maxX - mm.minX);
  const sy = (h - 52) / Math.max(1, mm.maxY - mm.minY);
  const s = Math.min(sx, sy);
  const ox = x + 14 - mm.minX * s + (w - 28 - (mm.maxX - mm.minX) * s) / 2;
  const oy = y + 38 - mm.minY * s + (h - 52 - (mm.maxY - mm.minY) * s) / 2;
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  mm.pts.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(ox + px * s, oy + py * s);
    else ctx.lineTo(ox + px * s, oy + py * s);
  });
  ctx.closePath();
  ctx.stroke();
  // Ramp marker.
  const rampPt = mm.pts[Math.floor(race.rampSeg / race.segments.length * mm.pts.length) % mm.pts.length];
  ctx.fillStyle = "#2e9fd8";
  ctx.beginPath(); ctx.arc(ox + rampPt[0] * s, oy + rampPt[1] * s, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, "DRAIN", ox + rampPt[0] * s + 10, oy + rampPt[1] * s, 12, "#aef3fb", "left", 800);
  // Kart dots.
  for (const kart of race.karts) {
    const idx = Math.floor((((kart.dist / race.trackLength) % 1) + 1) % 1 * mm.pts.length);
    const [px, py] = mm.pts[Math.min(mm.pts.length - 1, idx)];
    ctx.fillStyle = kart.colour;
    ctx.beginPath();
    ctx.arc(ox + px * s, oy + py * s, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = CREAM; ctx.lineWidth = 2; ctx.stroke();
  }
}

export function drawItemCard(ctx, race) {
  const player = race.karts[0];
  panel(ctx, 22, VIEW_H - 178, 356, 128);
  text(ctx, "ITEM  [E / CLICK]", 42, VIEW_H - 152, 16, "#aef3fb");
  if (race.now < player.rouletteUntil) {
    text(ctx, "ROLLING…", 42, VIEW_H - 104, 34, GOLD);
    text(ctx, "position decides the table", 42, VIEW_H - 72, 17, "#d8f4f8", "left", 700);
  } else if (race.now < player.cycleUntil) {
    drawItemIcon(ctx, "spincycle", 78, VIEW_H - 104, 58);
    text(ctx, "SPIN CYCLE", 122, VIEW_H - 118, 26, GOLD);
    text(ctx, "untouchable — suds cannot spin you", 122, VIEW_H - 86, 17, "#d8f4f8", "left", 700);
  } else if (player.item) {
    drawItemIcon(ctx, player.item.icon, 78, VIEW_H - 104, 58);
    text(ctx, player.item.name, 122, VIEW_H - 118, 24, CREAM);
    wrapText(ctx, player.item.line, 122, VIEW_H - 88, 238, 18, "#d8f4f8");
  } else if (player.shield) {
    drawItemIcon(ctx, "towel", 78, VIEW_H - 98, 58);
    text(ctx, "TOWEL SHIELD UP", 122, VIEW_H - 112, 25, CREAM);
    text(ctx, "next hit is absorbed", 122, VIEW_H - 82, 18, "#d8f4f8", "left", 700);
  } else {
    text(ctx, "NEXT BOX AHEAD →", 42, VIEW_H - 106, 28, CREAM);
    text(ctx, "leaders defend · tail comes back", 42, VIEW_H - 74, 17, "#d8f4f8", "left", 700);
  }
}

export function drawItemIcon(ctx, icon, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (icon === "soap") {
    ctx.fillStyle = "#ffd9ec";
    ctx.beginPath(); ctx.roundRect(-s * 0.42, -s * 0.26, s * 0.84, s * 0.52, s * 0.22); ctx.fill();
    ctx.strokeStyle = "#c94f8c"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#c94f8c";
    text(ctx, "SOAP", 0, 1, Math.round(s * 0.3), "#c94f8c", "center");
  } else if (icon === "towel") {
    ctx.strokeStyle = AQUA; ctx.lineWidth = s * 0.16;
    ctx.setLineDash([s * 0.18, s * 0.1]);
    ctx.beginPath(); ctx.arc(0, 0, s * 0.36, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  } else if (icon === "bucket") {
    ctx.fillStyle = AQUA;
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.3); ctx.lineTo(s * 0.36, -s * 0.3);
    ctx.lineTo(s * 0.27, s * 0.42); ctx.lineTo(-s * 0.27, s * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(0, -s * 0.32, s * 0.38, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "steam") {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = s * 0.11; ctx.lineCap = "round";
    for (const off of [-0.24, 0, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(off * s, s * 0.42);
      ctx.quadraticCurveTo(off * s - s * 0.16, 0, off * s, -s * 0.42);
      ctx.stroke();
    }
  } else if (icon === "plunger") {
    ctx.strokeStyle = "#e8b06a"; ctx.lineWidth = s * 0.13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, -s * 0.48); ctx.lineTo(0, s * 0.05); ctx.stroke();
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.44); ctx.quadraticCurveTo(0, -s * 0.08, s * 0.4, s * 0.44);
    ctx.closePath(); ctx.fill();
  } else if (icon === "spincycle") {
    ctx.strokeStyle = GOLD; ctx.lineWidth = s * 0.13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.36, 0.4, Math.PI * 1.75); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(s * 0.36, -s * 0.1); ctx.lineTo(s * 0.14, -s * 0.34); ctx.lineTo(s * 0.52, -s * 0.42);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function wrapText(ctx, str, x, y, maxW, size, colour) {
  ctx.font = "700 " + size + "px Arial, sans-serif";
  const words = str.split(" ");
  let line = "", lines = [];
  for (const word of words) {
    if (ctx.measureText(line + " " + word).width > maxW && line) {
      lines.push(line); line = word;
    } else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 2).forEach((l, i) => text(ctx, l, x, y + i * (size + 4), size, colour, "left", 700));
}

export function drawSpeedAndDriftMeter(ctx, race) {
  const player = race.karts[0];
  panel(ctx, VIEW_W - 302, VIEW_H - 178, 280, 128);
  text(ctx, String(kmh(player.speed)), VIEW_W - 150, VIEW_H - 130, 56, CREAM, "center");
  text(ctx, "km/h", VIEW_W - 62, VIEW_H - 108, 20, "#aef3fb", "center", 800);
  // Drift charge: three segments white -> aqua -> gold.
  const bx = VIEW_W - 282, bw = 240, by = VIEW_H - 92;
  DRIFT_TIERS.forEach((tier, i) => {
    const segW = bw / 3;
    const fill = player.drifting
      ? Math.max(0, Math.min(1, (player.driftCharge
        - (i === 0 ? 0 : DRIFT_TIERS[i - 1].chargeSeconds))
        / (tier.chargeSeconds - (i === 0 ? 0 : DRIFT_TIERS[i - 1].chargeSeconds))))
      : 0;
    ctx.fillStyle = "rgba(255,253,244,0.18)";
    ctx.beginPath(); ctx.roundRect(bx + i * segW + 2, by, segW - 4, 16, 6); ctx.fill();
    if (fill > 0) {
      ctx.fillStyle = tier.colour;
      ctx.beginPath(); ctx.roundRect(bx + i * segW + 2, by, (segW - 4) * fill, 16, 6); ctx.fill();
    }
  });
  const label = player.drifting
    ? (player.driftTier >= 0
      ? DRIFT_TIERS[player.driftTier].name + " — RELEASE +" + DRIFT_TIERS[player.driftTier].boostSeconds.toFixed(1) + "s"
      : "DRIFTING — LAYING SOAP…")
    : "SPACE + STEER = DRIFT";
  text(ctx, label, bx, by + 32, 16, player.driftTier === 2 ? GOLD : "#d8f4f8", "left", 800);
}

export function drawDecisionBox(ctx, race) {
  const player = race.karts[0];
  if (!player.drifting) return;
  const tier = player.driftTier;
  panel(ctx, VIEW_W - 402, 356, 380, 104, "rgba(255,253,244,0.94)");
  text(ctx, "DRIFT DECISION", VIEW_W - 382, 380, 17, "#1d7f96");
  const nowLine = tier >= 0
    ? "1 RELEASE NOW — boost +" + DRIFT_TIERS[tier].boostSeconds.toFixed(1) + "s"
    : "1 RELEASE NOW — no boost yet";
  const holdLine = tier < 2
    ? "2 HOLD FOR " + DRIFT_TIERS[tier + 1].name + " — +" + DRIFT_TIERS[tier + 1].boostSeconds.toFixed(1)
      + "s, slick holds " + (tier + 1 === 2 ? "6s" : tier + 1 === 1 ? "4.5s" : "3s")
    : "2 GOLD HELD — slick holds 6s";
  text(ctx, nowLine, VIEW_W - 382, 410, 19, INK, "left", 800);
  text(ctx, holdLine, VIEW_W - 382, 438, 19, tier === 2 ? "#b8860b" : INK, "left", 800);
}

export function drawMrsMopRadio(ctx, race) {
  const msg = race.messages[race.messages.length - 1];
  if (!msg || race.now - msg.at > 4.5) return;
  panel(ctx, 22, VIEW_H - 258, 470, 72, "rgba(255,253,244,0.95)");
  // Mrs. Mop: bun, spectacles, coral scarf.
  ctx.fillStyle = "#f2c49b";
  ctx.beginPath(); ctx.arc(58, VIEW_H - 217, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a8f98";
  ctx.beginPath(); ctx.arc(58, VIEW_H - 240, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(58 + side * 10, VIEW_H - 219, 8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = CORAL;
  ctx.beginPath(); ctx.ellipse(58, VIEW_H - 196, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  text(ctx, "MRS. MOP", 92, VIEW_H - 232, 15, "#1d7f96");
  wrapText(ctx, msg.text, 92, VIEW_H - 208, 386, 19, INK);
}

export function drawBannerAndTicker(ctx, race) {
  if (race.banner && race.now < race.banner.until) {
    ctx.save();
    ctx.shadowColor = "rgba(13,59,66,0.45)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 5;
    const bannerSize = race.banner.text.length > 22 ? 44 : 56;
    text(ctx, race.banner.text, VIEW_W / 2, 209, bannerSize, CREAM, "center");
    ctx.restore();
    text(ctx, race.banner.text, VIEW_W / 2, 205, bannerSize, CORAL, "center");
  }
  if (race.phase === "countdown") {
    const n = Math.ceil(race.countdown - 0.4);
    for (let i = 0; i < 3; i++) {
      const lit = race.countdown < 3.4 - i * 1.0;
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 90 + i * 90, 170, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? "#ff3b30" : "#5a2d2d";
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 90 + i * 90, 170, 34, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, n > 0 ? "GET READY…" : "GO!", VIEW_W / 2, 248, 44, CREAM, "center");
  }
  // Totals ticker along the bottom edge.
  ctx.fillStyle = "rgba(13,59,66,0.92)";
  ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  text(ctx, TOTALS_LINE, VIEW_W / 2, VIEW_H - 17, 19, "#aef3fb", "center", 800);
}

export function drawRaceHud(ctx, race, opts = {}) {
  drawLapPositionHeroNumbers(ctx, race);
  if (opts.hideStandings) drawMinimap(ctx, race, 22, 176, 216, 158);
  else drawStandingsAndMinimap(ctx, race);
  drawItemCard(ctx, race);
  drawSpeedAndDriftMeter(ctx, race);
  drawDecisionBox(ctx, race);
  drawMrsMopRadio(ctx, race);
  drawBannerAndTicker(ctx, race);
}

export function drawCupBoard(ctx, race, cup, x, y, w) {
  panel(ctx, x, y, w, 330, "rgba(255,253,244,0.96)");
  text(ctx, "WASH-HOUSE CUP", x + 22, y + 34, 26, INK);
  text(ctx, "RACE " + (cup.raceIndex + 1) + "/4 · " + race.def.name
    + (race.reversed ? " REV" : ""),
    x + 22, y + 66, 18, "#1d7f96", "left", 800);
  const rows = [...race.karts].sort((a, b) => (cup.points[b.id] || 0) - (cup.points[a.id] || 0));
  rows.forEach((kart, i) => {
    const ry = y + 102 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,107,87,0.25)";
      ctx.beginPath(); ctx.roundRect(x + 12, ry - 13, w - 24, 26, 7); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(x + 34, ry, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, kart.name, x + 54, ry + 1, 19, INK, "left", 800);
    text(ctx, (cup.points[kart.id] || 0) + " PTS", x + w - 24, ry + 1, 19, INK, "right", 800);
  });
  text(ctx, "1ST SOAP/TOWEL · 8TH SPIN CYCLE", x + 22, y + 330 - 20, 15, "#1d7f96", "left", 800);
}

export function drawMenu(ctx, menu, now) {
  // Cream wash-house wall with aqua tile band.
  ctx.fillStyle = "#fdf6e3";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = AQUA;
  ctx.fillRect(0, 0, VIEW_W, 26);
  ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
  ctx.fillStyle = "rgba(55,184,201,0.16)";
  for (let x = 0; x < VIEW_W; x += 64) ctx.fillRect(x, 26, 3, VIEW_H - 52);
  for (let y = 26; y < VIEW_H - 26; y += 64) ctx.fillRect(0, y, VIEW_W, 3);

  text(ctx, "SUDSLINE", VIEW_W / 2, 104, 96, INK, "center");
  text(ctx, MECHANISM_LINE, VIEW_W / 2, 162, 25, "#1d7f96", "center", 800);
  text(ctx, TOTALS_LINE, VIEW_W / 2, 196, 20, CORAL, "center", 800);

  // Track cards.
  FOUR_WASHHOUSE_TRACKS.forEach((def, i) => {
    const cx = 92 + i * 282, cy = 238, cw = 256, ch = 196;
    const selected = menu.track === i;
    ctx.fillStyle = selected ? "#ffffff" : "rgba(255,255,255,0.72)";
    ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 18); ctx.fill();
    ctx.strokeStyle = selected ? CORAL : "rgba(13,59,66,0.35)";
    ctx.lineWidth = selected ? 6 : 3;
    ctx.stroke();
    // Mini sky + road wedge.
    const grad = ctx.createLinearGradient(0, cy + 14, 0, cy + 104);
    grad.addColorStop(0, def.sky[0]); grad.addColorStop(1, def.sky[1]);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(cx + 14, cy + 14, cw - 28, 92, 12); ctx.fill();
    ctx.fillStyle = def.ground[0];
    ctx.fillRect(cx + 14, cy + 74, cw - 28, 32);
    ctx.fillStyle = def.road[0];
    ctx.beginPath();
    ctx.moveTo(cx + cw / 2 - 16, cy + 44);
    ctx.lineTo(cx + cw / 2 + 16, cy + 44);
    ctx.lineTo(cx + cw / 2 + 74, cy + 106);
    ctx.lineTo(cx + cw / 2 - 74, cy + 106);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = CORAL;
    ctx.beginPath(); ctx.arc(cx + cw / 2, cy + 88, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, def.name, cx + cw / 2, cy + 134, 23, INK, "center");
    text(ctx, def.sub, cx + cw / 2, cy + 162, 17, "#1d7f96", "center", 700);
    ctx.fillStyle = CORAL; ctx.beginPath(); ctx.arc(cx + 34, cy + 38, 17, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), cx + 34, cy + 39, 20, "#ffffff", "center");
  });

  const opts = [
    ["DIRECTION", menu.reversed ? "REVERSE" : "FORWARD", "←/→"],
    ["SPEED", ["GENTLE WASH", "WARM WASH", "HOT WASH"][menu.speedClass], "↑/↓"],
    ["MOUSE STEER", menu.mouseSteer ? "ON" : "OFF", "M"],
    ["MODE", menu.cup ? "CUP · 4 RACES" : "SINGLE RACE", "C"],
  ];
  opts.forEach(([label, value, key], i) => {
    const cx = 92 + i * 282;
    panel(ctx, cx, 462, 256, 78);
    text(ctx, label + "  [" + key + "]", cx + 128, 486, 16, "#aef3fb", "center", 800);
    text(ctx, value, cx + 128, 518, 25, CREAM, "center");
  });

  // Start button + controls.
  const pulse = 1 + Math.sin(now * 4) * 0.02;
  ctx.save();
  ctx.translate(VIEW_W / 2, 612);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = CORAL;
  ctx.beginPath(); ctx.roundRect(-230, -40, 460, 80, 20); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, "START RACE  [ENTER]", 0, 2, 34, "#ffffff", "center");
  ctx.restore();
  text(ctx, "WASD / ARROWS drive · SPACE drift (lays soap) · E or CLICK item · P pause · R restart",
    VIEW_W / 2, 686, 21, INK, "center", 800);
  text(ctx, "Gold drift +1.8s · suds hold 6s · spin once, then untouchable · drain ramp needs speed",
    VIEW_W / 2, 720, 19, "#1d7f96", "center", 700);
  return {
    trackCards: FOUR_WASHHOUSE_TRACKS.map((_, i) => ({ x: 92 + i * 282, y: 238, w: 256, h: 196 })),
    start: { x: VIEW_W / 2 - 230, y: 572, w: 460, h: 80 },
    options: opts.map((_, i) => ({ x: 92 + i * 282, y: 462, w: 256, h: 78 })),
  };
}

export function drawFinishReceipt(ctx, race, cup) {
  const order = finishOrderAndCupPoints(race);
  const playerRow = order.find((r) => r.kart.isPlayer);
  const player = race.karts[0];
  // Dim the track behind the receipt.
  ctx.fillStyle = "rgba(13,59,66,0.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  panel(ctx, 150, 64, 980, 640, "rgba(255,253,244,0.995)");
  for (let c = 0; c < 28; c++) {
    ctx.fillStyle = c % 2 ? "#0d3b42" : "#ffffff";
    ctx.fillRect(150 + c * 35, 64, 35, 18);
    ctx.fillStyle = c % 2 ? "#ffffff" : "#0d3b42";
    ctx.fillRect(150 + c * 35, 82, 35, 18);
  }
  const verdict = playerRow.position === 1 ? "1ST — CLEAN SUDS"
    : ordinal(playerRow.position) + " — " + (player.stats.ownSpins > 0
      ? "THE SUDS DECIDED" : "THE SUDS DECIDED");
  text(ctx, verdict, VIEW_W / 2, 136, 60, INK, "center");
  text(ctx, race.def.name + (race.reversed ? " REVERSE" : "") + " · " + race.speedClass.name
    + " · 3 LAPS · " + formatTime(playerRow.totalTime), VIEW_W / 2, 178, 21, "#1d7f96", "center", 800);

  // Standings table.
  order.forEach((row, i) => {
    const y = 212 + i * 34;
    if (row.kart.isPlayer) {
      ctx.fillStyle = "rgba(255,107,87,0.28)";
      ctx.beginPath(); ctx.roundRect(196, y - 16, 560, 33, 8); ctx.fill();
    }
    ctx.fillStyle = row.kart.colour;
    ctx.beginPath(); ctx.arc(228, y, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, (i + 1) + "  " + row.kart.name, 252, y + 1, 22, INK, "left", 800);
    text(ctx, formatTime(row.totalTime), 620, y + 1, 21, INK, "right", 800);
    text(ctx, "+" + row.points + " PTS", 736, y + 1, 21, "#1d7f96", "right", 800);
  });

  // Battle ledger.
  const ledger = [
    ["TOTAL TIME", formatTime(playerRow.totalTime)],
    ["WIN MARGIN", order[1] ? (order[1].totalTime - order[0].totalTime).toFixed(3) + "s" : "—"],
    ["BEST LAP", playerRow.bestLap ? formatTime(playerRow.bestLap) : "--:--.---"],
    ["GOLD DRIFTS", String(player.stats.goldDrifts)],
    ["RIVALS SPUN ON YOUR SUDS", String(player.stats.rivalsSpun)],
    ["OWN-SUDS SPINS", String(player.stats.ownSpins)],
    ["DRAIN SHORTCUTS", String(player.stats.shortcuts)],
    ["SLIPSTREAMS", String(player.stats.slipstreams)],
    ["ITEMS USED", String(player.stats.itemsUsed)],
  ];
  text(ctx, "YOUR LEDGER", 796, 206, 20, "#1d7f96");
  ledger.forEach(([label, value], i) => {
    const y = 240 + i * 34;
    text(ctx, label, 796, y, 17, INK, "left", 700);
    text(ctx, value, 1084, y, 21, INK, "right", 900);
  });

  // Position history sparkline.
  const hist = race.positionHistory;
  if (hist.length > 2) {
    const gx = 210, gy = 512, gw = 520, gh = 84;
    text(ctx, "POSITION P8 → P" + playerRow.position, gx, gy - 16, 17, "#1d7f96");
    ctx.strokeStyle = "rgba(13,59,66,0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.strokeStyle = CORAL;
    ctx.lineWidth = 4;
    ctx.beginPath();
    hist.forEach((pos, i) => {
      const px = gx + (i / (hist.length - 1)) * gw;
      const py = gy + ((pos - 1) / 7) * gh;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  let cupLine = "SINGLE RACE · CUP MODE RUNS ALL 4 WASH-HOUSES";
  if (cup && cup.active) {
    const mine = cup.points[0] || 0;
    const rivalBest = Math.max(0, ...race.karts.slice(1).map((k) => cup.points[k.id] || 0));
    const nextName = cup.raceIndex < 3
      ? FOUR_WASHHOUSE_TRACKS[((cup.startTrack || 0) + cup.raceIndex + 1) % 4].name : null;
    cupLine = mine === rivalBest && nextName
      ? "TIED " + mine + "–" + rivalBest + " — " + nextName + " DECIDES IT ALL"
      : "CUP " + (cup.raceIndex + 1) + "/4 · YOU " + mine + " PTS"
        + (nextName ? " · NEXT: " + nextName : " · CUP COMPLETE");
  }
  text(ctx, cupLine, VIEW_W / 2, 636, 21, INK, "center", 800);
  text(ctx, "[ENTER] NEXT RACE   [R] REMATCH   [ESC] MENU", VIEW_W / 2, 672, 20, "#1d7f96", "center", 800);
}
