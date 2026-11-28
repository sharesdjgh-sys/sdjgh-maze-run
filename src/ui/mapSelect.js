import garden from '../assets/map-select/garden.webp';
import harbor from '../assets/map-select/harbor.webp';
import ruins from '../assets/map-select/ruins.webp';
import observatory from '../assets/map-select/observatory.webp';
import { MAP_NAMES } from '../render/mapThemes.js';
import { characterImg } from '../render/characters.js';

const artwork = [garden, harbor, ruins, observatory];

export function departureLabel(selected) {
  return selected === -1 ? '자동 순환으로 출발' : MAP_NAMES[selected] + '에서 출발';
}

export function mapScreen(selected, characters) {
  const cards = MAP_NAMES.map((name, id) => `
    <button class="map-card" data-action="mapTheme:${id}" aria-pressed="${selected === id}">
      <img class="map-art" src="${artwork[id]}" alt="" draggable="false">
      <span class="map-caption">${name}</span>
      <kbd aria-hidden="true">${id + 1}</kbd>
      <span class="map-check" aria-hidden="true">✓ 선택</span>
    </button>`).join('');
  return `<main class="map-screen" aria-labelledby="map-title"><div class="map-sheet">
    <header class="map-header">
      <button class="map-back" data-action="setup">‹ 캐릭터 선택</button>
      <h1 id="map-title">어디로 떠날까요?</h1>
      <div class="map-party" aria-label="선택한 캐릭터">${characters.map(id => characterImg(id, 'map-avatar')).join('')}</div>
    </header>
    <div class="map-grid" role="group" aria-label="맵 선택">${cards}</div>
    <footer class="map-footer">
      <button class="map-rotate" data-action="mapTheme:-1" aria-pressed="${selected === -1}"><span aria-hidden="true">⟳</span> 매 판 자동 순환 <kbd>5</kbd></button>
      <button class="map-depart" data-action="start"><span data-depart-label>${departureLabel(selected)}</span> <span aria-hidden="true">➜</span></button>
    </footer>
  </div></main>`;
}
