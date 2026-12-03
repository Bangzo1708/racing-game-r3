// Everything the eye sees: the dusk sky and the volcano, the road in
// perspective, the roadside, the cars, the smoke and sparks, and the HUD —
// lap, position, time, minimap, speedometer and nitro. No rules here, only
// drawing what physics.js already decided.

import { GRID, RACE, ROAD, VIEW } from './config.js';
import { findSegment, trackOutline } from './track.js';

const SEG = ROAD.segmentLength;
const W = VIEW.width;
const H = VIEW.height;

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = p.world.x - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = ROAD.cameraDepth / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * (W / 2));
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * (H / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD.roadWidth * (W / 2));
}

function drawSky(ctx, race, skyShift) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  sky.addColorStop(0, '#1d1533');
  sky.addColorStop(0.45, '#57244a');
  sky.addColorStop(0.8, '#c65a2e');
  sky.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.55);

  // Low sun, half-sunk behind the volcano's shoulder.
  const sunX = W * 0.72 - skyShift * 0.4;
  const sunY = H * 0.34;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 150, 70, 0.55)');
  glow.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // The volcano: one silhouette the whole island is named for, its crater
  // glowing, drifting with the road's bends.
  const vx = W * 0.42 - skyShift * 0.9;
  const base = H * 0.55;
  ctx.fillStyle = '#241a2e';
  ctx.beginPath();
  ctx.moveTo(vx - 300, base);
  ctx.lineTo(vx - 90, H * 0.16);
  ctx.lineTo(vx - 34, H * 0.13);
  ctx.lineTo(vx + 30, H * 0.13);
  ctx.lineTo(vx + 110, H * 0.18);
  ctx.lineTo(vx + 320, base);
  ctx.closePath();
  ctx.fill();
  // Lava in the crater mouth, pulsing with the race clock.
  const pulse = 0.55 + 0.35 * Math.sin(race.raceTime * 2.4);
  ctx.fillStyle = `rgba(255, ${Math.round(90 + 60 * pulse)}, 20, ${0.75 * pulse + 0.2})`;
  ctx.beginPath();
  ctx.moveTo(vx - 34, H * 0.13);
  ctx.lineTo(vx + 30, H * 0.13);
  ctx.lineTo(vx + 12, H * 0.155);
  ctx.lineTo(vx - 16, H * 0.155);
  ctx.closePath();
  ctx.fill();
  // A thin smoke ribbon curling off the crater.
  ctx.strokeStyle = 'rgba(200, 190, 210, 0.35)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(vx - 2, H * 0.12);
  ctx.quadraticCurveTo(vx + 40, H * 0.07, vx + 90, H * 0.09);
  ctx.stroke();

  // Distant ridge, darker, for depth behind the road.
  ctx.fillStyle = '#2e2140';
  ctx.beginPath();
  ctx.moveTo(0, base);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, base - 26 - 22 * Math.sin((x + skyShift) * 0.011));
  }
  ctx.lineTo(W, base);
  ctx.closePath();
  ctx.fill();
}

