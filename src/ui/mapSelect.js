import { PAD_RECOVERY } from '../game/ponds.js';
import { drawLeaf } from '../render/ponds.js';
import { drawScorpions } from '../render/scorpions.js';
import { drawComet, drawHazards } from '../render/hazards.js';
import { drawShoal } from '../render/shoals.js';
import sand from '../assets/terrain/desert-path.webp';
import stars from '../assets/terrain/stars-path.webp';
import garden from '../assets/map-select/garden.webp';
import harbor from '../assets/map-select/harbor.webp';
import ruins from '../assets/map-select/ruins.webp';
import observatory from '../assets/map-select/observatory.webp';
import { MAP_NAMES } from '../render/mapThemes.js';
import { characterImg } from '../render/characters.js';

const artwork = [garden, harbor, ruins, observatory];

const landmarks = ['연잎과 벌집', '모래톱과 밀물', '전갈과 금 간 모래', '운석과 추적 유성'];

const objects = [
  [
    ['leaf', '연잎', `개울을 건너다 빠질 수 있어요. 쓴 잎이 다시 뜨려면 ${PAD_RECOVERY}초가 걸려요.`],
    ['hive', '벌집', '학교 앞 꽃길에서 벌이 맴돌면 돌아가세요. 쫓길 땐 물가로 피하세요.'],
  ],
  [
    ['shoal', '모래톱', '모래가 드러나면 건너편 사다리 쪽으로 걸어요. 부두를 돌아가는 길보다 짧아요.'],
    ['tide', '밀물', '흰 거품이 밀려오면 서두르세요. 휩쓸리면 출발한 사다리에서 2초를 잃어요.'],
  ],
  [
    ['scorpion', '전갈', '쏘이면 3초간 속도가 절반이 돼요. 찌른 직후에 지나가세요.'],
    ['sand', '금 간 모래', '밟으면 무너지기 시작해요. 멈추지 말고 건너세요.'],
  ],
  [
    ['stars', '별길', '빛날 때 밟으면 3초 동안 추적 유성이나 상대 아이템을 한 번 막아요.'],
    ['meteor', '운석', '주황 표식에 운석이 떨어지면 잠시 길이 막혀요.'],
    ['comet', '추적 유성', '세 칸 앞서면 보라색 원을 피하세요. 표적이 맞으면 1.8초 기절해요.'],
  ],
];
const terrainImages = {sand, stars};

export function updateMapPreview(selected, nextTheme) {
  const guide = document.querySelector('[data-map-guide]');
  const id = selected === -1 ? nextTheme : selected;
  document.querySelectorAll('.map-backdrop img').forEach((image, index) => {
    image.classList.toggle('is-current', index === id);
  });
  guide.innerHTML = `<h2>${selected === -1 ? '이번 판 · ' : ''}${MAP_NAMES[id]}</h2>
    <ul>${objects[id].map(([kind, name, tip]) => `<li>
      <span class="object-image object-${kind}" aria-hidden="true">${terrainImages[kind]
        ? `<img src="${terrainImages[kind]}" alt="">${kind === 'stars' ? '<i>✦</i>' : ''}`
        : `<canvas data-object="${kind}" width="96" height="96"></canvas>`}</span>
      <span><strong>${name}</strong><span class="object-tip">${tip}</span></span>
    </li>`).join('')}</ul>`;
  for (const canvas of guide.querySelectorAll('canvas')) {
    const ctx = canvas.getContext('2d');
    const kind = canvas.dataset.object;
    if (kind === 'comet') {
      drawComet(ctx,{x:0,y:0,landsAt:1,landed:false},0.75,68,() => ({x:45,y:56}));
    } else if (kind === 'shoal' || kind === 'tide') {
      ctx.translate(48,48);
      ctx.rotate(-0.25);
      ctx.scale(55,75);
      drawShoal(ctx,kind === 'shoal' ? 0 : 4.2);
    } else if (kind === 'leaf') {
      ctx.translate(48,48);
      ctx.scale(172,172);
      drawLeaf(ctx,0);
    } else if (kind === 'scorpion') {
      drawScorpions(ctx,[{a:{x:0,y:0},b:{x:1,y:0}}],0,96,() => ({x:48,y:48}));
    } else {
      const h = {kind, x:0, y:0, phase:kind === 'hive' ? 'ready' : 'active', since:0, until:1,
        branch:{dx:-1,dy:0}, flights:[]};
      drawHazards(ctx,[h],0.3,92,() => ({x:48,y:48}));
    }
  }
}

export function departureLabel(selected) {
  return selected === -1 ? '자동 순환으로 출발' : MAP_NAMES[selected] + '에서 출발';
}

export function mapScreen(selected, characters) {
  const cards = MAP_NAMES.map((name, id) => `
    <button class="map-card" data-action="mapTheme:${id}" aria-pressed="${selected === id}" aria-keyshortcuts="${id + 1}">
      <span class="map-scene"><img class="map-art" src="${artwork[id]}" alt="" draggable="false"></span>
      <span class="map-check" aria-hidden="true">✓ 선택</span>
      <span class="map-caption"><kbd aria-hidden="true">${id + 1}</kbd><strong>${name}</strong><small>${landmarks[id]}</small></span>
    </button>`).join('');
  return `<main class="map-screen" aria-labelledby="map-title">
    <div class="map-backdrop" aria-hidden="true">${artwork.map(src => `<img src="${src}" alt="" draggable="false">`).join('')}</div>
    <div class="map-sheet">
    <header class="map-header recruit-header">
      <button class="garden-back" data-action="setup">캐릭터 선택 <kbd>Esc</kbd></button>
      <h1 id="map-title">어디로 떠날까요?</h1>
      <div class="map-party" aria-label="선택한 캐릭터">${characters.map((id, i) =>
        `<span class="map-friend p${i + 1}"><b>${i + 1}P</b>${characterImg(id, 'map-avatar')}</span>`).join('')}</div>
    </header>
    <div class="map-grid" role="group" aria-label="맵 선택">${cards}</div>
    <footer class="map-footer">
      <div class="map-briefing">
        <button class="map-rotate" data-action="mapTheme:-1" aria-pressed="${selected === -1}"><span aria-hidden="true">⟳</span> 매 판 자동 순환 <kbd>5</kbd></button>
        <section class="map-guide" data-map-guide aria-label="선택한 맵의 오브젝트" aria-live="polite" aria-atomic="true"></section>
      </div>
      <button class="garden-primary map-depart" data-action="start"><span data-depart-label>${departureLabel(selected)}</span> <kbd>Enter</kbd></button>
    </footer>
  </div></main>`;
}
