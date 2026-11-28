import { loadImages } from './garden.js';

export const MAP_NAMES = ['생울타리 정원', '노을빛 부두', '사막 유적', '별빛 관측소'];
const surfaces = ['garden', 'harbor', 'desert', 'stars'];
const landscapes = ['garden', 'harbor', 'ruins', 'observatory'];
const sides = ['#38532c', '#473c32', '#975b2e', '#39394c'];
const urls = import.meta.glob(['../assets/terrain/*.webp', '../assets/map-select/*.webp'], {
  eager: true, query: '?url', import: 'default',
});

export function loadMapAssets(id, onReady) {
  const url = part => urls[`../assets/terrain/${surfaces[id]}-${part}.webp`];
  const files = {
    backdrop: urls[`../assets/map-select/${landscapes[id]}.webp`],
    floor: url('floor'), hedge: url('wall'), path: url('path'),
  };
  if (id === 2) files.oasis = url('oasis');
  return Object.assign(loadImages(files, onReady), { side: sides[id] });
}
