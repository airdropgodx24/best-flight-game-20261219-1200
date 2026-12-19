// Emberline renderer: a painter's-algorithm pseudo-3D valley on canvas.
// Far strips first, then lake/runway/fire/smoke/rings/trees near-to-far
// sorted by depth, then the aircraft (chase) or the cockpit frame.
// One palette throughout: dusk blue sky, ember orange fire, pine green.

import { VALLEY, LAKE, RUNWAY, SMOKE_COLUMNS, FIRE_FRONTS, SPOT_RINGS,
         PINES, terrainHeight, valleyBend, hash01 } from './world.js';

export const W = 1280, H = 800;
const FOCAL = 560;

export function makeCamera(s) {
  return {
    x: s.px, z: s.pz, alt: s.alt + 17,
    horizon: 318 - s.pitch * 46 + s.climb * 0.7,
    cx: W / 2 - s.bank * 54,
  };
}
// Project a world point; returns null when behind/too close.
export function project(cam, x, alt, z) {
  const dz = z - cam.z;
  if (dz < 14) return null;
  const scale = FOCAL / (dz + 70);
  return {
    x: cam.cx + (x - cam.x) * scale * 2.1,
    y: cam.horizon + (cam.alt - alt) * scale * 2.1,
    scale, dz,
  };
}

