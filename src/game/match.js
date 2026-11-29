// 한 판 진행: 카운트다운 → 진행 → 결과 (기획서 기능 2~6)
// 아이템 줍기·사용·발사, 함정, 효과, 상자 재생성, 승리·무승부 판정을 처리합니다.
// 승리 규칙 (v13, 등하교): 출발점에서 가운데 학교에 들렀다가(등교) 내 집에 먼저 도착한(하교) 사람이 이깁니다.
// 출발점과 집은 판마다 무작위로 바뀌고(pickEnds), 두 사람의 '출발점 → 학교', '학교 → 집' 거리만 똑같습니다.
// 화면·소리는 match.events에 쌓인 사건을 main.js가 꺼내 가서 처리합니다. (이 파일은 그리지 않음)

import { DIFFICULTIES, ITEMS, ITEM_RULES, MATCH, MOVE } from '../config.js';
import { createCometShower, updateComets } from './comet.js';
import { placeShoals } from './tides.js';
import { placeDesertPits, updateBridge } from './desert.js';
import { placeScorpions, updateScorpions } from './scorpion.js';
import { placeHazards, updateHazards } from './hazards.js';
import { TERRAIN } from './terrain.js';
import { createRng } from '../core/rng.js';
import { DIR_LIST } from './dir.js';
import { applyEffect, tickEffects } from './effects.js';
import { addToBag, rollItem, takeFromBag } from './items.js';
import { canMove, cellIndex, distanceAt, distancesFrom, generateCourseMaze } from './maze.js';
import { TRAP, pickEnds, placeSpecials } from './placement.js';
import { EMPTY_COMMAND, createPlayer, stepPlayer } from './player.js';
import { markSeen, visionFor, visionRadius } from './vision.js';

const EPSILON = 1e-9;

/**
 * 새 판을 만듭니다. 미로를 만들지 못하면 MazeGenerationError를 던집니다.
 * seed: 미로·상자·함정 배치를 정하는 번호 (같은 seed = 같은 미로)
 * itemSeed: 상자에서 나오는 아이템과 출발점·집 자리를 정하는 번호. 같은 미로라도 판마다 다르게 나오도록 따로 둡니다.
 * mazeNumber: 미로 목록(src/data/mazePool.js)에서 몇 번째 미로인지 (화면 표시용)
 */
export function createMatch({
  difficulty = 'easy',
  themeId = 0,
  seed = 1,
  itemSeed = seed,
  padSeed = itemSeed,
  cometSeed = itemSeed,
  mazeNumber = null,
  characters = ['cat', 'dog'],
  fog = true,
} = {}) {
  const diff = DIFFICULTIES[difficulty];
  if (!diff) throw new RangeError(`알 수 없는 난이도예요: ${difficulty}`);
  const rng = createRng(seed);
  const { maze, attempts } = generateCourseMaze(diff, rng);
  const counts = { ...diff.traps };
  counts.web = 0;
  if (themeId !== 3) counts.ice = 0;
  const { boxes, traps } = placeSpecials(maze, { ...diff, traps: counts }, rng);
  if (themeId === 2) placeDesertPits(maze, boxes, traps, diff.traps.ice, rng);
  // 정원 물길과 벌집은 미로 시드에 고정하고, 출발점과 집이 그 자리를 피하도록 합니다.
  const gardenHazards = themeId === 0 ? placeHazards(maze, boxes, traps, maze.starts, maze.homes, themeId, rng) : null;
  const reserved = gardenHazards ? [...boxes, ...gardenHazards.values()] : boxes;
  const { starts, homes } = pickEnds(maze, { boxes: reserved, traps }, createRng(itemSeed ^ 0x68bc21eb));
  if (themeId === 1) placeShoals(maze,boxes,starts,homes,traps,rng);
  const hazards = gardenHazards ?? placeHazards(maze, boxes, traps, starts, homes, themeId, rng);
  return assembleMatch({
    hazards,
    themeId,
    difficulty,
    seed,
    mazeNumber,
    fog,
    attempts,
    maze,
    boxes,
    traps,
    rng: createRng(itemSeed ^ 0x5bd1e995),
    cometRng: createRng(cometSeed ^ 0x598f7d1b),
    padRng: createRng(padSeed ^ 0x2ae712a3),
    starts,
    homes,
    characters,
    vision: visionFor(diff),
  });
}

