// Pseudo-3D road: projected tiled segments, wash-house furniture as
// billboards, soap trails on the tiles, item boxes, the drain ramp and the
// checkered finish. Camera chases the player; rivals are drawn in depth.

import {
  CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_SEGMENTS, PLAYER_Z, ROAD_W, SEG_LEN,
  VIEW_H, VIEW_W,
} from "./config.js";
import { segmentAt } from "./tracks-washhouses.js";
import { drawKartWithDriver, drawNameTag } from "./render-karts.js";
import { lerp } from "./random.js";

function project(p, cameraX, cameraY, cameraZ) {
  p.camera = { x: (p.world.x || 0) - cameraX, y: (p.world.y || 0) - cameraY, z: (p.world.z || 0) - cameraZ };
  p.screen = { scale: CAMERA_DEPTH / Math.max(1, p.camera.z) };
  p.screen.x = Math.round(VIEW_W / 2 + p.screen.scale * p.camera.x * VIEW_W / 2);
  p.screen.y = Math.round(VIEW_H / 2 - p.screen.scale * p.camera.y * VIEW_H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * VIEW_W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function drawSkyAndWashHouses(ctx, race, skyOffset) {
  const def = race.def;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.55);
  grad.addColorStop(0, def.sky[0]);
  grad.addColorStop(1, def.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Noon sun with a soap-bubble ring.
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath(); ctx.arc(VIEW_W * 0.82, 92, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(55,184,201,0.5)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(VIEW_W * 0.82, 92, 58, 0, Math.PI * 2); ctx.stroke();
  // Drifting bubbles.
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const bx = ((i * 173 + skyOffset * (6 + i)) % (VIEW_W + 80)) - 40;
    const by = 40 + (i * 37) % 190 + Math.sin(race.now * 0.7 + i) * 6;
    ctx.beginPath(); ctx.arc(bx, by, 7 + (i % 4) * 4, 0, Math.PI * 2); ctx.stroke();
  }
  // Wash-house skyline: tiled roofs, chimneys, lit windows, water tanks.
  const baseY = VIEW_H * 0.505;
  for (let layer = 0; layer < 2; layer++) {
    const par = layer === 0 ? 0.25 : 0.55;
    const hBase = layer === 0 ? 64 : 104;
    ctx.fillStyle = layer === 0 ? def.far : shadeHex(def.far, -38);
    for (let i = -1; i < 9; i++) {
      const bw = 190;
      const bx = i * bw - ((skyOffset * par * 40) % bw);
      const bh = hBase + ((i * 53 + layer * 31) % 44);
      ctx.fillRect(bx, baseY - bh, bw - 14, bh);
      // Roof.
      ctx.beginPath();
      ctx.moveTo(bx - 6, baseY - bh);
      ctx.lineTo(bx + (bw - 14) / 2, baseY - bh - 42);
      ctx.lineTo(bx + bw - 8, baseY - bh);
      ctx.closePath();
      ctx.fill();
      // Chimney with steam.
      ctx.fillRect(bx + bw - 52, baseY - bh - 58, 20, 44);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.arc(bx + bw - 42, baseY - bh - 74 - (race.now * 14 + i * 9) % 26, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = layer === 0 ? def.far : shadeHex(def.far, -38);
      // Windows.
      ctx.fillStyle = layer === 0 ? "rgba(255,248,220,0.8)" : "#fff3b0";
      for (let wy = 0; wy < 3; wy++) {
        for (let wx = 0; wx < 3; wx++) {
          if ((i + wx + wy) % 3 === 0) continue;
          ctx.fillRect(bx + 22 + wx * 52, baseY - bh + 26 + wy * 46, 26, 32);
        }
      }
      ctx.fillStyle = layer === 0 ? def.far : shadeHex(def.far, -38);
    }
  }
}

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}

function renderSegment(ctx, race, seg, x1, y1, w1, x2, y2, w2) {
  const def = race.def;
  const band = seg.band;
  // Ground: warm courtyard tiles either side.
  ctx.fillStyle = def.ground[band];
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  // Tile grout lines on the ground.
  ctx.fillStyle = "rgba(13,59,66,0.08)";
  ctx.fillRect(0, y1 - 2, VIEW_W, 2);

  const r1 = w1 / 7, r2 = w2 / 7;
  // Drain channel on the right where the ramp lives.
  // Road edge (rumble) then the tiled road itself.
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, def.edge[band]);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, def.edge[band]);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, def.road[band]);

  // Tile seams running up the road.
  ctx.strokeStyle = "rgba(255,253,244,0.28)";
  ctx.lineWidth = Math.max(1, w1 * 0.006);
  for (const off of [-0.66, -0.33, 0.33, 0.66]) {
    ctx.beginPath();
    ctx.moveTo(x1 + off * w1, y1);
    ctx.lineTo(x2 + off * w2, y2);
    ctx.stroke();
  }
  // Lane dashes.
  if (band === 0) {
    const lw1 = w1 * 0.018, lw2 = w2 * 0.018;
    for (const off of [-0.333, 0.333]) {
      polygon(ctx, x1 + off * w1 - lw1, y1, x1 + off * w1 + lw1, y1,
        x2 + off * w2 + lw2, y2, x2 + off * w2 - lw2, y2, def.lane);
    }
  }
  // Racing line: a dashed aqua guide through the bend (drawn, not faked —
  // it follows the same inside offset the AI aims for).
  const lineOff = Math.max(-0.72, Math.min(0.72, -seg.curve * 0.14));
  if (seg.index % 6 < 3) {
    const lw1 = w1 * 0.03, lw2 = w2 * 0.03;
    polygon(ctx, x1 + lineOff * w1 - lw1, y1, x1 + lineOff * w1 + lw1, y1,
      x2 + lineOff * w2 + lw2, y2, x2 + lineOff * w2 - lw2, y2,
      "rgba(255,194,31,0.75)");
  }
  // Start/finish checker + grid slots behind the line.
  if (seg.index === 0 || seg.index === 1) {
    const cells = 10;
    for (let c = 0; c < cells; c++) {
      const a = -1 + (c * 2) / cells, b = -1 + ((c + 1) * 2) / cells;
      polygon(ctx, x1 + a * w1, y1, x1 + b * w1, y1, x2 + b * w2, y2, x2 + a * w2, y2,
        (c + seg.index) % 2 ? "#0d3b42" : "#ffffff");
    }
  }
  const n = race.segments.length;
  if (seg.index >= n - 16 && seg.index % 3 === 0) {
    // Painted grid slot.
    const off = (Math.floor((n - seg.index) / 3) % 2 === 0) ? -0.45 : 0.45;
    ctx.strokeStyle = "rgba(13,59,66,0.65)";
    ctx.lineWidth = Math.max(2, w1 * 0.02);
    ctx.beginPath();
    ctx.moveTo(x1 + (off - 0.3) * w1, y1);
    ctx.lineTo(x1 + (off + 0.3) * w1, y1);
    ctx.lineTo(x2 + (off + 0.3) * w2, y2);
    ctx.lineTo(x2 + (off - 0.3) * w2, y2);
    ctx.closePath();
    ctx.stroke();
  }
  // Drain ramp: blue channel with white chevrons on the right lane.
  if (seg.ramp) {
    polygon(ctx, x1 + 0.42 * w1, y1, x1 + 1.18 * w1, y1,
      x2 + 1.18 * w2, y2, x2 + 0.42 * w2, y2, "#2e9fd8");
    polygon(ctx, x1 + 0.42 * w1, y1, x1 + 0.52 * w1, y1,
      x2 + 0.52 * w2, y2, x2 + 0.42 * w2, y2, "#ffffff");
    if (seg.index % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      const cx = x1 + 0.8 * w1;
      ctx.beginPath();
      ctx.moveTo(cx - w1 * 0.14, y1);
      ctx.lineTo(cx + w1 * 0.14, y1);
      ctx.lineTo(cx, y2);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Soap trails laid on this segment.
  const trails = race.soapField.bySegment[seg.index];
  for (const trail of trails) {
    const age = race.now - trail.bornAt;
    if (age > trail.life) continue;
    const alpha = Math.min(0.96, (trail.life - age) / 1.2);
    const cx = x1 + trail.offset * w1;
    const r = Math.max(4, w1 * 0.3);
    if (trail.tier === 2) {
      ctx.fillStyle = "rgba(255,194,31," + alpha + ")";
      ctx.beginPath();
      ctx.ellipse(cx, (y1 + y2) / 2, r * 1.18, Math.max(2.5, (y1 - y2) * 0.85), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
    ctx.beginPath();
    ctx.ellipse(cx, (y1 + y2) / 2, r, Math.max(2.5, (y1 - y2) * 0.85), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(55,184,201," + alpha * 0.8 + ")";
    ctx.lineWidth = Math.max(1, w1 * 0.012);
    ctx.stroke();
    // Bubbles in the suds.
    ctx.fillStyle = "rgba(190,240,248," + alpha + ")";
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.arc(cx + Math.sin(seg.index * 3.1 + b * 2.4) * r * 0.55,
        (y1 + y2) / 2 - b * 2, Math.max(1.5, r * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Dropped soap bars.
  for (const hazard of race.soapField.hazards) {
    if (hazard.seg !== seg.index) continue;
    const cx = x1 + hazard.offset * w1;
    const bw = Math.max(8, w1 * 0.3), bh = bw * 0.55;
    ctx.fillStyle = "#ffd9ec";
    ctx.strokeStyle = "#c94f8c";
    ctx.lineWidth = Math.max(1.5, w1 * 0.014);
    roundRectPath(ctx, cx - bw / 2, y1 - bh, bw, bh, bh * 0.35);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c94f8c";
    ctx.font = "900 " + Math.round(bh * 0.62) + "px Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("SOAP", cx, y1 - bh / 2);
  }
  // Fog into the cream distance.
  if (seg.fog > 0.02) {
    ctx.fillStyle = "rgba(253,246,227," + seg.fog + ")";
    ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawItemBox(ctx, x, y, size, now, seed) {
  const bob = Math.sin(now * 3 + seed * 6) * size * 0.09;
  const s = size;
  ctx.save();
  ctx.translate(x, y - s * 0.75 + bob);
  ctx.rotate(Math.sin(now * 2 + seed * 4) * 0.08);
  const grad = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
  grad.addColorStop(0, "#aef3fb");
  grad.addColorStop(0.5, "#37b8c9");
  grad.addColorStop(1, "#1d7f96");
  ctx.fillStyle = grad;
  roundRectPath(ctx, -s / 2, -s / 2, s, s, s * 0.18);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.stroke();
  // Soap bar glyph + bubbles: the box reads before you reach it.
  ctx.fillStyle = "#ffd9ec";
  roundRectPath(ctx, -s * 0.3, -s * 0.16, s * 0.6, s * 0.34, s * 0.14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  for (const [bx, by, br] of [[-0.22, -0.3, 0.09], [0.05, -0.36, 0.12], [0.28, -0.26, 0.08]]) {
    ctx.beginPath(); ctx.arc(bx * s, by * s, br * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#0d3b42";
  ctx.font = "900 " + Math.round(s * 0.52) + "px 'Arial Black', Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, s * 0.08);
  ctx.restore();
  // Ground shadow.
  ctx.fillStyle = "rgba(13,59,66,0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.42, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawProp(ctx, race, sprite, x, y, scale) {
  const s = scale * sprite.scale;
  if (s < 4) return;
  ctx.save();
  ctx.translate(x, y);
  const kind = sprite.kind;
  if (kind === "tub") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(0, -s * 0.32, s * 0.62, s * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#aef3fb";
    ctx.beginPath(); ctx.ellipse(0, -s * 0.42, s * 0.52, s * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-s * 0.35 + i * s * 0.17, -s * (0.5 + (i % 2) * 0.08), s * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath(); ctx.ellipse(0, -s * 0.32, s * 0.62, s * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === "washer") {
    ctx.fillStyle = "#f4f8f8";
    roundRectPath(ctx, -s * 0.42, -s * 1.05, s * 0.84, s * 1.05, s * 0.08); ctx.fill();
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.stroke();
    ctx.fillStyle = "#0d3b42";
    ctx.beginPath(); ctx.arc(0, -s * 0.48, s * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#aef3fb";
    ctx.beginPath(); ctx.arc(0, -s * 0.48, s * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.arc(-s * 0.08, -s * 0.56, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff6b57";
    ctx.fillRect(-s * 0.42, -s * 1.05, s * 0.84, s * 0.14);
  } else if (kind === "sheet" || kind === "towel") {
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 1.35); ctx.lineTo(s * 0.7, -s * 1.35); ctx.stroke();
    const cols = kind === "sheet" ? ["#ffffff", "#ffd9ec", "#aef3fb"] : ["#ff8a5c", "#37b8c9", "#ffc21f"];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      const cx = -s * 0.45 + i * s * 0.45;
      const wave = Math.sin(race.now * 2.4 + i + (sprite.seed || 0) * 9) * s * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.2, -s * 1.35);
      ctx.lineTo(cx + s * 0.2, -s * 1.35);
      ctx.lineTo(cx + s * 0.18 + wave, -s * 0.55);
      ctx.lineTo(cx - s * 0.18 + wave, -s * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillRect(cx - s * 0.2, -s * 0.72 + wave * 0.4, s * 0.4, s * 0.07);
    });
    ctx.strokeStyle = "#8a6d4b"; ctx.lineWidth = Math.max(2, s * 0.05);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * s * 0.7, 0); ctx.lineTo(side * s * 0.7, -s * 1.4); ctx.stroke();
    }
  } else if (kind === "bucket" || kind === "basket") {
    ctx.fillStyle = kind === "bucket" ? "#37b8c9" : "#e8b06a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.62); ctx.lineTo(s * 0.34, -s * 0.62);
    ctx.lineTo(s * 0.26, 0); ctx.lineTo(-s * 0.26, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath(); ctx.ellipse(0, -s * 0.64, s * 0.36, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath(); ctx.arc(0, -s * 0.62, s * 0.34, Math.PI, 0); ctx.stroke();
  } else if (kind === "lamp") {
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.5); ctx.stroke();
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(0, -s * 1.62, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.stroke();
  } else if (kind === "plant") {
    ctx.fillStyle = "#c96f4a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.45); ctx.lineTo(s * 0.3, -s * 0.45);
    ctx.lineTo(s * 0.22, 0); ctx.lineTo(-s * 0.22, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3fae6a";
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * s * 0.34, -s * 0.45 + Math.sin(a) * s * 0.42,
        s * 0.3, s * 0.11, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "brush") {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#ff8a5c" : "#37b8c9";
      ctx.beginPath();
      ctx.ellipse(0, -s * (0.25 + i * 0.3), s * 0.34, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.8); ctx.stroke();
  } else if (kind === "crate" || kind === "vat") {
    ctx.fillStyle = kind === "crate" ? "#e8b06a" : "#b8cdd4";
    roundRectPath(ctx, -s * 0.5, -s * 0.85, s, s * 0.85, s * 0.06); ctx.fill();
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.stroke();
    ctx.fillStyle = "#ffd9ec";
    for (let i = 0; i < 3; i++) {
      roundRectPath(ctx, -s * 0.38 + i * s * 0.27, -s * 1.0, s * 0.24, s * 0.2, s * 0.07);
      ctx.fill();
    }
    if (kind === "vat") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.ellipse(0, -s * 0.92, s * 0.42, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === "arch") {
    ctx.fillStyle = "#37b8c9";
    ctx.fillRect(-s * 0.09, -s * 1.7, s * 0.18, s * 1.7);
    ctx.fillStyle = "#ff6b57";
    ctx.beginPath(); ctx.arc(0, -s * 1.78, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "chevron") {
    ctx.fillStyle = "#0d3b42";
    roundRectPath(ctx, -s * 0.42, -s * 0.95, s * 0.84, s * 0.6, s * 0.08); ctx.fill();
    ctx.fillStyle = "#ffc21f";
    const dir = sprite.flip ? 1 : -1;
    for (let i = 0; i < 2; i++) {
      const cx = dir * (-s * 0.16 + i * s * 0.3);
      ctx.beginPath();
      ctx.moveTo(cx - dir * s * 0.12, -s * 0.86);
      ctx.lineTo(cx + dir * s * 0.14, -s * 0.65);
      ctx.lineTo(cx - dir * s * 0.12, -s * 0.44);
      ctx.lineTo(cx - dir * s * 0.02, -s * 0.65);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.38); ctx.stroke();
  } else if (kind === "sign-shortcut") {
    ctx.strokeStyle = "#0d3b42"; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.9); ctx.stroke();
    ctx.fillStyle = "#2e9fd8";
    roundRectPath(ctx, -s * 0.85, -s * 1.55, s * 1.7, s * 0.68, s * 0.1); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2, s * 0.04); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + Math.round(s * 0.34) + "px 'Arial Black', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("DRAIN →", 0, -s * 1.2);
  } else if (kind === "sign-name") {
    // Overhead banner handled in the segment pass (needs road width).
  }
  ctx.restore();
}

function drawFinishArch(ctx, race, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const w = p1.w;
  if (w < 30 || w > 560) return;
  const topY = p1.y - w * 0.92;
  // Posts.
  for (const side of [-1, 1]) {
    const px = p1.x + side * w * 1.18;
    ctx.fillStyle = "#0d3b42";
    ctx.fillRect(px - w * 0.045, topY, w * 0.09, p1.y - topY);
    ctx.fillStyle = "#ff6b57";
    ctx.beginPath(); ctx.arc(px, topY - w * 0.05, w * 0.075, 0, Math.PI * 2); ctx.fill();
  }
  // Checkered banner.
  const bx = p1.x - w * 1.18, bw = w * 2.36, bh = w * 0.3;
  const cells = 12;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = (c + r) % 2 ? "#0d3b42" : "#ffffff";
      ctx.fillRect(bx + (bw / cells) * c, topY + (bh / 2) * r, bw / cells, bh / 2);
    }
  }
  ctx.fillStyle = "#fffdf4";
  ctx.strokeStyle = "#0d3b42";
  ctx.lineWidth = Math.max(2, w * 0.012);
  const label = "FINISH";
  ctx.font = "900 " + Math.round(w * 0.21) + "px 'Arial Black', Arial, sans-serif";
  const tw = ctx.measureText(label).width + w * 0.22;
  roundRectPath(ctx, p1.x - tw / 2, topY + bh * 0.95, tw, w * 0.3, w * 0.05);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#0d3b42";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, p1.x, topY + bh * 0.95 + w * 0.16);
}

export function drawRoadAndRivals(ctx, race, cameraDistRaw, cameraOffset) {
  // Projection works in lap-local coordinates; race distance is cumulative.
  const cameraDist = ((cameraDistRaw % race.trackLength) + race.trackLength)
    % race.trackLength;
  const segments = race.segments;
  const n = segments.length;
  const baseSegment = segmentAt(segments, cameraDist);
  const basePercent = (cameraDist % SEG_LEN) / SEG_LEN;
  const playerSegment = segmentAt(segments, cameraDist + PLAYER_Z);
  const playerPercent = ((cameraDist + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSegment.y1, playerSegment.y2, playerPercent);
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  drawSkyAndWashHouses(ctx, race, cameraDist / SEG_LEN);

  for (let i = 0; i < DRAW_SEGMENTS; i++) {
    const seg = segments[(baseSegment.index + i) % n];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(i / DRAW_SEGMENTS, 2.2) * 0.82;
    seg.clip = maxY;
    seg.p1 = { world: { y: seg.y1, z: seg.index * SEG_LEN } };
    seg.p2 = { world: { y: seg.y2, z: (seg.index + 1) * SEG_LEN } };
    const camZ = cameraDist - (seg.looped ? race.trackLength : 0);
    project(seg.p1, cameraOffset * ROAD_W - x, playerY + CAMERA_HEIGHT, camZ);
    project(seg.p2, cameraOffset * ROAD_W - x - dx, playerY + CAMERA_HEIGHT, camZ);
    x += dx;
    dx += seg.curve;
    seg.visible = seg.p1.camera.z > CAMERA_DEPTH
      && seg.p2.screen.y < seg.p1.screen.y && seg.p2.screen.y < maxY;
    if (!seg.visible) continue;
    renderSegment(ctx, race, seg,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    maxY = seg.p1.screen.y;
  }

  // Back to front: props, boxes, rivals.
  for (let i = DRAW_SEGMENTS - 1; i >= 0; i--) {
    const seg = segments[(baseSegment.index + i) % n];
    if (!seg.p1 || !seg.p1.screen || seg.p1.camera.z <= CAMERA_DEPTH) continue;
    const scale = seg.p1.screen.scale;
    const spriteScale = scale * VIEW_W / 2;
    for (const sprite of seg.sprites) {
      if (sprite.kind === "sign-name") {
        if (seg.p1.screen.w > 60 && seg.p1.screen.w < 640) drawNameBanner(ctx, race, seg);
        continue;
      }
      const destX = seg.p1.screen.x + spriteScale * sprite.offset * ROAD_W;
      const destY = seg.p1.screen.y;
      if (destY > seg.clip + 120) continue;
      drawProp(ctx, race, sprite, destX, destY, Math.min(250, spriteScale * 900));
    }
    if (seg.arch) drawFinishArch(ctx, race, seg);
    if (seg.boxes) {
      seg.boxes.forEach((off, bi) => {
        if (race.now < (seg.boxTaken[bi] || 0)) return;
        const destX = seg.p1.screen.x + spriteScale * off * ROAD_W;
        drawItemBox(ctx, destX, seg.p1.screen.y, Math.max(10, spriteScale * 620), race.now, bi + seg.index);
      });
    }
    for (const kart of race.karts) {
      if (kart.isPlayer) continue;
      const kartSeg = segmentAt(segments, kart.dist);
      if (kartSeg.index !== seg.index) continue;
      const percent = ((kart.dist % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
      const destX = lerp(seg.p1.screen.x, seg.p2.screen.x, percent)
        + spriteScale * kart.offset * ROAD_W;
      const destY = lerp(seg.p1.screen.y, seg.p2.screen.y, percent);
      if (destY > seg.clip + 160) continue;
      const kartW = Math.max(8, spriteScale * 760);
      const lift = race.now < kart.airUntil ? kartW * 0.55 : 0;
      drawKartWithDriver(ctx, kart, destX, destY, kartW, race.now, { lift });
      if (kartW > 64) drawNameTag(ctx, kart, destX, destY - kartW * 0.8, Math.min(1.15, kartW / 150));
      if (race.now < kart.spinUntil && kartW > 70) {
        ctx.fillStyle = "#ffc21f";
        ctx.font = "900 " + Math.round(Math.max(15, kartW * 0.13)) + "px Arial, sans-serif";
        const label = "SPUN ONCE";
        const tw = ctx.measureText(label).width + 18;
        roundRectPath(ctx, destX - tw / 2, destY - kartW * 1.04, tw, Math.max(22, kartW * 0.17), 9);
        ctx.fill();
        ctx.fillStyle = "#0d3b42"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(label, destX, destY - kartW * 1.04 + Math.max(11, kartW * 0.085));
      }
      // Plunger warning over the target.
      if (race.plungers.some((p) => p.target === kart.id)) {
        ctx.fillStyle = "#e4572e";
        ctx.font = "900 " + Math.round(Math.max(20, kartW * 0.34)) + "px 'Arial Black', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", destX, destY - kartW * 1.02);
      }
    }
  }
  return { playerSegment, playerPercent };
}

function drawNameBanner(ctx, race, seg) {
  const p1 = seg.p1.screen;
  const w = p1.w;
  const topY = p1.y - w * 1.02;
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#0d3b42";
    ctx.fillRect(p1.x + side * w * 1.2 - w * 0.04, topY, w * 0.08, p1.y - topY);
  }
  ctx.fillStyle = "#fffdf4";
  ctx.strokeStyle = "#0d3b42";
  ctx.lineWidth = Math.max(2, w * 0.014);
  roundRectPath(ctx, p1.x - w * 1.2, topY, w * 2.4, w * 0.34, w * 0.05);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#0d3b42";
  ctx.font = "900 " + Math.round(w * 0.2) + "px 'Arial Black', Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(race.def.sign + (race.reversed ? " · REVERSE" : ""), p1.x, topY + w * 0.18);
}
