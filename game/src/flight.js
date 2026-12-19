// Emberline flight model + sortie logic. Arcade-honest: throttle sets
// target speed, pitch trades speed for climb, bank turns the nose and
// slides the plane across the valley, slow flight stalls and sinks.
// Fuel, water and heat are the three decisions: burn fuel to hurry,
// scoop water low over the lake, and mind the heat near smoke and fire.

import { VALLEY, FIRE_FRONTS, SPOT_RINGS, SMOKE_COLUMNS, RUNWAY,
         terrainHeight, overLake, overRunway } from './world.js';

export function newSortie() {
  return {
    phase: 'title',            // title | fly | landed | crashed | debrief
    px: 0, pz: 0, alt: 96,     // lateral, along-valley, altitude (m)
    speed: 72,                 // m/s-ish; HUD shows knots
    throttle: 0.62,
    bank: 0, pitch: 0,         // -1..1 visual + control state
    climb: 0,                  // m/s vertical
    heading: 360,
    fuel: 100, water: 100, heat: 0, hull: 100,
    score: 0, time: 0, drops: 0, scoops: 0,
    spotDone: SPOT_RINGS.map(() => false),
    frontDown: FIRE_FRONTS.map(() => false),
    message: '', messageT: 0,
    dropFx: 0,                 // seconds of falling-water effect left
    shake: 0,
    endReason: '',
  };
}

export function objectives(s) {
  const list = [];
  SPOT_RINGS.forEach((r, i) => { if (!s.spotDone[i]) list.push({ kind: 'spot', i, ...r }); });
  FIRE_FRONTS.forEach((f, i) => { if (!s.frontDown[i]) list.push({ kind: 'drop', i, alt: 110, ...f }); });
  list.push({ kind: 'land', x: 0, z: (RUNWAY.z0 + RUNWAY.z1) / 2, alt: 30, r: 60, label: RUNWAY.name });
  return list;
}
export function nextObjective(s) { return objectives(s)[0]; }

function say(s, text) { s.message = text; s.messageT = 3.2; }

export function tryDrop(s) {
  if (s.phase !== 'fly') return;
  if (s.water < 34) { say(s, 'TANK LOW — SCOOP MIRROR LAKE'); return; }
  s.water -= 34; s.drops++; s.dropFx = 1.1;
  let hit = -1;
  FIRE_FRONTS.forEach((f, i) => {
    if (s.frontDown[i]) return;
    const dz = f.z - s.pz, dx = f.x - s.px;
    if (Math.abs(dz) < f.r + 26 && Math.abs(dx) < f.r && s.alt < 185) hit = i;
  });
  if (hit >= 0) {
    s.frontDown[hit] = true; s.score += 400;
    say(s, FIRE_FRONTS[hit].label + ' KNOCKED DOWN  +400');
  } else {
    say(s, s.alt >= 185 ? 'DROP TOO HIGH — GET UNDER 185 m' : 'WATER AWAY — OFF THE FRONT');
  }
}