/**
 * 미로·상자·함정이 준비된 상태에서 판을 조립합니다. (테스트에서 직접 만든 미로로 판을 만들 때도 사용)
 * starts·homes를 주지 않으면 미로의 기본 모서리를 씁니다.
 */
export function assembleMatch({
  maze,
  boxes,
  traps,
  rng,
  padRng = rng,
  cometRng = rng,
  hazards = new Map(),
  starts = maze.starts,
  homes = maze.homes,
  characters = ['cat', 'dog'],
  fog = true,
  vision = visionFor(null),
  themeId = 0,
  ...info
}) {
  const players = starts.map((start, i) => createPlayer(i, start, characters[i], maze.width * maze.height));
  for (const p of players) markSeen(p.seenAt, maze, p.x, p.y, visionRadius(p.effects, vision), 0);

  const match = {
    ...info,
    themeId,
    fog,
    vision, // 이 판의 시야 설정 (난이도별 시야 반경, 지나온 길이 사라지는 시간)
    maze,
    boxes,
    traps,
    rng,
    phase: 'countdown', // 'countdown' | 'playing' | 'paused' | 'result'
    pausedFrom: null,
    countdownLeft: MATCH.countdown,
    countdownShown: null,
    time: 0, // GO 이후 흐른 시간 (일시정지 시간 제외)
    players,
    starts, // 각자의 출발점 (판마다 무작위)
    homes, // 각자의 집 (판마다 무작위)
    homeDist: homes.map((home) => distancesFrom(maze, home)), // 칸마다 각자 집까지의 거리
    hazards,
    comets: themeId === 3 ? createCometShower(maze, { hazards, starts, homes, boxes }, cometRng) : null,
    scorpions: themeId === 2 ? placeScorpions(maze, boxes, traps, starts, homes) : [],
    projectiles: [], // 날아가는 중인 아이템 { from, to, item, slot, t, duration }
    near: [false, false], // 학교에 들른 뒤 집까지 nearDistance 이내로 들어온 적이 있는지
    events: [],
    result: null,
  };
  match.world = {
    maze,
    traps,
    hazards,
    move: MOVE,
    terrain: TERRAIN[themeId],
    padRng,
    onPondAttempt: (p, held) => emit(match, held ? 'pondHop' : 'pondSlip', { player:p.index }),
    onWashout: (p, contact) => emit(match, 'washout', { player:p.index, contact }),
    bridges: themeId === 2 ? new Map() : null,
    onArrive: (player) => handleArrival(match, player),
  };
  if (match.world.bridges) traps.kind.forEach((kind,i) => {
    if (kind === TRAP.ICE) match.world.bridges.set(i, { phase: 'open', until: 0 });
  });
  return match;
}

function emit(match, type, data = {}) {
  match.events.push({ type, ...data });
}