function sky(ctx, s, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#22355e'); g.addColorStop(0.34, '#6a4a6e');
  g.addColorStop(0.52, '#d96f3c'); g.addColorStop(0.62, '#f2a541');
  g.addColorStop(0.66, '#7a4a34'); g.addColorStop(1, '#2c1c1c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Low sun ahead-left, the light the whole valley is lit by.
  const sunX = cam.cx - 330, sunY = cam.horizon - 92;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)');
  glow.addColorStop(0.18, 'rgba(255,160,80,0.55)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
  ctx.fillStyle = '#ffe3a8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fill();
  // Distant headwall peaks, two hazy ridges.
  for (const [base, amp, col] of [[cam.horizon + 6, 84, 'rgba(74,52,84,0.6)'],
                                  [cam.horizon + 22, 56, 'rgba(52,40,58,0.78)']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 64) {
      const peak = amp * (0.45 + hash01((x / 64) * 7 + amp) * 0.75);
      ctx.lineTo(x + 32, base - peak); ctx.lineTo(x + 64, base - amp * 0.25);
    }
    ctx.lineTo(W, base); ctx.closePath(); ctx.fill();
  }
  // Smoke haze bands drifting over the valley mouth.
  ctx.fillStyle = 'rgba(70,52,60,0.28)';
  for (let i = 0; i < 5; i++) {
    const y = cam.horizon - 60 + i * 26 + Math.sin(s.time * 0.2 + i) * 4;
    ctx.beginPath(); ctx.ellipse(cam.cx + (i - 2) * 210, y, 300, 17, 0, 0, 7); ctx.fill();
  }
}

function terrainStrip(ctx, s, cam, zNear, zFar) {
  const xs = [];
  for (let x = -300; x <= 300; x += 25) xs.push(x);
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1];
    const a = project(cam, x0, terrainHeight(x0, zFar), zFar);
    const b = project(cam, x1, terrainHeight(x1, zFar), zFar);
    const c = project(cam, x1, terrainHeight(x1, zNear), zNear);
    const d = project(cam, x0, terrainHeight(x0, zNear), zNear);
    if (!a || !b || !c || !d) continue;
    const midX = (x0 + x1) / 2, midZ = (zNear + zFar) / 2;
    const h = terrainHeight(midX, midZ);
    const bend = valleyBend(midZ);
    const scorched = FIRE_FRONTS.some((f, fi) =>
      !s.frontDown[fi] && Math.abs(f.z - midZ) < 190 && Math.abs(f.x - midX) < 120);
    let col;
    if (scorched) col = h > 60 ? '#4a3430' : '#3a2723';
    else if (h > 190) col = '#8d7d84';
    else if (h > 110) col = '#5d5a52';
    else if (h > 46) col = '#33513a';
    else if (Math.abs(midX - bend - 20) < 8) col = '#3d7f96';    // the valley river
    else if (Math.abs(midX - bend) < 34) col = '#7d8f4e';        // meadow flat
    else col = '#45683e';
    // Depth haze: far strips melt toward the ember sky.
    const fog = Math.min(0.62, Math.max(0, (zFar - cam.z - 260) / 1300));
    ctx.fillStyle = col; ctx.globalAlpha = 1 - fog * 0.55;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    if (fog > 0.05) {
      ctx.fillStyle = `rgba(217,111,60,${fog * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function groundQuad(ctx, cam, x0, x1, z0, z1, alt, fill) {
  const a = project(cam, x0, alt, z1), b = project(cam, x1, alt, z1);
  const c = project(cam, x1, alt, z0), d = project(cam, x0, alt, z0);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
}

function lakeAndRunway(ctx, s, cam) {
  // Mirror Lake: dusk-blue with a sun glitter lane.
  if (LAKE.z1 > cam.z && LAKE.z0 < cam.z + 1500) {
    groundQuad(ctx, cam, LAKE.x0, LAKE.x1, Math.max(LAKE.z0, cam.z + 16), LAKE.z1, 3, '#2e6f8e');
    groundQuad(ctx, cam, -58, -30, Math.max(LAKE.z0, cam.z + 16), LAKE.z1, 3.4, 'rgba(255,190,110,0.5)');
    const p = project(cam, (LAKE.x0 + LAKE.x1) / 2, 6, LAKE.z1 - 30);
    if (p && p.dz < 900) label(ctx, p.x, p.y, LAKE.name + ' — SCOOP LOW', '#bfe9ff', Math.max(13, 30 * p.scale));
  }
  // Ember Strip: dark gravel, white threshold + centreline, lanterns.
  if (RUNWAY.z1 > cam.z && RUNWAY.z0 < cam.z + 1700) {
    groundQuad(ctx, cam, -RUNWAY.half, RUNWAY.half, Math.max(RUNWAY.z0, cam.z + 16), RUNWAY.z1, 4, '#33302e');
    for (let z = RUNWAY.z0 + 26; z < RUNWAY.z1 - 20; z += 62) {
      if (z < cam.z + 20) continue;
      groundQuad(ctx, cam, -1.6, 1.6, z, z + 30, 4.6, '#f4ead2');
    }
    groundQuad(ctx, cam, -RUNWAY.half, RUNWAY.half, RUNWAY.z0, RUNWAY.z0 + 16, 4.6, '#f4ead2');
    for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 88) {
      for (const side of [-1, 1]) {
        const p = project(cam, side * (RUNWAY.half + 5), 7, z);
        if (!p) continue;
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 9 * p.scale), 0, 7); ctx.fill();
      }
    }
    const p = project(cam, 0, 10, RUNWAY.z0 + 40);
    if (p && p.dz < 1200) label(ctx, p.x, p.y - 26 * p.scale, RUNWAY.name, '#ffe9b8', Math.max(14, 34 * p.scale));
  }
}

export function label(ctx, x, y, text, col, size) {
  size = Math.max(13, Math.min(30, size));
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,10,8,0.55)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 8, y - size * 0.82, w + 16, size * 1.25);
  ctx.fillStyle = col; ctx.fillText(text, x, y);
}

function fireAndSmoke(ctx, s, cam) {
  // Fire fronts: a glowing line of flame tongues across the pines.
  FIRE_FRONTS.forEach((f, fi) => {
    const dz = f.z - cam.z;
    if (dz < -80 || dz > 1500) return;
    if (!s.frontDown[fi]) {
      for (let i = 0; i < 26; i++) {
        const fx = f.x - f.r + (i / 25) * f.r * 2 + (hash01(i * 31 + fi) - 0.5) * 12;
        const fz = f.z + (hash01(i * 17 + fi) - 0.5) * 46;
        const base = project(cam, fx, terrainHeight(fx, fz), fz);
        if (!base) continue;
        const fh = (38 + hash01(i * 13) * 42 + Math.sin(s.time * 9 + i * 1.7) * 6) * base.scale * 2.1;
        const fw = Math.max(2, 15 * base.scale * 2.1);
        const grad = ctx.createLinearGradient(0, base.y, 0, base.y - fh);
        grad.addColorStop(0, 'rgba(255,90,20,0.95)');
        grad.addColorStop(0.55, 'rgba(255,160,40,0.85)');
        grad.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(base.x - fw / 2, base.y);
        ctx.quadraticCurveTo(base.x, base.y - fh, base.x + fw / 2, base.y);
        ctx.closePath(); ctx.fill();
      }
      const p = project(cam, f.x, 60, f.z);
      if (p && p.dz < 760) label(ctx, p.x, p.y, '🔥 ' + f.label + ' — DROP HERE', '#ffb066', Math.max(14, 40 * p.scale));
    } else {
      const p = project(cam, f.x, 26, f.z);
      if (p && p.dz < 900) label(ctx, p.x, p.y, f.label + ' DOWN ✓', '#9fe8a8', Math.max(13, 34 * p.scale));
    }
  });
  // Smoke columns: stacked translucent puffs leaning with the wind.
  for (const c of SMOKE_COLUMNS) {
    const dz = c.z - cam.z;
    if (dz < -60 || dz > 1600) continue;
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const alt = 14 + t * (c.top - 14);
      const x = c.x + c.lean * t + Math.sin(s.time * 0.7 + i * 1.3 + c.z) * 4;
      const p = project(cam, x, alt, c.z);
      if (!p) continue;
      const r = Math.min(96, (11 + t * 24) * p.scale * 2.1);
      ctx.fillStyle = i < 2 ? 'rgba(96,48,34,0.66)' : 'rgba(58,48,58,0.58)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.72, 0, 0, 7); ctx.fill();
    }
  }
}

function rings(ctx, s, cam) {
  SPOT_RINGS.forEach((r, i) => {
    if (s.spotDone[i]) return;
    const p = project(cam, r.x, r.alt, r.z);
    if (!p || p.dz > 1500) return;
    const rx = r.r * p.scale * 2.1, ry = rx * 0.42;
    ctx.strokeStyle = 'rgba(110,231,255,0.28)'; ctx.lineWidth = Math.max(6, 26 * p.scale);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = Math.max(3, 11 * p.scale);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(110,231,255,0.5)'; ctx.lineWidth = 2;
    const g = project(cam, r.x, 4, r.z);
    if (g) { ctx.beginPath(); ctx.moveTo(p.x, p.y + ry); ctx.lineTo(g.x, g.y); ctx.stroke(); }
    label(ctx, p.x, p.y - ry - 12, '◎ ' + r.label, '#aef2ff', Math.max(14, 42 * p.scale));
  });
  // Drop rings over live fronts (gold), approach ring over the strip.
  FIRE_FRONTS.forEach((f, i) => {
    if (s.frontDown[i]) return;
    const p = project(cam, f.x, 108, f.z);
    if (!p || p.dz > 1500) return;
    const rx = f.r * p.scale * 2.1;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = Math.max(3, Math.min(7, 12 * p.scale));
    ctx.setLineDash([16, 10]);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.4, 0, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  });
  const ap = project(cam, 0, 64, RUNWAY.z0 - 130);
  if (ap && ap.dz > 170 && ap.dz < 1600) {
    const rx = 44 * ap.scale * 2.1;
    ctx.strokeStyle = '#9fe8a8'; ctx.lineWidth = Math.max(3, 12 * ap.scale);
    ctx.beginPath(); ctx.ellipse(ap.x, ap.y, rx, rx * 0.4, 0, 0, 7); ctx.stroke();
    label(ctx, ap.x, ap.y - rx * 0.4 - 12, 'APPROACH', '#c9f5cf', Math.max(14, 40 * ap.scale));
  }
}

function pines(ctx, s, cam) {
  for (const t of PINES) {
    const dz = t.z - cam.z;
    if (dz < 18 || dz > 1050) continue;
    const base = project(cam, t.x, terrainHeight(t.x, t.z), t.z);
    if (!base) continue;
    const h = t.h * base.scale * 2.1, w = h * 0.42;
    if (h < 3) continue;
    const scorched = FIRE_FRONTS.some((f, fi) => !s.frontDown[fi] &&
      Math.abs(f.z - t.z) < 150 && Math.abs(f.x - t.x) < 95);
    ctx.fillStyle = scorched ? '#241a16' : (t.tone < 0.5 ? '#1e4028' : '#2a5634');
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x - w / 2, base.y); ctx.lineTo(base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = scorched ? '#17100d' : '#17331f';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h * 1.18);
    ctx.lineTo(base.x - w * 0.34, base.y - h * 0.42);
    ctx.lineTo(base.x + w * 0.34, base.y - h * 0.42);
    ctx.closePath(); ctx.fill();
  }
}

// The spotter plane from behind: high wing, orange cheatline, taildragger
// stance, blurred prop disc at the nose (visible past the fuselage).
export function drawPlane(ctx, s, cx, cy, scale, bank) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank * 0.5); ctx.scale(scale, scale);
  // Wings (high, slight dihedral) with orange tips.
  ctx.fillStyle = '#f2ede2';
  ctx.beginPath();
  ctx.moveTo(-252, -58); ctx.lineTo(-30, -86); ctx.lineTo(30, -86); ctx.lineTo(252, -58);
  ctx.lineTo(252, -34); ctx.lineTo(30, -58); ctx.lineTo(-30, -58); ctx.lineTo(-252, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e85d1f';
  ctx.fillRect(-252, -58, 58, 24); ctx.fillRect(194, -58, 58, 24);
  ctx.fillStyle = 'rgba(30,30,40,0.85)';
  ctx.fillRect(-196, -60, 10, 26); ctx.fillRect(186, -60, 10, 26); // aileron gaps
  // Wing struts down to the fuselage.
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 7;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 150, -44); ctx.lineTo(side * 26, 44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 96, -52); ctx.lineTo(side * 24, 40); ctx.stroke();
  }
  // Fuselage: tapered body, cabin glass, orange cheatline.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#cfc7b4'); body.addColorStop(0.5, '#fdf8ec'); body.addColorStop(1, '#c9bfa8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, -92); ctx.quadraticCurveTo(0, -108, 30, -92);
  ctx.quadraticCurveTo(48, -20, 38, 58); ctx.quadraticCurveTo(26, 118, 10, 148);
  ctx.lineTo(-10, 148); ctx.quadraticCurveTo(-26, 118, -38, 58);
  ctx.quadraticCurveTo(-48, -20, -30, -92); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20303e';
  ctx.beginPath();
  ctx.moveTo(-27, -88); ctx.quadraticCurveTo(0, -100, 27, -88);
  ctx.quadraticCurveTo(32, -52, 24, -34); ctx.lineTo(-24, -34);
  ctx.quadraticCurveTo(-32, -52, -27, -88); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-11, -66, 9, 20, 0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#e85d1f';
  ctx.beginPath();
  ctx.moveTo(-40, 6); ctx.lineTo(40, 6); ctx.lineTo(36, 34); ctx.lineTo(-36, 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#20303e'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('EMBER-1', 0, 26);
  // Tailplane + fin with the ember stripe.
  ctx.fillStyle = '#f2ede2';
  ctx.beginPath();
  ctx.moveTo(-104, 128); ctx.lineTo(104, 128); ctx.lineTo(96, 152); ctx.lineTo(-96, 152);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e85d1f';
  ctx.beginPath();
  ctx.moveTo(-13, 150); ctx.lineTo(-6, 74); ctx.quadraticCurveTo(0, 62, 8, 74);
  ctx.lineTo(14, 150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf8ec'; ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('E1', 1, 118);
  // Fixed gear + spats, and the water tank belly door.
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 8;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 24, 52); ctx.lineTo(side * 58, 116); ctx.stroke();
    ctx.fillStyle = '#23262e';
    ctx.beginPath(); ctx.ellipse(side * 62, 128, 17, 26, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e85d1f';
    ctx.beginPath(); ctx.ellipse(side * 62, 118, 17, 12, 0, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#8a2f12'; ctx.fillRect(-20, 58, 40, 12);
  ctx.restore();
}

function waterDrop(ctx, s, cx, cy) {
  if (s.dropFx <= 0) return;
  const t = 1.1 - s.dropFx;
  ctx.fillStyle = 'rgba(140,220,255,0.85)';
  for (let i = 0; i < 90; i++) {
    const spread = hash01(i * 3) - 0.5, lag = hash01(i * 5);
    const x = cx + spread * (130 + t * 460);
    const y = cy + 46 + lag * 150 + t * t * 280;
    if (y > H) continue;
    ctx.beginPath(); ctx.ellipse(x, y, 3 + lag * 5, 8 + lag * 12, spread * 0.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,240,255,0.9)';
  ctx.font = '800 26px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('💧 WATER AWAY', cx, cy - 150);
}

export function drawScene(ctx, s, cameraMode) {
  const cam = makeCamera(s);
  const shakeX = s.shake > 0 ? (hash01(Math.floor(s.time * 40)) - 0.5) * 14 * s.shake : 0;
  const shakeY = s.shake > 0 ? (hash01(Math.floor(s.time * 40) + 9) - 0.5) * 10 * s.shake : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);
  sky(ctx, s, cam);
  // Terrain strips far -> near (painter's algorithm).
  const edges = [];
  for (let dz = 1500; dz > 26; dz *= 0.86) edges.push(cam.z + dz);
  edges.push(cam.z + 26);
  for (let i = 0; i < edges.length - 1; i++) terrainStrip(ctx, s, cam, edges[i + 1], edges[i]);
  lakeAndRunway(ctx, s, cam);
  fireAndSmoke(ctx, s, cam);
  rings(ctx, s, cam);
  pines(ctx, s, cam);
  // Aircraft shadow on the ground below (chase view depth cue).
  if (cameraMode === 'chase') {
    const sh = project(cam, s.px, terrainHeight(s.px, s.pz + 30), s.pz + 30);
    if (sh) {
      ctx.fillStyle = 'rgba(10,8,10,0.35)';
      ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 90, 16, 0, 0, 7); ctx.fill();
    }
    const px = W / 2 + s.bank * 40, py = 588 - s.pitch * 34;
    waterDrop(ctx, s, px, py);
    drawPlane(ctx, s, px, py, 1.02, s.bank);
  } else {
    waterDrop(ctx, s, W / 2, 430);
  }
  ctx.restore();
  return cam;
}
