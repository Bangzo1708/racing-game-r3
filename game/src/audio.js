// Sound with no files: a small WebAudio synth for the engine, the skid,
// the countdown beeps and the finish fanfare. It only starts after the
// player presses a key or clicks, so a silent browser never complains.

export function newAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    enabled: false,
    started: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();
    const noise = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const skid = audio.ctx.createBufferSource();
    skid.buffer = noise;
    skid.loop = true;
    const skidFilter = audio.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    skid.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    skid.start();
    audio.enabled = true;
  } catch {
    audio.enabled = false;
  }
}

function beep(audio, freq, seconds, when = 0) {
  if (!audio.enabled || !audio.ctx) return;
  const osc = audio.ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  const start = audio.ctx.currentTime + when;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function countdownBeep(audio, step) {
  // step 3, 2, 1 are low beeps; step 0 is the higher GO beep.
  beep(audio, step === 0 ? 880 : 440, step === 0 ? 0.5 : 0.18);
}

export function finishFanfare(audio) {
  if (!audio.enabled) return;
  [523, 659, 784, 1047].forEach((freq, i) => beep(audio, freq, 0.35, i * 0.14));
}

// Called every frame: the engine hum follows speed, the skid follows drift.
export function updateAudio(audio, speedPercent, drifting, boosting, racing) {
  if (!audio.enabled || !audio.ctx) return;
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  const target = racing ? 0.045 + speedPercent * 0.075 + (boosting ? 0.03 : 0) : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  audio.engineOsc.frequency.setTargetAtTime(
    55 + speedPercent * 165 + (boosting ? 40 : 0),
    audio.ctx.currentTime,
    0.1,
  );
  audio.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, audio.ctx.currentTime, 0.06);
}
