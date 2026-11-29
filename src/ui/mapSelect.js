import { PAD_RECOVERY } from '../game/ponds.js';
import { mapObjectUrl } from '../render/mapObjects.js';
import garden from '../assets/map-select/garden.webp';
import harbor from '../assets/map-select/harbor.webp';
import ruins from '../assets/map-select/ruins.webp';
import observatory from '../assets/map-select/observatory.webp';
import { MAP_NAMES } from '../render/mapThemes.js';
import { characterImg } from '../render/characters.js';

const artwork = [garden, harbor, ruins, observatory];

const landmarks = ['연잎과 벌집', '모래톱과 밀물', '전갈과 금 간 모래', '운석과 유성우'];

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
    ['stars', '별길', '빛날 때 밟으면 3초 동안 유성이나 상대 아이템을 한 번 막아요.'],
    ['meteor', '운석', '주황 표식에 운석이 떨어지면 잠시 길이 막혀요.'],
    ['comet', '유성우', '유성우마다 두 발씩은 각자 주변 통로에 떨어져요. 보라색 원이 뜬 칸을 피하세요.'],
  ],
];

export function updateMapPreview(id) {
  const guide = document.querySelector('[data-map-guide]');
  document.querySelectorAll('.map-backdrop img').forEach((image, index) => {
    image.classList.toggle('is-current', index === id);
  });
  document.querySelectorAll('[data-depart-theme]').forEach(label => {
    label.setAttribute('aria-hidden', String(Number(label.dataset.departTheme) !== id));
  });
  guide.querySelector('h2').textContent = MAP_NAMES[id];
  for (const slot of guide.querySelectorAll('li')) {
    for (const entry of slot.children) {
      entry.setAttribute('aria-hidden', String(Number(entry.dataset.theme) !== id));
    }
    slot.setAttribute('aria-hidden', String(!slot.querySelector('[aria-hidden="false"]')));
  }
}

export function mapScreen(selected, characters) {
  // 같은 번호의 안내를 한 격자 칸에 겹쳐 두면 가장 긴 설명에 맞춰 줄 높이가 정해집니다.
  const slotCount = Math.max(...objects.map(entries => entries.length));
  const slots = Array.from({ length: slotCount }, (_, slot) => {
    const variants = objects.map((entries, theme) => {
      if (!entries[slot]) return '';
      const [kind, name, tip] = entries[slot];
      return `<div class="map-object" data-theme="${theme}" aria-hidden="${theme !== selected}">
        <span class="object-image object-${kind}" aria-hidden="true"><img src="${mapObjectUrl(kind)}" alt=""></span>
        <span><strong>${name}</strong><span class="object-tip">${tip}</span></span>
      </div>`;
    });
    return `<li aria-hidden="${!objects[selected][slot]}">${variants.join('')}</li>`;
  });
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
    </header>
    <div class="map-grid" role="group" aria-label="맵 선택">${cards}</div>
    <footer class="map-footer">
      <section class="map-guide" data-map-guide aria-label="선택한 맵의 오브젝트" aria-live="polite" aria-atomic="true">
        <h2>${MAP_NAMES[selected]}</h2><ul>${slots.join('')}</ul>
      </section>
      <div class="map-launch">
        <div class="map-party" aria-label="선택한 캐릭터">${characters.map((id, i) =>
          `<span class="map-friend p${i + 1}"><b>${i + 1}P</b>${characterImg(id, 'map-avatar')}</span>`).join('')}</div>
        <button class="garden-primary map-depart" data-action="start"><span class="map-depart-text">${MAP_NAMES.map((name, id) =>
          `<span data-depart-theme="${id}" aria-hidden="${selected !== id}">${name}에서 출발</span>`).join('')}</span> <kbd>Enter</kbd></button>
      </div>
    </footer>
  </div></main>`;
}
