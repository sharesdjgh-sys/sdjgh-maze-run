import foleyUrl from '../assets/sfx/game-foley.wav?url';
import cues from '../assets/sfx/cues.json';
import { createMapMusic } from './mapMusic.js';

const VOLUME = 0.5;
const variants = { click: 3, bump: 3 };
const retriggerDelay = { bump: 0.12, heartbeat: 0.45, respawn: 0.15 };

async function fetchBank() {
  const response = await fetch(foleyUrl);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.arrayBuffer();
}

export function createAudio({ muted = false } = {}) {
  let ctx = null;
  let master = null;
  let effects = null;
  let music = null;
  let soundtrack = null;
  let trackSince = 0;
  let bank = null;
  let loading = null;
  // 첫 버튼을 누르기 전에 다운로드하고, 첫 입력 때 오디오 컨텍스트에서 디코딩합니다.
  let preload = muted ? null : fetchBank().catch(() => null);
  let retryAfter = 0;
  let isMuted = muted;
  let muteVersion = 0;
  const lastPlayed = new Map();
  const nextVariant = new Map();

  function loadBank() {
    if (bank || loading || performance.now() < retryAfter) return;
    loading = Promise.resolve(preload)
      .then(bytes => bytes ?? fetchBank())
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(decoded => { bank = decoded; })
      .catch(error => {
        retryAfter = performance.now() + 5000;
        console.warn('효과음 파일을 불러오지 못했습니다.', error);
      })
      .finally(() => { loading = null; });
    preload = null;
  }

  function syncMusic() {
    if (isMuted || document.hidden || soundtrack === null) return;
    const offset = soundtrack === 'title' ? 0 : Math.max(0, (performance.now() - trackSince) / 1000);
    music?.play(soundtrack, offset);
  }

  function ensure() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : VOLUME;
      master.connect(ctx.destination);
      // 두 플레이어의 충돌과 아이템 소리가 동시에 나도 큰 피크만 부드럽게 누릅니다.
      effects = ctx.createDynamicsCompressor();
      effects.threshold.value = -8;
      effects.ratio.value = 4;
      effects.knee.value = 6;
      effects.attack.value = 0.004;
      effects.release.value = 0.12;
      effects.connect(master);
      music = createMapMusic(ctx, master);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!isMuted) loadBank();
    syncMusic();
  }
  window.addEventListener('keydown', ensure);
  window.addEventListener('pointerdown', ensure);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) music?.stop();
    else syncMusic();
  });

  function trigger(name) {
    const now = ctx.currentTime;
    if (now - (lastPlayed.get(name) ?? -Infinity) < (retriggerDelay[name] ?? 0)) return;
    const variant = nextVariant.get(name) ?? 0;
    const key = variants[name] ? name + variant : name;
    const cue = cues[key];
    if (!cue) return;
    if (variants[name]) nextVariant.set(name, (variant + 1) % variants[name]);
    lastPlayed.set(name, now);
    if (name === 'school') music.duck();
    const source = ctx.createBufferSource();
    source.buffer = bank;
    source.connect(effects);
    source.start(now, cue[0], cue[1]);
  }

  return {
    play(name) {
      if (isMuted) return;
      ensure();
      if (bank && ctx.state === 'running') {
        trigger(name);
      } else if (ctx && (loading || bank)) {
        // 느린 다운로드나 음소거 전의 효과음이 한꺼번에 뒤늦게 울리지 않도록 합니다.
        const requested = performance.now();
        const version = muteVersion;
        const maxDelay = name === 'click' ? 1000 : 250;
        Promise.all([loading, ctx.state === 'running' ? null : ctx.resume()]).then(() => {
          if (bank && ctx.state === 'running' && version === muteVersion && performance.now() - requested < maxDelay) trigger(name);
        }).catch(() => {});
      }
    },
    setMusic(id, elapsed = 0) {
      if (soundtrack === id) return;
      soundtrack = id;
      trackSince = performance.now() - elapsed * 1000;
      if (id === null) music?.stop();
      else if (id === 'title' && !ctx && !isMuted) ensure();
      else syncMusic();
    },
    prepareMusic(themeId) {
      if (!isMuted) music?.prepare(themeId);
    },
    get muted() {
      return isMuted;
    },
    toggleMute() {
      isMuted = !isMuted;
      muteVersion++;
      if (isMuted) music?.stop();
      else ensure();
      if (master) master.gain.value = isMuted ? 0 : VOLUME;
      return isMuted;
    },
  };
}
