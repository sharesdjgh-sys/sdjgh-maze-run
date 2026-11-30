// Eight-bar arrangements. Each column is an eighth note; 0 leaves space.
// Chords run from the bass up. The accompaniment pattern indexes those notes.
const themes = [
  { // 생울타리 정원 · bouncing mallets with an offbeat pizzicato answer
    step: 60 / 112 / 2, voice: 'marimba',
    melody: [
      [72, 0, 76, 79, 0, 76, 74, 0], [72, 0, 0, 67, 69, 0, 72, 0],
      [74, 0, 77, 81, 0, 77, 76, 0], [74, 0, 71, 0, 67, 0, 0, 0],
      [72, 0, 76, 79, 84, 0, 79, 0], [81, 0, 77, 0, 76, 74, 72, 0],
      [74, 0, 77, 0, 71, 0, 74, 0], [76, 74, 72, 0, 0, 0, 67, 0],
    ],
    chords: [[48,64,67], [45,60,64], [50,65,69], [43,59,62],
             [48,64,67], [41,60,65], [43,62,65], [48,64,67]],
    backing: [0,-1,-1,1,0,-1,-1,2],
  },
  { // 노을빛 부두 · a lilting 6/8 guitar picking pattern
    step: 60 / 76 / 3, voice: 'guitar',
    melody: [
      [67,0,71,74,0,71], [69,0,0,67,0,0], [64,0,67,71,0,69], [67,0,0,62,0,0],
      [67,0,71,74,0,78], [76,0,74,71,0,0], [69,0,66,62,0,69], [71,69,67,0,0,0],
    ],
    chords: [[43,59,62], [40,55,59], [48,55,64], [38,57,62],
             [43,59,62], [48,55,64], [38,54,60], [43,59,62]],
    backing: [0,1,2,-1,2,1],
  },
  { // 사막 유적 · a plucked minor theme over a low frame drum
    step: 60 / 102 / 2, voice: 'lute',
    melody: [
      [62,0,65,69,0,65,0,0], [63,0,62,0,0,57,0,0],
      [67,0,70,0,69,67,0,0], [65,0,64,0,61,0,0,0],
      [62,0,65,69,74,0,0,0], [70,0,69,0,67,0,63,0],
      [64,0,0,65,64,0,61,0], [62,0,0,0,0,0,57,61],
    ],
    chords: [[38,57,65], [39,55,63], [43,58,62], [45,57,61],
             [38,57,65], [39,55,63], [45,55,61], [38,57,62]],
    backing: [0,-1,-1,2,-1,0,1,-1],
  },
  { // 별빛 관측소 · sparse glass bells above a pulsing synth
    step: 60 / 96 / 2, voice: 'bell',
    melody: [
      [69,0,0,73,76,0,73,0], [71,0,0,0,68,0,0,0],
      [66,0,0,69,73,0,76,0], [74,0,0,0,71,0,0,0],
      [69,0,0,73,76,0,80,0], [78,0,0,0,73,0,0,0],
      [71,0,0,74,68,0,71,0], [73,0,71,0,69,0,0,0],
    ],
    chords: [[45,61,68], [44,59,64], [42,57,64], [38,57,66],
             [45,61,68], [42,57,64], [40,59,66], [45,61,68]],
    backing: [0,-1,1,-1,0,-1,2,-1],
  },
];

function tone(ctx, bus, at, hz, duration, wave, volume, attack = 0.008, endHz = hz) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, at);
  if (endHz !== hz) osc.frequency.exponentialRampToValueAtTime(endHz, at + duration);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(volume, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(env).connect(bus);
  osc.start(at);
  osc.stop(at + duration);
}

const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

function playStep(ctx, bus, theme, step, at) {
  const beats = theme.backing.length;
  const bar = Math.floor(step / beats) % theme.melody.length;
  const beat = step % beats;
  const note = theme.melody[bar][beat];
  if (note) {
    const hz = frequency(note);
    switch (theme.voice) {
      case 'marimba':
        tone(ctx, bus, at, hz, 0.32, 'sine', 0.42);
        tone(ctx, bus, at, hz * 4, 0.065, 'sine', 0.12);
        break;
      case 'guitar':
        tone(ctx, bus, at, hz, 0.69, 'triangle', 0.36);
        tone(ctx, bus, at, hz * 2, 0.14, 'sine', 0.1);
        break;
      case 'lute':
        tone(ctx, bus, at, hz, 0.46, 'triangle', 0.38);
        tone(ctx, bus, at, hz * 2.006, 0.22, 'triangle', 0.13);
        break;
      case 'bell':
        tone(ctx, bus, at, hz, 1.25, 'sine', 0.35, 0.025);
        tone(ctx, bus, at, hz * 2.75, 0.38, 'sine', 0.09);
        break;
    }
  }
  const index = theme.backing[beat];
  if (index >= 0) {
    const hz = frequency(theme.chords[bar][index]);
    const soft = theme.voice === 'bell';
    tone(ctx, bus, at, hz, soft ? 0.82 : theme.step * 1.8,
      soft || index === 0 ? 'sine' : 'triangle', index === 0 ? 0.34 : 0.18, soft ? 0.08 : 0.012);
  }
  if (theme.voice === 'lute' && (beat === 0 || beat === 5)) {
    tone(ctx, bus, at, 125, 0.18, 'sine', beat === 0 ? 0.4 : 0.23, 0.006, 54);
  }
}

const MUSIC_GAIN = 0.19;

export function createMapMusic(ctx, master) {
  let bus = null;
  let nextStep = 0;
  let nextAt = 0;
  let activeTheme = null;

  function stop() {
    if (!bus) return;
    // Notes already on the audio clock (including bell tails) fade together.
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    bus = null;
    activeTheme = null;
  }

  function update(themeId, elapsed) {
    const theme = themes[themeId];
    if (!theme || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (activeTheme !== theme) {
      stop();
      bus = ctx.createGain();
      bus.gain.value = MUSIC_GAIN;
      bus.connect(master);
      activeTheme = theme;
      nextStep = Math.ceil(elapsed / theme.step);
      nextAt = now + nextStep * theme.step - elapsed;
    }
    // Skip missed notes after a slow frame instead of playing them in a burst.
    if (nextAt < now) {
      const missed = Math.ceil((now - nextAt) / theme.step);
      nextStep += missed;
      nextAt += missed * theme.step;
    }
    while (nextAt <= now + 0.12) {
      playStep(ctx, bus, theme, nextStep++, nextAt);
      nextAt += theme.step;
    }
  }

  function duck() {
    if (!bus) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(MUSIC_GAIN * 0.25, now, 0.025);
    bus.gain.setTargetAtTime(MUSIC_GAIN, now + 0.8, 0.14);
  }

  return { update, stop, duck };
}
