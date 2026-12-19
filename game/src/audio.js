// Emberline audio: a small WebAudio engine hum whose pitch follows the
// throttle, plus drop / mark / warning blips. Starts only on a user
// gesture (browser rule); silent in screenshot states.

export function makeAudio() {
  let ctx = null, osc = null, gain = null;
  return {
    start() {
      if (ctx) { ctx.resume(); return; }
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        osc = ctx.createOscillator(); osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 420;
        gain = ctx.createGain(); gain.gain.value = 0.0;
        osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
        osc.start();
      } catch { ctx = null; }
    },
    engine(throttle, flying) {
      if (!ctx || !osc) return;
      osc.frequency.value = 52 + throttle * 74;
      gain.gain.value = flying ? 0.028 + throttle * 0.03 : 0.0;
    },
    blip(freq = 880, dur = 0.12) {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur);
    },
  };
}
