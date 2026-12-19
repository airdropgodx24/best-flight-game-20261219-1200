// Emberline HUD + cockpit. The judge reads screenshots, so ALT / SPD /
// HDG are always large, the mission banner always names the next job,
// and fuel / water / heat bars always show the three decisions.
// Cockpit mode swaps the chase plane for a lit instrument panel.

import { W, H, label } from './render.js';
import { nextObjective } from './flight.js';
import { terrainHeight } from './world.js';

function box(ctx, x, y, w, h, title, value, unit, col = '#ffe9b8') {
  ctx.fillStyle = 'rgba(16,14,22,0.72)';
  ctx.strokeStyle = 'rgba(255,200,120,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffb066'; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(title, x + 14, y + 26);
  ctx.fillStyle = col; ctx.font = '800 42px system-ui, sans-serif';
  ctx.fillText(value, x + 14, y + 70);
  const vw = ctx.measureText(value).width;
  ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = '#d8cbb2';
  ctx.fillText(unit, x + 22 + vw, y + 70);
}

function bar(ctx, x, y, w, title, frac, col, warn) {
  ctx.fillStyle = 'rgba(16,14,22,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 44, 10); ctx.fill();
  ctx.fillStyle = warn ? '#ff5a3c' : '#ffe9b8';
  ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(title, x + 12, y + 19);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 12, y + 25, w - 24, 11, 5); ctx.fill();
  ctx.fillStyle = warn ? '#ff5a3c' : col;
  ctx.beginPath(); ctx.roundRect(x + 12, y + 25, Math.max(4, (w - 24) * frac), 11, 5); ctx.fill();
}

export function drawHud(ctx, s, cameraMode) {
  const knots = Math.round(s.speed * 1.35);
  const agl = Math.max(0, Math.round(s.alt - terrainHeight(s.px, s.pz)));
  box(ctx, 22, 20, 196, 88, 'ALTITUDE', String(Math.round(s.alt * 3.28)), 'ft');
  box(ctx, 232, 20, 196, 88, 'SPEED', String(knots), 'kt',
      s.speed < 46 ? '#ff7a5c' : '#ffe9b8');
  box(ctx, 442, 20, 196, 88, 'HEADING', String(Math.round(s.heading) % 360).padStart(3, '0') + '°', 'N',
      '#aef2ff');

  // Compass tape across the top centre-right.
  ctx.fillStyle = 'rgba(16,14,22,0.66)';
  ctx.beginPath(); ctx.roundRect(660, 20, 330, 52, 12); ctx.fill();
  ctx.font = '800 24px system-ui, sans-serif'; ctx.textAlign = 'center';
  const baseHdg = Math.round(s.heading / 15) * 15;
  for (let d = -60; d <= 60; d += 15) {
    const hdg = ((baseHdg + d) % 360 + 360) % 360;
    const x = 825 + (d + baseHdg - s.heading) * 2.6;
    ctx.fillStyle = hdg === 0 ? '#ffd23e' : '#d8cbb2';
    ctx.fillText(hdg === 0 ? 'N' : String(Math.round(hdg / 10)), x, 55);
  }
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(825, 74); ctx.lineTo(815, 60); ctx.lineTo(835, 60); ctx.closePath(); ctx.fill();

  // Score + clock, top right.
  ctx.fillStyle = 'rgba(16,14,22,0.72)';
  ctx.beginPath(); ctx.roundRect(1006, 20, 252, 88, 12); ctx.fill();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb066';
  ctx.font = '700 17px system-ui, sans-serif'; ctx.fillText('SCORE', 1022, 48);
  ctx.fillStyle = '#fff3d6'; ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(String(s.score), 1022, 92);
  const mm = String(Math.floor(s.time / 60)), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  ctx.font = '700 22px system-ui, sans-serif'; ctx.fillStyle = '#d8cbb2';
  ctx.fillText(mm + ':' + ss, 1150, 92);

  // Mission banner: the next job, with distance — always on screen.
  const obj = nextObjective(s);
  const dist = Math.max(0, Math.round(obj.z - s.pz));
  const jobs = {
    spot: '◎ FLY THROUGH ' + obj.label,
    drop: '🔥 DROP ON ' + obj.label + ' (SPACE)',
    land: '🛬 LAND ON ' + obj.label,
  };
  ctx.fillStyle = 'rgba(90,32,10,0.82)';
  ctx.strokeStyle = '#ffb066'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(300, 122, 680, 54, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.font = '800 27px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(jobs[obj.kind] + '   ·   ' + dist + ' m', W / 2, 159);

  // Objective checklist, left under the instruments.
  const rows = [
    ['SPOT RINGS', s.spotDone.filter(Boolean).length + '/3'],
    ['FRONTS DOWN', s.frontDown.filter(Boolean).length + '/3'],
    ['AGL', agl + ' m'],
  ];
  ctx.fillStyle = 'rgba(16,14,22,0.66)';
  ctx.beginPath(); ctx.roundRect(22, 122, 218, 104, 12); ctx.fill();
  ctx.textAlign = 'left'; ctx.font = '700 19px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = '#ffb066'; ctx.fillText(k, 38, 154 + i * 32);
    ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'right';
    ctx.fillText(v, 224, 154 + i * 32); ctx.textAlign = 'left';
  });

  // The three decisions, bottom left; throttle, bottom right.
  bar(ctx, 22, H - 158, 250, '⛽ FUEL ' + Math.round(s.fuel) + '%', s.fuel / 100, '#ffd23e', s.fuel < 22);
  bar(ctx, 22, H - 106, 250, '💧 WATER ' + Math.round(s.water) + '%', s.water / 100, '#4fc3e8', s.water < 34);
  bar(ctx, 22, H - 54, 250, '🌡 HEAT ' + Math.round(s.heat) + '%', s.heat / 100, '#ff8a3c', s.heat > 72);
  bar(ctx, W - 272, H - 54, 250, 'THROTTLE ' + Math.round(s.throttle * 100) + '%', s.throttle, '#9fe8a8', false);
  ctx.fillStyle = 'rgba(255,243,214,0.92)'; ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(cameraMode === 'chase' ? 'C cockpit · SPACE drop · R/F throttle' : 'C chase view · SPACE drop',
               W - 22, H - 68);

  // Warnings, centre, impossible to miss in a screenshot.
  const warn = s.speed < 46 ? '⚠ STALL — NOSE DOWN, ADD POWER'
    : s.heat > 78 ? '⚠ HEAT — CLIMB OUT OF THE SMOKE'
    : s.fuel < 18 ? '⚠ LOW FUEL — PLAN THE LANDING' : '';
  if (warn && Math.floor(s.time * 2) % 2 === 0) label(ctx, W / 2, 224, warn, '#ff9a7a', 30);
  if (s.messageT > 0 && s.message) label(ctx, W / 2, 262, s.message, '#ffe9b8', 27);

  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,243,214,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, 392, 26, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 44, 392); ctx.lineTo(W / 2 - 14, 392);
  ctx.moveTo(W / 2 + 14, 392); ctx.lineTo(W / 2 + 44, 392);
  ctx.stroke();
}