function drawPalm(ctx, x, y, h, seed) {
  const lean = (seed - 0.5) * h * 0.22;
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
  ctx.stroke();
  const topX = x + lean;
  const topY = y - h;
  ctx.strokeStyle = '#2f9e4f';
  ctx.lineWidth = Math.max(2, h * 0.03);
  for (let i = 0; i < 6; i += 1) {
    const ang = (-Math.PI / 2) + (i - 2.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(ang) * h * 0.32,
      topY + Math.sin(ang) * h * 0.32 - h * 0.08,
      topX + Math.cos(ang) * h * 0.52,
      topY + Math.sin(ang) * h * 0.52 + h * 0.14,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a26';
  ctx.beginPath();
  ctx.arc(topX, topY, h * 0.05, 0, Math.PI * 2);
  ctx.fill();
}

function drawLavaRock(ctx, x, y, h, seed) {
  ctx.fillStyle = '#17131a';
  ctx.beginPath();
  ctx.moveTo(x - h * 0.5, y);
  ctx.lineTo(x - h * 0.34, y - h * 0.62);
  ctx.lineTo(x + h * 0.05, y - h * 0.85);
  ctx.lineTo(x + h * 0.42, y - h * 0.5);
  ctx.lineTo(x + h * 0.5, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(255, ${100 + Math.floor(seed * 60)}, 20, 0.85)`;
  ctx.lineWidth = Math.max(1, h * 0.03);
  ctx.beginPath();
  ctx.moveTo(x - h * 0.2, y - h * 0.2);
  ctx.lineTo(x - h * 0.05, y - h * 0.55);
  ctx.lineTo(x + h * 0.18, y - h * 0.34);
  ctx.stroke();
}

function drawTorch(ctx, x, y, h, flicker) {
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = Math.max(2, h * 0.05);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h * 0.7);
  ctx.stroke();
  const fx = x + Math.sin(flicker * 9) * h * 0.03;
  const fy = y - h * 0.82;
  const flame = ctx.createRadialGradient(fx, fy, 1, fx, fy, h * 0.22);
  flame.addColorStop(0, 'rgba(255, 230, 120, 0.95)');
  flame.addColorStop(0.5, 'rgba(255, 120, 30, 0.75)');
  flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(fx, fy, h * 0.11, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBanner(ctx, x, y, h) {
  ctx.strokeStyle = '#222';
  ctx.lineWidth = Math.max(2, h * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const bw = h * 0.5;
  const bh = h * 0.34;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f2ea';
      ctx.fillRect(x - bw / 2 + (c * bw) / 4, y - h + (r * bh) / 3, bw / 4, bh / 3);
    }
  }
}

function drawSprite(ctx, sprite, seg, race) {
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + scale * sprite.offset * ROAD.roadWidth * (W / 2);
  const destY = seg.p1.screen.y;
  const size = seg.p1.screen.w * 0.42;
  if (size < 3 || destY > seg.clip) return;
  if (sprite.kind === 'palm') drawPalm(ctx, destX, destY, size * 1.5, sprite.seed);
  else if (sprite.kind === 'lavaRock' || sprite.kind === 'boulder') drawLavaRock(ctx, destX, destY, size, sprite.seed);
  else if (sprite.kind === 'torch') drawTorch(ctx, destX, destY, size * 1.1, race.raceTime + sprite.seed * 7);
  else if (sprite.kind === 'banner') drawBanner(ctx, destX, destY, size * 1.3);
}

// The car from behind, drawn with plain shapes so no image file is needed.
// w is the width on screen; the body, wing, lights and number all scale.
function drawCar(ctx, cx, bottomY, w, spec, opts = {}) {
  const h = w * 0.58;
  const lean = opts.lean || 0;
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.rotate(lean);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.56, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0d0d10';
  roundRect(ctx, -w * 0.52, -h * 0.34, w * 0.13, h * 0.34, w * 0.02);
  ctx.fill();
  roundRect(ctx, w * 0.39, -h * 0.34, w * 0.13, h * 0.34, w * 0.02);
  ctx.fill();
  // Body: wide at the base, tucked at the roof.
  ctx.fillStyle = spec.body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.08);
  ctx.lineTo(-w * 0.44, -h * 0.62);
  ctx.quadraticCurveTo(-w * 0.4, -h * 0.78, -w * 0.3, -h * 0.8);
  ctx.lineTo(w * 0.3, -h * 0.8);
  ctx.quadraticCurveTo(w * 0.4, -h * 0.78, w * 0.44, -h * 0.62);
  ctx.lineTo(w * 0.5, -h * 0.08);
  ctx.quadraticCurveTo(w * 0.5, 0, w * 0.44, 0);
  ctx.lineTo(-w * 0.44, 0);
  ctx.quadraticCurveTo(-w * 0.5, 0, -w * 0.5, -h * 0.08);
  ctx.closePath();
  ctx.fill();
  // Centre stripe.
  ctx.fillStyle = spec.stripe;
  ctx.fillRect(-w * 0.07, -h * 0.8, w * 0.14, h * 0.8);
  // Rear window.
  ctx.fillStyle = '#101018';
  roundRect(ctx, -w * 0.3, -h * 0.76, w * 0.6, h * 0.3, w * 0.03);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(-w * 0.3, -h * 0.76, w * 0.6, h * 0.07);
  // Spoiler for the winged cars.
  if (spec.rear === 'wing') {
    ctx.fillStyle = '#14141a';
    ctx.fillRect(-w * 0.34, -h * 0.56, w * 0.05, h * 0.12);
    ctx.fillRect(w * 0.29, -h * 0.56, w * 0.05, h * 0.12);
    ctx.fillStyle = spec.body;
    roundRect(ctx, -w * 0.52, -h * 0.68, w * 1.04, h * 0.1, w * 0.02);
    ctx.fill();
  }
  // Taillights: bright when braking, glowing when boosting.
  const brakeGlow = opts.braking ? 1 : 0.55;
  const boostGlow = opts.boosting ? 1 : 0;
  ctx.fillStyle = `rgba(255, 40, 30, ${Math.max(brakeGlow, boostGlow)})`;
  roundRect(ctx, -w * 0.46, -h * 0.3, w * 0.2, h * 0.09, w * 0.02);
  ctx.fill();
  roundRect(ctx, w * 0.26, -h * 0.3, w * 0.2, h * 0.09, w * 0.02);
  ctx.fill();
  if (opts.boosting) {
    ctx.fillStyle = 'rgba(255, 170, 40, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, 0);
    ctx.lineTo(0, h * 0.22 + Math.random() * h * 0.1);
    ctx.lineTo(w * 0.1, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Number plate.
  ctx.fillStyle = '#f5f2ea';
  roundRect(ctx, -w * 0.13, -h * 0.2, w * 0.26, h * 0.14, w * 0.015);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = `bold ${Math.max(8, h * 0.11)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.tag, 0, -h * 0.13);
  ctx.restore();
}

function drawRoadSegment(ctx, seg, index) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const grass = Math.floor(seg.index / ROAD.rumbleLength) % 2 === 0 ? '#2b332b' : '#262c26';
  ctx.fillStyle = grass;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const rumbleW1 = p1.w * 1.16;
  const rumbleW2 = p2.w * 1.16;
  const rumbleColor = Math.floor(seg.index / ROAD.rumbleLength) % 2 === 0 ? '#c23b2e' : '#e8e2d4';
  polygon(ctx, p1.x - rumbleW1, p1.y, p1.x + rumbleW1, p1.y, p2.x + rumbleW2, p2.y, p2.x - rumbleW2, p2.y, rumbleColor);
  const roadColor = Math.floor(seg.index / ROAD.rumbleLength) % 2 === 0 ? '#43434c' : '#3e3e46';
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, roadColor);
  if (seg.index < 2) {
    // The finish line: a checkered band across the whole road.
    for (let c = -6; c < 6; c += 1) {
      const yTop = lerp(p2.y, p1.y, 0.5);
      polygon(
        ctx,
        lerp(p1.x - p1.w, p1.x + p1.w, (c + 6) / 12), p1.y,
        lerp(p1.x - p1.w, p1.x + p1.w, (c + 7) / 12), p1.y,
        lerp(p2.x - p2.w, p2.x + p2.w, (c + 7) / 12), yTop,
        lerp(p2.x - p2.w, p2.x + p2.w, (c + 6) / 12), yTop,
        (c + Math.floor(seg.index)) % 2 === 0 ? '#f5f2ea' : '#111111',
      );
    }
  } else if (Math.floor(seg.index / ROAD.rumbleLength) % 2 === 0) {
    // Dashed centre line.
    const lw1 = p1.w * 0.02;
    const lw2 = p2.w * 0.02;
    polygon(ctx, p1.x - lw1, p1.y, p1.x + lw1, p1.y, p2.x + lw2, p2.y, p2.x - lw2, p2.y, '#d8d2c2');
  }
  // Fog settles over the far road.
  const fog = Math.pow(index / ROAD.drawDistance, 2.2) * 0.55;
  if (fog > 0.01) {
    ctx.fillStyle = `rgba(64, 44, 66, ${fog})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

function drawMinimap(ctx, race) {
  const boxX = W - 216;
  const boxY = 16;
  const boxW = 200;
  const boxH = 128;
  ctx.fillStyle = 'rgba(10, 10, 16, 0.72)';
  roundRect(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const outline = trackOutline(race.track);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of outline) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const scale = Math.min((boxW - 28) / (maxX - minX), (boxH - 28) / (maxZ - minZ));
  const toMap = (x, z) => ({
    x: boxX + boxW / 2 + (x - (minX + maxX) / 2) * scale,
    y: boxY + boxH / 2 + (z - (minZ + maxZ) / 2) * scale,
  });
  ctx.strokeStyle = '#cfc9bd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  outline.forEach((p, i) => {
    const m = toMap(p.x, p.z);
    if (i === 0) ctx.moveTo(m.x, m.y);
    else ctx.lineTo(m.x, m.y);
  });
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const start = toMap(outline[0].x, outline[0].z);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(start.x - 3, start.y - 3, 6, 6);
  for (const car of race.cars) {
    const segIndex = Math.floor(car.z / SEG) % outline.length;
    const m = toMap(outline[(segIndex + outline.length) % outline.length].x, car.z);
    ctx.fillStyle = car === race.player ? '#ffffff' : car.spec.body;
    ctx.beginPath();
    ctx.arc(m.x, m.y, car === race.player ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (car === race.player) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('VOLCANO ISLAND', boxX + 10, boxY + boxH - 8);
}

function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function drawHud(ctx, race) {
  const player = race.player;
  // The needle and the number stop at the gauge's end even mid-nitro.
  const shownPercent = Math.min(player.speedPercent, 1);
  const kmh = Math.round(Math.min(player.speedPercent, 1.25) * RACE.topKmh);
  const gear = Math.min(6, 1 + Math.floor(shownPercent * 6));

  // Top-left race panel.
  ctx.fillStyle = 'rgba(10, 10, 16, 0.72)';
  roundRect(ctx, 16, 16, 250, 108, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`P${race.position}/8`, 150, 48);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = '15px sans-serif';
  ctx.fillText(`TIME  ${formatTime(race.raceTime)}`, 30, 76);
  ctx.fillText(`BEST  ${formatTime(player.bestLap)}`, 30, 100);
  ctx.fillStyle = '#37e0c8';
  ctx.fillText(`LAP ${formatTime(player.lapTime)}`, 150, 100);

  drawMinimap(ctx, race);

  // Bottom-right speedometer.
  const gx = W - 150;
  const gy = H - 118;
  const gr = 92;
  ctx.fillStyle = 'rgba(10, 10, 16, 0.72)';
  ctx.beginPath();
  ctx.arc(gx, gy, gr + 18, Math.PI, 0);
  ctx.lineTo(gx + gr + 18, gy + 26);
  ctx.lineTo(gx - gr - 18, gy + 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, Math.PI, 0);
  ctx.stroke();
  for (let i = 0; i <= 6; i += 1) {
    const a = Math.PI + (i / 6) * Math.PI;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * (gr - 8), gy + Math.sin(a) * (gr - 8));
    ctx.lineTo(gx + Math.cos(a) * gr, gy + Math.sin(a) * gr);
    ctx.stroke();
  }
  const needle = Math.PI + shownPercent * Math.PI;
  ctx.strokeStyle = player.boosting ? '#ff8a2a' : '#ff3b2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(needle) * (gr - 14), gy + Math.sin(needle) * (gr - 14));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), gx, gy - 6);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillText('KM/H', gx, gy + 14);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`GEAR ${gear}`, gx, gy + 38);
  // Nitro bar.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, gx - 70, gy + 50, 140, 12, 6);
  ctx.fill();
  ctx.fillStyle = player.boosting ? '#ff8a2a' : '#37e0c8';
  if (player.nitro > 0.01) {
    roundRect(ctx, gx - 70, gy + 50, 140 * player.nitro, 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(player.boosting ? 'NITRO!' : 'NITRO — SHIFT', gx, gy + 78);

  // Bottom-left hints.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ARROWS / WASD — drive      SHIFT — nitro      R — restart', 18, H - 18);

  // Speed streaks at full tilt.
  if (player.speedPercent > 0.72 && race.raceState === 'racing') {
    const strength = (player.speedPercent - 0.72) / 0.28;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * strength})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const side = i % 2 === 0 ? 0 : W;
      const y = ((i * 137 + race.raceTime * 900) % H);
      const len = 40 + player.speedPercent * 90;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? 0 : W, y);
      ctx.lineTo(side === 0 ? len : W - len, y + 8);
      ctx.stroke();
    }
  }

  // Centre message (GO!, LAP 2, P3...). Never over the finish panel.
  if (race.messageTime > 0 && race.message && race.raceState !== 'finished') {
    const alpha = clamp(race.messageTime, 0, 1);
    ctx.fillStyle = `rgba(255, 210, 62, ${alpha})`;
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(race.message, W / 2, H * 0.3);
  }

  // Countdown lights.
  if (race.raceState === 'countdown') {
    const lit = race.countdown > 2.6 ? 0 : race.countdown > 1.6 ? 1 : race.countdown > 0.6 ? 2 : 3;
    for (let i = 0; i < 3; i += 1) {
      const x = W / 2 + (i - 1) * 76;
      ctx.fillStyle = i < lit ? '#ff3b2e' : 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(x, 150, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (lit === 3) {
      ctx.fillStyle = '#37e0c8';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GET READY', W / 2, 210);
    }
  }
  if (race.goFlash > 0) {
    ctx.fillStyle = `rgba(55, 224, 200, ${clamp(race.goFlash, 0, 1)})`;
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', W / 2, H * 0.3);
  }
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('MAKE.FUN  ·  VOLCANO ISLAND CIRCUIT', W / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px sans-serif';
  ctx.fillText('ASHFALL GP', W / 2, 232);
  ctx.fillStyle = '#ff8a2a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('3 LAPS AROUND A LIVE VOLCANO — 8 CARS, ONE WINNER', W / 2, 272);
  // The grid.
  ctx.font = 'bold 16px sans-serif';
  GRID.forEach((spec, i) => {
    const x = W / 2 - 330 + (i % 4) * 220;
    const y = 340 + Math.floor(i / 4) * 44;
    ctx.fillStyle = spec.body;
    ctx.beginPath();
    ctx.arc(x - 64, y - 5, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${spec.name}`, x - 46, y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '13px sans-serif';
    ctx.fillText(i === 0 ? 'you — ember white' : `top ${Math.round(spec.top * 312)} km/h`, x - 46, y + 16);
    ctx.font = 'bold 16px sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(race.raceTime * 4);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.fillText('PRESS ENTER OR CLICK START TO RACE', W / 2, 500);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = '16px sans-serif';
  ctx.fillText('ARROWS / WASD to drive  ·  SHIFT for nitro  ·  brake early for the lava hairpin', W / 2, 540);
  ctx.fillText('Draft behind rivals for a tow — and mind the torches on the volcano climb.', W / 2, 566);
  // Start button (mouse).
  ctx.fillStyle = '#ff5a1f';
  roundRect(ctx, W / 2 - 130, 600, 260, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('START RACE', W / 2, 636);
}

function drawFinish(ctx, race) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.66)';
  ctx.fillRect(0, 0, W, H);
  const player = race.player;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('RACE COMPLETE', W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText(`P${race.position}`, W / 2, 250);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = race.position <= 3 ? '#37e0c8' : '#ffffff';
  ctx.fillText(
    race.position === 1 ? 'VOLCANO CHAMPION!' : race.position <= 3 ? 'ON THE PODIUM!' : 'FINISHED — RUN IT BACK',
    W / 2,
    292,
  );
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '20px sans-serif';
  ctx.fillText(`TOTAL TIME   ${formatTime(player.finishTime || race.raceTime)}`, W / 2, 350);
  ctx.fillText(`BEST LAP   ${formatTime(player.bestLap)}`, W / 2, 384);
  ctx.fillText(`LAST LAP   ${formatTime(player.lastLap)}`, W / 2, 418);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO RACE AGAIN', W / 2, 500);
}

// The whole frame: sky, road back-to-front with sprites and rival cars,
// the player car, particles, then HUD and screens.
export function renderRace(ctx, race) {
  const player = race.player;
  // The base segment is the one the player sits on; the camera rides
  // playerZ ahead of it, so segments between the two are behind the camera
  // and skipped by the projection test — including across the loop's wrap.
  const baseSegment = findSegment(race.track, player.z);
  const basePercent = ((player.z % SEG) + SEG) % SEG / SEG;
  const playerY = lerp(baseSegment.p1.world.y, baseSegment.p2.world.y, basePercent);
  const cameraY = playerY + ROAD.cameraHeight;
  const cameraZ = player.z + ROAD.playerZ;

  // The sky drifts with the road's bends so the volcano never sits still.
  race.skyShift = (race.skyShift || 0) + baseSegment.curve * player.speedPercent * 0.55;
  drawSky(ctx, race, race.skyShift);

  const trackLength = race.track.trackLength;
  // Near to far: each band is drawn over the one before it, and maxy is the
  // lowest screen line already covered — a segment whose far edge sits
  // below it is hidden behind a hill crest and skipped. The road's bend is
  // accumulated from the camera outward (roadX/roadDx), never from a world
  // x, so the loop reads the same on either side of the finish line.
  let maxy = H;
  let roadX = 0;
  let roadDx = -(baseSegment.curve * basePercent);
  const toDraw = [];
  for (let n = 0; n < ROAD.drawDistance; n += 1) {
    const seg = race.track.segments[(baseSegment.index + n) % race.track.segments.length];
    const looped = seg.index < baseSegment.index;
    const zOffset = looped ? trackLength : 0;
    seg.clip = maxy;
    seg.fog = n / ROAD.drawDistance;
    project(seg.p1, player.x * ROAD.roadWidth - roadX, cameraY, cameraZ - zOffset);
    project(seg.p2, player.x * ROAD.roadWidth - (roadX + roadDx), cameraY, cameraZ - zOffset);
    if (seg.p1.camera.z <= ROAD.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
      roadX += roadDx;
      roadDx += seg.curve;
      continue;
    }
    drawRoadSegment(ctx, seg, n);
    for (const sprite of seg.sprites) toDraw.push({ n, kind: 'sprite', sprite, seg });
    const carsHere = race.cars
      .filter((car) => car !== player && findSegment(race.track, car.z).index === seg.index)
      .sort((a, b) => b.z - a.z);
    for (const car of carsHere) toDraw.push({ n, kind: 'car', car, seg });
    maxy = seg.p1.screen.y;
    roadX += roadDx;
    roadDx += seg.curve;
  }
  // Roadside and rivals, farthest first, so nearer things paint over them.
  toDraw.sort((a, b) => b.n - a.n);
  for (const item of toDraw) {
    if (item.kind === 'sprite') drawSprite(ctx, item.sprite, item.seg, race);
    else {
      const car = item.car;
      const seg = item.seg;
      // Interpolate inside the segment so the car sits at its true z,
      // not snapped to the segment's near edge.
      const t = ((car.z % SEG) + SEG) % SEG / SEG;
      const carX = lerp(seg.p1.screen.x, seg.p2.screen.x, t)
        + lerp(seg.p1.screen.scale, seg.p2.screen.scale, t) * car.x * ROAD.roadWidth * (W / 2);
      const carY = lerp(seg.p1.screen.y, seg.p2.screen.y, t);
      const carW = Math.min(460, lerp(seg.p1.screen.w, seg.p2.screen.w, t) * 0.5);
      if (carW < 4) continue;
      drawCar(ctx, carX, carY, carW, car.spec, {
        lean: -car.steerHint * 0.06,
        braking: false,
        boosting: false,
      });
    }
  }

  // Smoke and sparks from the player's drift, drawn in world space.
  for (const puff of race.smoke) {
    const seg = findSegment(race.track, puff.z);
    if (seg.p1.screen.scale <= 0) continue;
    const x = seg.p1.screen.x + seg.p1.screen.scale * puff.x * ROAD.roadWidth * (W / 2);
    const size = seg.p1.screen.w * 0.3 * puff.size * puff.life;
    ctx.fillStyle = `rgba(220, 220, 220, ${0.5 * puff.life})`;
    ctx.beginPath();
    ctx.arc(x, seg.p1.screen.y - size * 0.4, Math.max(2, size), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const spark of race.sparks) {
    const seg = findSegment(race.track, spark.z);
    if (seg.p1.screen.scale <= 0) continue;
    const x = seg.p1.screen.x + seg.p1.screen.scale * spark.x * ROAD.roadWidth * (W / 2);
    ctx.strokeStyle = `rgba(255, 170, 40, ${spark.life * 2.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, seg.p1.screen.y - 6);
    ctx.lineTo(x + spark.vx * 14, seg.p1.screen.y - 16);
    ctx.stroke();
  }

  // The player car, planted at the bottom of the frame.
  const steerLean = (race.inputSteer || 0) * 0.05 + (player.drifting ? 0.09 : 0);
  drawCar(ctx, W / 2, H - 8, 300, player.spec, {
    lean: steerLean,
    braking: race.inputBrake || false,
    boosting: player.boosting,
  });
  // Drift smoke at the rear wheels, in screen space so it always reads.
  if (player.drifting) {
    for (let i = 0; i < 6; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const wobble = Math.sin(race.raceTime * 7 + i * 2.1) * 8;
      const px = W / 2 + side * (86 + ((i * 41) % 70)) + wobble;
      const py = H - 26 - ((i * 17) % 46);
      ctx.fillStyle = `rgba(225, 225, 225, ${0.34 - i * 0.04})`;
      ctx.beginPath();
      ctx.arc(px, py, 13 + i * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Orange sparks off the inside rear wheel.
    ctx.strokeStyle = 'rgba(255, 170, 40, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const sx = W / 2 - 120 + i * 12;
      ctx.beginPath();
      ctx.moveTo(sx, H - 18);
      ctx.lineTo(sx - 14 - i * 4, H - 34 - i * 5);
      ctx.stroke();
    }
  }

  drawHud(ctx, race);
  if (race.raceState === 'title') drawTitle(ctx, race);
  if (race.raceState === 'finished') drawFinish(ctx, race);
}
