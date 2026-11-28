// 정원은 기존 그림을 사용하고, 다른 풍경과 반복 무늬는 처음 사용할 때 한 번 그립니다.
export const MAP_NAMES = ['생울타리 정원', '노을빛 부두', '사막 유적', '별빛 관측소'];

const palettes = [
  null,
  { sky: '#ec9d86', horizon: '#ffdec0', land: '#548f99', front: '#346d7b', floor: '#e8c49c', seam: '#ba936f', wall: '#337378', trim: '#83b7ac', side: '#244c50' },
  { sky: '#e8a054', horizon: '#ffe4ae', land: '#d39a62', front: '#ac704d', floor: '#f3d69f', seam: '#cfad76', wall: '#a55636', trim: '#da9260', side: '#763d30' },
  { sky: '#181d46', horizon: '#776ea0', land: '#46446e', front: '#302f57', floor: '#c8c8de', seam: '#aaaaC4', wall: '#55537e', trim: '#aaa0cf', side: '#35324f' },
];

function surface(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  return canvas;
}

function disc(g, x, y, radius, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fill();
}

function scenery(g, id, p) {
  const sky = g.createLinearGradient(0, 0, 0, 500);
  sky.addColorStop(0, p.sky);
  sky.addColorStop(1, p.horizon);
  g.fillStyle = sky;
  g.fillRect(0, 0, 1000, 650);
  disc(g, 790, 112, id === 3 ? 28 : 54, '#fff0cd');
  if (id === 3) {
    disc(g, 802, 103, 26, '#323458');
    for (let i = 1; i < 95; i++) disc(g, (i * 379) % 1000, (i * i * 23) % 335, i % 4 === 0 ? 2 : 1, '#f7e9cb');
  }
  for (let layer = 0; layer < 2; layer++) {
    const base = 345 + layer * 95;
    const amplitude = id === 1 ? 6 : 53;
    g.fillStyle = layer ? p.front : p.land;
    g.beginPath();
    g.moveTo(0, 650);
    for (let x = 0; x <= 1000; x += 4) {
      g.lineTo(x, base + amplitude * Math.sin(x / 93 + layer * 3) + amplitude * 0.4 * Math.cos(x / 57));
    }
    g.lineTo(1000, 650);
    g.fill();
  }
  if (id === 1) {
    g.fillStyle = '#fff0ce';
    g.beginPath();
    g.moveTo(134, 328);
    g.lineTo(134, 255);
    g.lineTo(95, 328);
    g.fill();
    g.fillStyle = '#674b47';
    g.fillRect(90, 334, 65, 6);
    for (let i = 1; i < 125; i++) {
      g.fillStyle = 'rgba(225,249,235,.32)';
      g.fillRect((i * 347) % 1000, 368 + (i * i * 13) % 280, 8 + i % 29, 2);
    }
  } else if (id === 2) {
    for (const [x, y, size] of [[32, 370, 120], [790, 328, 84], [867, 347, 61]]) {
      for (const [offset, shade] of [[0, '#cf8953'], [size, '#a96a47']]) {
        g.fillStyle = shade;
        g.beginPath();
        g.moveTo(x + offset, y);
        g.lineTo(x + size, y - size);
        g.lineTo(x + offset + size, y);
        g.fill();
      }
    }
  } else {
    g.fillStyle = '#302f57';
    g.beginPath();
    g.arc(145, 338, 43, Math.PI, 2 * Math.PI);
    g.fill();
    g.fillRect(102, 337, 86, 63);
    g.fillRect(146, 289, 35, 8);
  }
}

const assets = new Map();
export function themeAssets(id, garden) {
  if (!id) return garden;
  if (assets.has(id)) return assets.get(id);
  const p = palettes[id];
  const result = {
    side: p.side,
    backdrop: surface(1000, 650, (g) => scenery(g, id, p)),
    floor: surface(128, 128, (g) => {
      g.fillStyle = p.floor;
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = p.seam;
      g.fillStyle = p.seam;
      for (let y = 0; y < 128; y += 32) {
        if (id === 1) {
          g.fillRect(0, y, 128, 2);
          const joint = y % 64 ? 24 : 90;
          g.fillRect(joint, y, 2, 32);
          disc(g, joint + 6, y + 8, 1.8, p.seam);
        } else if (id === 2) {
          g.beginPath();
          g.moveTo(0, y + 10);
          g.bezierCurveTo(40, y - 3, 88, y + 23, 128, y + 10);
          g.stroke();
        } else {
          for (let x = 8; x < 128; x += 32) disc(g, x, y + 8, 1.5, p.seam);
        }
      }
    }),
    hedge: surface(64, 64, (g) => {
      g.fillStyle = p.wall;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = p.trim;
      if (id === 1) {
        for (let x = -64; x < 64; x += 16) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x + 4, 0);
          g.lineTo(x + 68, 64);
          g.lineTo(x + 64, 64);
          g.fill();
        }
      } else if (id === 2) {
        for (const y of [0, 32]) {
          g.fillRect(0, y, 64, 3);
          g.fillRect(y, y, 3, 32);
        }
      } else {
        g.fillRect(0, 8, 64, 2);
        g.fillRect(8, 0, 2, 64);
        disc(g, 9, 9, 4, '#e2d5ad');
      }
    }),
  };
  assets.set(id, result);
  return result;
}