// input: {bank, pitch, throttleDelta} each -1..1 / per-second.
export function stepFlight(s, input, dt) {
  if (s.phase !== 'fly') return;
  s.time += dt;
  if (s.messageT > 0) s.messageT -= dt;
  if (s.dropFx > 0) s.dropFx -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.2);

  // Controls ease toward the pilot's demand; the plane has weight.
  s.bank += (input.bank - s.bank) * Math.min(1, dt * 3.4);
  s.pitch += (input.pitch - s.pitch) * Math.min(1, dt * 3.0);
  s.throttle = Math.max(0, Math.min(1, s.throttle + input.throttleDelta * dt * 0.55));

  // Speed: throttle pulls toward its target, climbing bleeds speed,
  // diving buys it back. No fuel, no pull — you glide and sink.
  const target = s.fuel > 0 ? 34 + s.throttle * 84 : 30;
  s.speed += (target - s.speed) * Math.min(1, dt * 0.55);
  s.speed -= s.pitch * dt * 13;
  s.speed = Math.max(18, Math.min(132, s.speed));

  // Vertical: pitch climbs, but below stall speed the wing quits.
  const stalled = s.speed < 46;
  const lift = stalled ? -16 - (46 - s.speed) * 0.7 : s.pitch * 21 - 1.2;
  s.climb += (lift - s.climb) * Math.min(1, dt * 2.4);
  s.alt += s.climb * dt;
  if (s.alt > VALLEY.ceiling) { s.alt = VALLEY.ceiling; s.climb = Math.min(s.climb, 0); }

  // Lateral: bank turns you across the valley; heading follows bank.
  s.px += s.bank * (16 + s.speed * 0.34) * dt;
  s.px = Math.max(-215, Math.min(215, s.px));
  s.heading = ((360 + s.bank * 38) % 360 + 360) % 360;
  s.pz += s.speed * dt * 1.18;

  // Fuel burns with throttle; heat builds in smoke / low over fire and
  // cools in clean air. Heat at 100 starts eating the hull.
  s.fuel = Math.max(0, s.fuel - dt * (0.55 + s.throttle * 1.15));
  let inHeat = false;
  for (const c of SMOKE_COLUMNS) {
    const dz = c.z - s.pz, dx = c.x + c.lean * (s.alt / c.top) - s.px;
    if (Math.abs(dz) < 44 && Math.abs(dx) < 34 && s.alt < c.top) inHeat = true;
  }
  FIRE_FRONTS.forEach((f, i) => {
    if (!s.frontDown[i] && Math.abs(f.z - s.pz) < 70 && Math.abs(f.x - s.px) < 62 && s.alt < 95) inHeat = true;
  });
  s.heat = Math.max(0, Math.min(100, s.heat + (inHeat ? dt * 17 : -dt * 9)));
  if (inHeat) s.shake = Math.max(s.shake, 0.45);
  if (s.heat >= 100) { s.hull -= dt * 7; s.shake = Math.max(s.shake, 0.8); }
  if (s.hull <= 0) return endSortie(s, 'crashed', 'HEAT TOOK THE AIRFRAME');

  // Spot rings: cross the ring plane inside its radius to mark the head.
  SPOT_RINGS.forEach((r, i) => {
    if (s.spotDone[i]) return;
    if (Math.abs(r.z - s.pz) < 26 && Math.abs(r.x - s.px) < r.r && Math.abs(r.alt - s.alt) < 44) {
      s.spotDone[i] = true; s.score += 250;
      say(s, r.label + ' MARKED FOR GROUND CREWS  +250');
    }
  });

  // Scooping: low and slow-ish over the lake refills the tank.
  if (overLake(s.px, s.pz) && s.alt < 42 && s.water < 100) {
    const before = s.water;
    s.water = Math.min(100, s.water + dt * 46);
    s.speed = Math.max(40, s.speed - dt * 6);
    if (before < 34 && s.water >= 34) { s.scoops++; say(s, 'TANK SCOOPED — ONE DROP READY'); }
  }

  // Ground contact: a gentle arrival on the strip is a landing;
  // anything else is the valley winning.
  const ground = terrainHeight(s.px, s.pz);
  if (s.alt <= ground + 5) {
    const gentle = s.climb > -9 && Math.abs(s.bank) < 0.45;
    if (overRunway(s.px, s.pz) && gentle && s.speed < 86) {
      const done = s.spotDone.every(Boolean) && s.frontDown.every(Boolean);
      s.score += done ? 600 : 200;
      return endSortie(s, 'landed', done ? 'FULL SORTIE — VALLEY HELD' : 'DOWN SAFE — FIRE STILL BURNING');
    }
    if (overLake(s.px, s.pz) && gentle && s.speed < 70) {
      return endSortie(s, 'crashed', 'DITCHED IN MIRROR LAKE');
    }
    if (overRunway(s.px, s.pz)) return endSortie(s, 'crashed', 'HARD ARRIVAL ON THE STRIP');
    return endSortie(s, 'crashed', stalled ? 'STALLED INTO THE PINES' : 'FLEW INTO THE VALLEY');
  }
  if (s.pz >= VALLEY.length - 60) return endSortie(s, 'crashed', 'HEADWALL — NO WAY THROUGH');
  if (s.fuel <= 0 && s.alt < ground + 26) say(s, 'FUEL GONE — GLIDE FOR THE STRIP');
}

function endSortie(s, phase, reason) {
  s.phase = phase; s.endReason = reason;
  s.score += Math.round(s.fuel) + Math.round(s.hull);
}
