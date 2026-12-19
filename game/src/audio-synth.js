// Synthesised sound for DAWNPOST — no audio files, everything is WebAudio
// oscillators and filtered noise, started on the first user gesture (the
// browser insists). The engine hum tracks the throttle, a chime marks each
// letter delivered, the stall warning beeps the way real ones do, and the
// touchdown thump is graded by how hard you arrived.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineFilter = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let muted = false;
  let lastStallBeep = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();

    // Engine: a low sawtooth through a muffling low-pass, pitch = throttle.
    // The filter opens with the throttle too, so firewalling sounds angry.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Wind: looped noise through a band-pass, loudness = airspeed.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    /** Call from a click/keypress; safe to call repeatedly. */
    unlock() {
      return ensure();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Per-frame: engine and wind follow the plane. */
    update(plane, flying) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      const engineLevel = flying ? 0.028 + plane.throttle * 0.05 : 0;
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 74, now, 0.08);
      engineFilter.frequency.setTargetAtTime(340 + plane.throttle * 780, now, 0.1);
      engineGain.gain.setTargetAtTime(engineLevel, now, 0.1);
      const windLevel = flying ? Math.min(0.05, plane.speed * 0.00065) : 0;
      windGain.gain.setTargetAtTime(windLevel, now, 0.15);
      if (flying && plane.stalled && now - lastStallBeep > 0.42) {
        lastStallBeep = now;
        tone(880, 0.16, 'square', 0.045);
      }
    },
    /** A letter delivered: two bright notes, higher when centred. */
    ring(centred) {
      tone(centred ? 1046 : 880, 0.22, 'sine', 0.11);
      setTimeout(() => tone(centred ? 1568 : 1174, 0.34, 'sine', 0.1), 90);
    },
    gear() {
      tone(180, 0.14, 'triangle', 0.09, 90);
      setTimeout(() => tone(120, 0.18, 'triangle', 0.1, 70), 130);
    },
    touchdown(hardness) {
      // hardness 0 (greased) .. 1 (arrived like a dropped piano)
      tone(74, 0.32, 'sine', 0.1 + hardness * 0.22, 38);
      if (hardness > 0.55) tone(220, 0.2, 'sawtooth', 0.06, 60);
    },
    crash() {
      tone(160, 0.7, 'sawtooth', 0.16, 34);
      tone(90, 0.9, 'square', 0.1, 28);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.42, 'triangle', 0.11), i * 135);
      });
    },
  };
}
