import { PAD_RECOVERY } from './ponds.js';

export const TERRAIN = [
  { feature: '개울은 연잎으로 건너거나 둑길로 돌아가요. 학교 앞 꽃길의 벌집을 조심하세요.',
    hint: `연잎이 접히면 물에 빠져요. 한 번 밟은 잎은 ${PAD_RECOVERY}초 뒤 다시 떠요.`, mark: '🐝', pathShout: '첨벙!', speed: 0.8, colors: ['#a3dad1', '#489b9b'] },
  { feature: '물이 빠지면 모래톱을 가로질러요. 바깥 부두길은 언제나 열려 있어요.',
    hint: '흰 거품은 밀물 신호! 건너다 휩쓸리면 출발한 쪽 사다리에서 2초를 잃어요.', mark: '🌊', speed: 1, colors: ['#9edbd9','#448c97'] },
  { feature: '학교 앞을 전갈이 지켜요. 찌르고 쉬는 틈에 통과하세요.',
    hint: '쏘이면 3초간 반속이에요. 금 간 모래는 무너지기 전에 빠져나오세요.', mark: '🏝️', pathShout: '모래가 갈라져!', speed: 1, colors: ['#efbc74', '#bb752c'] },
  { feature: '유성우가 시작되면 곳곳에 유성이 한 발씩 쏟아져요. 보라색 원이 생긴 순서대로 떨어져요.',
    hint: '빛나는 별길의 방패는 3초 동안 유성이나 상대 아이템을 한 번 막아줘요.', mark: '✨', pulse: true, pathShout: '별빛 방패!', speed: 1, colors: ['#ffe594', '#8574c3'] },
];

export function starsLit(time) {
  return time % 5 < 2;
}
