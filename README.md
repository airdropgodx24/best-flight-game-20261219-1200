# EMBERLINE — threading a fire-spotter plane through smoke columns over a burning pine valley

A complete flight game in plain canvas code: no library, no assets, no
network. Open `game/index.html` in a desktop browser and fly.

One sortie, one valley at dusk. Mark three spot rings for the ground
crews, knock down three fire fronts with water scooped low over Mirror
Lake, then land on the lantern-lit Ember Strip before fuel or heat
ends the flight. Smoke columns cook the airframe, slow flight stalls,
and every drop is a decision: the tank holds three loads, the lake is
behind you.

## Controls

- **← → / A D** bank and turn · **↑ ↓ / W S** climb and dive
- **R / F** throttle · **SPACE** drop water · **C** chase/cockpit
- **P** pause · **ENTER** start/restart · drag the mouse to steer,
  double-click to drop

## How it is built

- `game/src/world.js` — the valley: terrain, lake, strip, smoke, fire
- `game/src/flight.js` — flight model, fuel/water/heat, sortie logic
- `game/src/render.js` — pseudo-3D valley renderer and the aircraft
- `game/src/hud.js` — ALT/SPD/HDG instruments, mission banner, cockpit
- `game/src/input.js` — keyboard + mouse · `game/src/audio.js` — engine hum
- `game/src/main.js` — title, sortie loop, debrief, screenshot states
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via the kit's `buildDossier`

Screenshots are real renders of this code (`?shot=cover|cockpit|drop|landing`).
MIT licensed.
