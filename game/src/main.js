// EMBERLINE — threading a fire-spotter plane through smoke columns
// over a burning pine valley. One sortie: mark three spot rings, knock
// down three fire fronts with scooped lake water, then land on the
// lantern-lit valley strip before fuel or heat ends the flight.
// Keyboard + mouse, offline, no assets: every pixel is drawn in code.

import { newSortie, stepFlight, tryDrop } from './flight.js';
import { drawScene, drawPlane, W, H } from './render.js';
import { drawHud, drawCockpit } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();
let s = newSortie();
let cameraMode = 'chase';
let paused = false;
let lastScore = 0;

// Deterministic screenshot states (?shot=cover|cockpit|drop|landing):
// real gameplay states of this same code, posed mid-sortie.
const shot = new URLSearchParams(location.search).get('shot');
function poseShot(name) {
  s.phase = 'fly'; s.time = 74;
  if (name === 'cover') {
    Object.assign(s, { px: -14, pz: 2700, alt: 128, speed: 79, bank: -0.38, pitch: 0.1, heading: 346,
                       throttle: 0.72, fuel: 71, water: 100, heat: 24, score: 750 });
    s.spotDone = [true, true, true];
  } else if (name === 'cockpit') {
    cameraMode = 'cockpit';
    Object.assign(s, { px: 10, pz: 1970, alt: 150, speed: 82, bank: 0.3, pitch: 0.05, heading: 11,
                       throttle: 0.78, fuel: 74, water: 66, heat: 26, score: 500 });
    s.spotDone[0] = true;
  } else if (name === 'drop') {
    Object.assign(s, { px: -20, pz: 3030, alt: 104, speed: 74, bank: 0.16, pitch: -0.08, heading: 6,
                       throttle: 0.66, fuel: 63, water: 66, heat: 44, score: 750, dropFx: 0.72 });
    s.spotDone = [true, true, true];
  } else if (name === 'landing') {
    Object.assign(s, { px: 2, pz: 4880, alt: 62, speed: 54, bank: -0.06, pitch: -0.12, heading: 358,
                       throttle: 0.34, fuel: 38, water: 8, heat: 12, score: 1950 });
    s.spotDone = [true, true, true]; s.frontDown = [true, true, true];
  }
}
if (shot) poseShot(shot);

function startSortie() {
  if (s.phase === 'fly') return;
  s = newSortie(); s.phase = 'fly'; paused = false;
  s.message = 'MARK THE SPOT RINGS — MIND THE SMOKE'; s.messageT = 3.4;
  audio.start(); audio.blip(660, 0.15);
  status.textContent = 'Sortie started. Fly through the spot rings.';
}
const readInput = makeInput(canvas, {
  drop() { if (s.phase === 'fly' && !paused) { tryDrop(s); audio.blip(320, 0.2); } },
  camera() { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; },
  pause() { if (s.phase === 'fly') paused = !paused; },
  start: startSortie,
  gesture() { audio.start(); if (s.phase !== 'fly') startSortie(); },
});

function titleScreen() {
  drawScene(ctx, { ...s, phase: 'fly', pz: 1380, px: -6, alt: 140, bank: -0.3, pitch: 0.1, time: 40 }, 'chase');
  ctx.fillStyle = 'rgba(18,10,14,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e'; ctx.font = '900 118px system-ui, sans-serif';
  ctx.fillText('EMBERLINE', W / 2, 210);
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 31px system-ui, sans-serif';
  ctx.fillText('Thread a fire-spotter plane through smoke columns', W / 2, 266);
  ctx.fillText('over a burning pine valley', W / 2, 306);
  ctx.font = '600 24px system-ui, sans-serif'; ctx.fillStyle = '#f0dcc0';
  const lines = [
    '◎  Mark 3 spot rings for the ground crews',
    '🔥  Drop scooped lake water on 3 fire fronts (SPACE)',
    '🛬  Land on Ember Strip before fuel or heat runs out',
    '',
    '← → bank · ↑ ↓ climb/dive · R/F throttle · C cockpit · drag mouse to steer',
    'Scoop low over Mirror Lake to refill · smoke columns cook the airframe',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 386 + i * 40));
  ctx.fillStyle = '#e85d1f';
  ctx.beginPath(); ctx.roundRect(W / 2 - 190, 648, 380, 70, 16); ctx.fill();
  ctx.fillStyle = '#fff8ec'; ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText('▶  FLY THE SORTIE', W / 2, 694);
  ctx.font = '600 19px system-ui, sans-serif'; ctx.fillStyle = '#d8cbb2';
  ctx.fillText('Press ENTER or click · best score ' + lastScore, W / 2, 752);
}

function debrief() {
  drawScene(ctx, s, 'chase');
  ctx.fillStyle = 'rgba(18,10,14,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = s.phase === 'landed';
  ctx.fillStyle = won ? '#9fe8a8' : '#ff9a7a';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(won ? '🛬 DOWN SAFE' : '💥 SORTIE LOST', W / 2, 220);
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 32px system-ui, sans-serif';
  ctx.fillText(s.endReason, W / 2, 282);
  ctx.font = '600 27px system-ui, sans-serif'; ctx.fillStyle = '#f0dcc0';
  const rows = [
    'Spot rings marked      ' + s.spotDone.filter(Boolean).length + ' / 3',
    'Fire fronts down       ' + s.frontDown.filter(Boolean).length + ' / 3',
    'Drops ' + s.drops + ' · scoops ' + s.scoops + ' · hull ' + Math.max(0, Math.round(s.hull)) + '%',
    'Flight time            ' + Math.floor(s.time / 60) + ':' + String(Math.floor(s.time % 60)).padStart(2, '0'),
  ];
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 368 + i * 46));
  ctx.fillStyle = '#ffd23e'; ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('SCORE  ' + s.score, W / 2, 612);
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', W / 2, 682);
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  if (s.phase === 'title') {
    titleScreen();
  } else {
    if (s.phase === 'fly' && !paused && !shot) {
      const before = s.score;
      stepFlight(s, readInput(), dt);
      if (s.score > before) audio.blip(990, 0.14);
      if (s.phase !== 'fly') {
        lastScore = Math.max(lastScore, s.score);
        status.textContent = s.endReason + '. Score ' + s.score;
        audio.blip(s.phase === 'landed' ? 780 : 180, 0.35);
      }
    }
    if (shot) s.time += dt * 0.35; // gentle flame/smoke motion in stills
    drawScene(ctx, s, cameraMode);
    if (cameraMode === 'cockpit') drawCockpit(ctx, s);
    drawHud(ctx, s, cameraMode);
    if (paused) {
      ctx.fillStyle = 'rgba(18,10,14,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff3d6'; ctx.font = '900 72px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⏸ PAUSED', W / 2, 420);
    }
    if (s.phase === 'landed' || s.phase === 'crashed') debrief();
  }
  audio.engine(s.throttle, s.phase === 'fly' && !paused);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