/** commands[i]: i번 플레이어의 입력 { held, pressed, items } (미로 방향, 아이템 칸 번호) */
export function updateMatch(match, dt, commands = []) {
  if (match.phase === 'countdown') {
    // 카운트다운 중에는 이동·아이템 입력을 받지 않습니다.
    const shown = Math.ceil(match.countdownLeft - EPSILON);
    if (shown !== match.countdownShown && shown > 0) {
      match.countdownShown = shown;
      emit(match, 'countdown', { count: shown });
    }
    match.countdownLeft -= dt;
    if (match.countdownLeft <= EPSILON) {
      match.countdownLeft = 0;
      match.phase = 'playing';
      emit(match, 'go');
    }
    return;
  }
  if (match.phase !== 'playing') return;

  match.time += dt;
  updateBridge(match);
  updateHazards(match, dt);
  const { players, maze } = match;

  players.forEach((player, i) => {
    for (const effect of tickEffects(player.effects, dt)) emit(match, 'effectEnd', { player: i, effect });
  });
  players.forEach((player, i) => {
    for (const slot of commands[i]?.items ?? []) useItem(match, i, slot);
  });

  // 두 사람을 모두 움직인 뒤에 도착을 확인해야 같은 순간 도착(무승부)을 가려낼 수 있습니다.
  const finished = [];
  players.forEach((player, i) => {
    const status = stepPlayer(player, match.world, commands[i] ?? EMPTY_COMMAND, dt, match.time);
    if (status === 'finished') finished.push(i);
    // 지금 보이는 칸을 '방금 본 칸'으로 기록 → 떠나면 서서히 어두워짐
    markSeen(player.seenAt, maze, player.x, player.y, visionRadius(player.effects, match.vision), match.time);
  });

  if (match.comets && !finished.length) updateComets(match);
  if (match.scorpions.length) updateScorpions(match, dt);
  updateProjectiles(match, dt);
  updateBoxes(match, dt);
  players.forEach((player, i) => {
    if (!player.visitedSchool) return;
    const remaining = journeyLeft(match, i);
    if (!match.near[i] && remaining >= 0 && remaining <= MATCH.nearDistance) {
      match.near[i] = true;
      emit(match, 'near', { player: i });
    }
  });

  if (finished.length > 0) finishMatch(match, finished.length === 1 ? finished[0] : null);
}

/** 새 칸에 도착했을 때: 학교, 집, 아이템 상자, 함정 */
function handleArrival(match, player) {
  const { maze, traps } = match;
  if (!player.visitedSchool && player.x === maze.treasure.x && player.y === maze.treasure.y) {
    // 등교! 학교는 두 사람이 같이 쓰는 곳이라 그대로 남아 있습니다.
    player.visitedSchool = true;
    player.schoolAt = match.time;
    emit(match, 'school', { player: player.index, x: player.x, y: player.y });
    return;
  }
  const home = match.homes[player.index];
  if (player.visitedSchool && player.x === home.x && player.y === home.y) {
    player.finished = true;
    return;
  }

  const box = match.boxes.find((b) => b.active && b.x === player.x && b.y === player.y);
  if (box) pickUpBox(match, player, box);

  const here = cellIndex(maze.width, player.x, player.y);
  switch (traps.kind[here]) {
    case TRAP.ICE: {
      if (match.themeId === 0) break;
      if (match.themeId === 3 && !player.pathBoost) break;
      const cameFrom = cellIndex(maze.width, player.prevX, player.prevY);
      if (traps.kind[cameFrom] !== TRAP.ICE) {
        if (match.themeId === 3) player.shieldUntil = match.time + 3;
        if (!player.pathBoost && match.world.terrain.speed < 1) player.stats.trapsHit += 1;
        emit(match, 'trap', { player: player.index, trap: 'ice' });
      }
      break;
    }
  }
}

function pickUpBox(match, player, box) {
  const gap = journeyLeft(match, player.index) - journeyLeft(match, 1 - player.index);
  const behind = ITEM_RULES.catchUp.enabled && gap >= ITEM_RULES.catchUp.minGap;
  if (!player.bag.includes(null)) {
    // 가방이 가득 차면 상자는 그 자리에 남습니다.
    if (match.time - player.lastBagFullNotice >= ITEM_RULES.bagFullNotice) {
      player.lastBagFullNotice = match.time;
      emit(match, 'bagFull', { player: player.index });
    }
    return;
  }
  const item = rollItem(match.rng, { behind, fog: match.fog, difficulty: match.difficulty });
  const slot = addToBag(player.bag, item);
  box.active = false;
  box.respawnIn = ITEM_RULES.boxRespawn;
  player.stats.itemsPicked += 1;
  emit(match, 'pickup', { player: player.index, item, slot, x: box.x, y: box.y });
}

