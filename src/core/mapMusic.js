import title from '../assets/music/title.mp3';
import garden from '../assets/music/garden.mp3';
import harbor from '../assets/music/harbor.mp3';
import ruins from '../assets/music/ruins.mp3';
import observatory from '../assets/music/observatory.mp3';

const tracks = { title, 0: garden, 1: harbor, 2: ruins, 3: observatory };

export function createMapMusic(ctx, master) {
  const duckGain = ctx.createGain();
  duckGain.connect(master);
  let cached = null;
  let selected = null;
  let current = null;
  let revision = 0;
  let retryAfter = 0;

  // Keep only the selected compressed file's decoded audio in memory.
  function prepare(id) {
    if (cached?.id === id) return cached.buffer;
    cached?.controller.abort();
    const controller = new AbortController();
    const buffer = fetch(tracks[id], { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.arrayBuffer();
      })
      .then(bytes => ctx.decodeAudioData(bytes))
      .catch(error => {
        if (cached?.controller === controller) cached = null;
        if (error.name !== 'AbortError') console.warn('배경음악을 불러오지 못했습니다.', error);
        return null;
      });
    cached = { id, controller, buffer };
    return buffer;
  }

  function stop() {
    revision++;
    selected = null;
    retryAfter = 0;
    if (!current) return;
    const now = ctx.currentTime;
    current.gain.gain.cancelScheduledValues(now);
    current.gain.gain.setTargetAtTime(0, now, 0.035);
    current.source.stop(now + 0.18);
    current = null;
  }

  async function play(id, offset) {
    if (id === null || selected === id || performance.now() < retryAfter) return;
    stop();
    selected = id;
    const ticket = revision;
    const buffer = await prepare(id);
    if (ticket !== revision) return;
    if (!buffer) {
      selected = null;
      retryAfter = performance.now() + 5000;
      return;
    }
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(id === 'title' ? 0.82 : 0.52, now, 0.09);
    source.connect(gain).connect(duckGain);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(now, offset % buffer.duration);
    current = { source, gain };
  }

  function duck() {
    if (!current) return;
    const now = ctx.currentTime;
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setTargetAtTime(0.32, now, 0.025);
    duckGain.gain.setTargetAtTime(1, now + 1.15, 0.18);
  }

  return { prepare, play, stop, duck };
}