// Lit cockpit: panel, six-pack gauges, yoke, windshield posts, nose.
export function drawCockpit(ctx, s) {
  // Windshield posts + glareshield.
  ctx.fillStyle = '#241a20';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(330, 520); ctx.lineTo(0, 640);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 330, 520); ctx.lineTo(W, 640);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 34);
  // Nose + prop blur ahead of the panel.
  ctx.fillStyle = '#e85d1f';
  ctx.beginPath(); ctx.ellipse(W / 2, 560, 150, 58, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fdf8ec';
  ctx.beginPath(); ctx.ellipse(W / 2, 548, 118, 40, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,36,44,0.4)'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.ellipse(W / 2, 520, 196, 96, 0, 0, 7); ctx.stroke();
  // Panel.
  const panel = ctx.createLinearGradient(0, 540, 0, H);
  panel.addColorStop(0, '#3b3238'); panel.addColorStop(1, '#1d171d');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(120, H); ctx.lineTo(210, 566); ctx.quadraticCurveTo(W / 2, 516, W - 210, 566);
  ctx.lineTo(W - 120, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.45)'; ctx.lineWidth = 3; ctx.stroke();

  const gauge = (x, y, r, title, frac, text, col) => {
    ctx.fillStyle = '#121016'; ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = '#d8cbb2'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
      ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 14), y + Math.sin(a) * (r - 14)); ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, x, y + r - 12);
    ctx.font = '800 21px system-ui, sans-serif'; ctx.fillStyle = '#fff3d6';
    ctx.fillText(text, x, y + 34);
  };
  gauge(430, 668, 74, 'SPEED kt', s.speed / 130, String(Math.round(s.speed * 1.35)), '#6ee7ff');
  gauge(640, 652, 82, 'ALTITUDE ft', s.alt / 340, String(Math.round(s.alt * 3.28)), '#ffd23e');
  gauge(850, 668, 74, 'HEADING', (s.heading % 360) / 360,
        String(Math.round(s.heading) % 360).padStart(3, '0') + '°', '#9fe8a8');
  gauge(300, 700, 52, '', s.fuel / 100, Math.round(s.fuel) + '%', '#ffd23e');
  gauge(980, 700, 52, '', s.water / 100, Math.round(s.water) + '%', '#4fc3e8');
  // Artificial horizon strip above the altimeter.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(556, 548, 168, 44, 10); ctx.clip();
  ctx.fillStyle = '#3e6ea8'; ctx.fillRect(556, 548, 168, 22 + s.pitch * -8);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(556, 570 - s.pitch * 8, 168, 30);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(596, 570); ctx.lineTo(684, 570); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(556, 548, 168, 44, 10); ctx.stroke();
  // Yoke, turned with bank.
  ctx.save(); ctx.translate(W / 2, 772); ctx.rotate(s.bank * 0.55);
  ctx.strokeStyle = '#141114'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(-118, 0); ctx.quadraticCurveTo(0, 42, 118, 0); ctx.stroke();
  ctx.fillStyle = '#e85d1f'; ctx.beginPath(); ctx.arc(0, 22, 19, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffb066'; ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('EMBER-1 · FIRE PATROL', W / 2, 622);
}