/** 아이템 사용. 빈 칸이면 아무 일도 없습니다. 상대용 아이템은 날아가서 맞는 순간 효과가 시작됩니다. */
export function useItem(match, playerIndex, slot) {
  if (match.phase !== 'playing') return false;
  const player = match.players[playerIndex];
  const item = takeFromBag(player.bag, slot);
  if (!item) return false;
  player.stats.itemsUsed += 1;
  emit(match, 'use', { player: playerIndex, item, slot });
  if (ITEMS[item].target === 'self') {
    hitWithItem(match, playerIndex, playerIndex, item);
  } else {
    match.projectiles.push({
      from: playerIndex,
      to: 1 - playerIndex,
      item,
      slot,
      t: 0,
      duration: ITEM_RULES.projectileTime,
    });
  }
  return true;
}

function hitWithItem(match, from, to, item) {
  const target = match.players[to];
  if (from !== to && target.shieldUntil > match.time) {
    target.shieldUntil = 0;
    emit(match, 'starBlock', { player:to, item });
    return;
  }
  const outcome = applyEffect(target.effects, item);
  if (outcome === 'immune') {
    emit(match, 'immune', { player: to, item, from });
    return;
  }
  if (from !== to) match.players[from].stats.itemsHit += 1;
  emit(match, 'effect', { player: to, item, from, refreshed: outcome === 'refreshed' });
}

function updateProjectiles(match, dt) {
  for (const shot of match.projectiles) {
    shot.t += dt;
    if (shot.t >= shot.duration - EPSILON) hitWithItem(match, shot.from, shot.to, shot.item);
  }
  match.projectiles = match.projectiles.filter((shot) => shot.t < shot.duration - EPSILON);
}

function updateBoxes(match, dt) {
  for (const box of match.boxes) {
    if (box.active) continue;
    box.respawnIn -= dt;
    if (box.respawnIn <= EPSILON) {
      box.active = true;
      box.respawnIn = 0;
      emit(match, 'boxRespawn', { x: box.x, y: box.y });
    }
  }
}

export function pauseMatch(match) {
  if (match.phase !== 'countdown' && match.phase !== 'playing') return;
  match.pausedFrom = match.phase;
  match.phase = 'paused';
}

export function resumeMatch(match) {
  if (match.phase !== 'paused') return;
  match.phase = match.pausedFrom;
  match.pausedFrom = null;
}

/** 승리까지 남은 최단 거리: 등교 전이면 '학교까지 + 학교에서 집까지', 등교했으면 '집까지' */
export function journeyLeft(match, playerIndex) {
  const { maze } = match;
  const p = match.players[playerIndex];
  const here = cellIndex(maze.width, p.x, p.y);
  if (p.visitedSchool) return match.homeDist[playerIndex][here];
  const home = match.homes[playerIndex];
  return maze.distToTreasure[here] + distanceAt(maze, home.x, home.y);
}

/** 현재 목표까지 실제 통로로 이어지는 최단 경로의 다음 방향 */
export function compassDirection(match, playerIndex) {
  const p = match.players[playerIndex];
  const { maze } = match;
  const dist = p.visitedSchool ? match.homeDist[playerIndex] : maze.distToTreasure;
  const remaining = dist[cellIndex(maze.width, p.x, p.y)];
  if (remaining <= 0) return null;
  return DIR_LIST.find(d => canMove(maze, p.x, p.y, d.name)
    && dist[cellIndex(maze.width, p.x + d.dx, p.y + d.dy)] === remaining - 1)?.name ?? null;
}

/** 출발 → 학교 → 집 최단 거리 (두 사람이 같음) */
export function fullTrip(match, playerIndex) {
  const { maze } = match;
  const start = match.starts[playerIndex];
  const home = match.homes[playerIndex];
  return distanceAt(maze, start.x, start.y) + distanceAt(maze, home.x, home.y);
}

function finishMatch(match, winner) {
  match.phase = 'result';
  match.projectiles = [];
  match.result = {
    winner, // 무승부면 null
    time: match.time,
    players: match.players.map((player) => {
      const shortest = fullTrip(match, player.index);
      const progress = shortest - journeyLeft(match, player.index);
      return {
        ...player.stats,
        visitedSchool: player.visitedSchool,
        shortest,
        wandered: Math.max(0, player.stats.moves - progress), // 헤맨 칸 = 이동 칸 − 실제로 가까워진 칸
      };
    }),
  };
  emit(match, 'finish', { winner });
}
