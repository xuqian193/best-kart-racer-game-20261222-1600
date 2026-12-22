// Kart rendering: chunky rear-view karts with drivers, numbers and colours
// you can tell apart at contact-sheet size. Drift smoke, soap spray, boost
// flames, towel shields and spin stars all read before they hit.

import { DRIFT_TIERS } from "./config.js";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}

// Draw a kart centred at (x, yGround), width w. angle = drift/spin lean.
export function drawKartWithDriver(ctx, kart, x, yGround, w, now, opts = {}) {
  const h = w * 0.72;
  const driftYaw = kart.drifting ? kart.driftDir * 0.22 : 0;
  const angle = opts.angle != null ? opts.angle : kart.steerVisual * 0.16 + driftYaw;
  ctx.save();
  ctx.translate(x, yGround);
  // Shadow stays on the tiles even when the kart is airborne.
  ctx.fillStyle = "rgba(13,59,66,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.52, w * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = opts.lift || 0;
  ctx.translate(0, -lift);
  ctx.rotate(angle);

  const spinning = now < kart.spinUntil;
  if (spinning) ctx.rotate(Math.sin((kart.spinUntil - now) * 14) * 0.85);

  // Boost flames / steam / spin-cycle aura behind the exhausts.
  const boosting = now < kart.boostUntil || now < kart.steamUntil || now < kart.cycleUntil;
  if (boosting && kart.speed > 500) {
    const gold = kart.driftTier === 2 || now < kart.cycleUntil;
    const flame = gold ? "#ffc21f" : now < kart.steamUntil ? "#ffffff" : "#37d5e8";
    for (const side of [-1, 1]) {
      const fx = side * w * 0.3;
      const len = h * (0.42 + 0.14 * Math.sin(now * 40 + side));
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, -h * 0.16 + len);
      grad.addColorStop(0, flame);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.18);
      ctx.lineTo(fx + w * 0.07, -h * 0.18);
      ctx.lineTo(fx, -h * 0.18 + len);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rear wheels, fat and dark with aqua hubs.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.42;
    ctx.fillStyle = "#22303a";
    roundRect(ctx, wx - w * 0.11, -h * 0.42, w * 0.22, h * 0.42, w * 0.07);
    ctx.fill();
    ctx.fillStyle = "#37b8c9";
    ctx.beginPath();
    ctx.arc(wx, -h * 0.2, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(wx - w * 0.11, -h * 0.42, w * 0.05, h * 0.42);
  }
  // Front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#2b3d49";
    roundRect(ctx, side * w * 0.34 - w * 0.07, -h * 0.62, w * 0.14, h * 0.3, w * 0.05);
    ctx.fill();
  }

  // Body: coloured shell with a cream nose stripe and side pods.
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, shade(kart.colour, 42));
  bodyGrad.addColorStop(0.55, kart.colour);
  bodyGrad.addColorStop(1, shade(kart.colour, -46));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.48, -h * 0.12);
  ctx.quadraticCurveTo(-w * 0.52, -h * 0.5, -w * 0.38, -h * 0.6);
  ctx.lineTo(-w * 0.24, -h * 0.8);
  ctx.quadraticCurveTo(0, -h * 0.88, w * 0.24, -h * 0.8);
  ctx.lineTo(w * 0.38, -h * 0.6);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.5, w * 0.48, -h * 0.12);
  ctx.quadraticCurveTo(0, h * 0.02, -w * 0.46, -h * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(13,59,66,0.55)";
  ctx.lineWidth = Math.max(1.5, w * 0.012);
  ctx.stroke();

  // Rear bumper + exhausts.
  ctx.fillStyle = "#0d3b42";
  roundRect(ctx, -w * 0.4, -h * 0.2, w * 0.8, h * 0.13, w * 0.05);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#cfd8dc";
    ctx.beginPath();
    ctx.arc(side * w * 0.3, -h * 0.13, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#546e7a";
    ctx.beginPath();
    ctx.arc(side * w * 0.3, -h * 0.13, w * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }

  // Suds plate: a bubble cluster, never a number that fights the position.
  ctx.fillStyle = "#fffdf4";
  roundRect(ctx, -w * 0.13, -h * 0.52, w * 0.26, h * 0.3, w * 0.04);
  ctx.fill();
  ctx.strokeStyle = "#0d3b42";
  ctx.lineWidth = Math.max(1.5, w * 0.01);
  ctx.stroke();
  for (const [bx, by, br] of [[-0.055, -0.4, 0.045], [0.02, -0.44, 0.06], [0.07, -0.34, 0.04], [-0.01, -0.31, 0.035]]) {
    ctx.fillStyle = "rgba(174,243,251,0.95)";
    ctx.beginPath(); ctx.arc(bx * w, by * h, br * w, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#37b8c9"; ctx.lineWidth = Math.max(1, w * 0.008); ctx.stroke();
  }

  // Driver: suit shoulders, helmet with stripe and visor shadow.
  ctx.fillStyle = shade(kart.colour, -70);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.72, w * 0.2, h * 0.17, 0, Math.PI, 0);
  ctx.fill();
  const helmetR = w * 0.14;
  const helmetGrad = ctx.createRadialGradient(-helmetR * 0.4, -h * 0.98, helmetR * 0.2,
    0, -h * 0.88, helmetR * 1.25);
  helmetGrad.addColorStop(0, "#ffffff");
  helmetGrad.addColorStop(0.45, kart.colour);
  helmetGrad.addColorStop(1, shade(kart.colour, -55));
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(0, -h * 0.88, helmetR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(13,59,66,0.5)";
  ctx.lineWidth = Math.max(1.5, w * 0.01);
  ctx.stroke();
  ctx.fillStyle = "#fffdf4";
  ctx.fillRect(-w * 0.035, -h * 0.88 - helmetR, w * 0.07, helmetR * 0.9);
  // Arms to the wheel.
  ctx.strokeStyle = shade(kart.colour, -70);
  ctx.lineWidth = w * 0.07;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.16, -h * 0.74);
    ctx.lineTo(side * w * 0.24, -h * 0.58);
    ctx.stroke();
  }

  // Towel shield: a striped ring around the kart.
  if (kart.shield) {
    ctx.save();
    ctx.strokeStyle = "#37b8c9";
    ctx.lineWidth = w * 0.045;
    ctx.setLineDash([w * 0.09, w * 0.05]);
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.45, w * 0.58, h * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Spin-cycle aura.
  if (now < kart.cycleUntil) {
    ctx.strokeStyle = "rgba(255,194,31,0.85)";
    ctx.lineWidth = w * 0.03;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.45, w * 0.62, h * 0.62, 0, now * 6, now * 6 + Math.PI * 1.5);
    ctx.stroke();
  }
  // Spin stars.
  if (spinning) {
    ctx.fillStyle = "#ffc21f";
    for (let i = 0; i < 5; i++) {
      const a = now * 7 + i * (Math.PI * 2 / 5);
      const sx = Math.cos(a) * w * 0.3;
      const sy = -h * 1.12 + Math.sin(a) * h * 0.1;
      drawStar(ctx, sx, sy, w * 0.075);
    }
  }
  ctx.restore();

  // Drift smoke + soap spray at the rear wheels (screen space, unrotated).
  if (kart.drifting && kart.speed > 1200) {
    const tierColour = kart.driftTier >= 0 ? DRIFT_TIERS[kart.driftTier].colour : "#ffffff";
    for (let i = 0; i < 7; i++) {
      const t = ((now * 3 + i / 7) % 1);
      const px = x - kart.driftDir * w * (0.3 + t * 0.35) + Math.sin(i * 7.3) * w * 0.08;
      const py = yGround - lift - t * h * 0.4;
      ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.75)" : tierColour;
      ctx.globalAlpha = 0.75 * (1 - t);
      ctx.beginPath();
      ctx.arc(px, py, w * (0.05 + t * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawNameTag(ctx, kart, x, y, scale) {
  const label = kart.isPlayer ? "YOU" : kart.name;
  ctx.font = "900 " + Math.max(11, Math.round(17 * scale)) + "px Arial, sans-serif";
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? "#ff6b57" : "rgba(13,59,66,0.82)";
  roundRect(ctx, x - w / 2, y - 13 * scale, w, 24 * scale, 8 * scale);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 7 * scale, y + 11 * scale);
  ctx.lineTo(x + 7 * scale, y + 11 * scale);
  ctx.lineTo(x, y + 22 * scale);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fffdf4";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
}
