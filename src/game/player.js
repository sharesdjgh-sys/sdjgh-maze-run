import { tidePhase, SHOAL_WALK, LADDER_TIME } from './tides.js';
import { attemptPad, openCrossing } from './ponds.js';
// 플레이어 이동: 칸 단위 이동, 누르고 있으면 연속 이동, 선입력, 얼음 바닥 미끄러짐 (기획서 3.1, 8.5)
// 방향은 모두 미로 좌표 기준입니다. 화면 회전은 controls.js에서 미리 바꿔서 넘어옵니다.

import { TERRAIN, starsLit } from './terrain.js';
import { DIRS } from './dir.js';
import { createEffects, isFrozen, speedMultiplier } from './effects.js';
import { createBag } from './items.js';
import { canMove, inBounds } from './maze.js';
import { TRAP, trapAt } from './placement.js';
import { createSeen } from './vision.js';

const EPSILON = 1e-9;

export const EMPTY_COMMAND = Object.freeze({ held: [], pressed: [], items: [] });

export function createPlayer(index, start, character, cellCount = 0) {
  return {
    index,
    character,
    x: start.x,
    y: start.y,
    prevX: start.x,
    prevY: start.y,
    facing: 'down',
    moveTimer: 0, // 다음 칸 도착까지 남은 시간 (0 이하이면 멈춰 있음)
    moveDuration: 1, // 지금 이동 한 칸에 걸리는 시간
    settled: true, // 도착한 칸의 처리(아이템·함정·학교·집)를 마쳤는지
    visitedSchool: false, // 가운데 학교에 들렀는지 (등교). 그 뒤 집에 가면(하교) 승리
    schoolAt: null, // 학교에 도착한 시각
    finished: false, // 학교에 들른 뒤 집에 도착했는지
    buffer: null, // 선입력 { dir, time }
    bump: null, // 벽에 부딪힌 연출 { dir, timeLeft }
    venom: 0,
    shieldUntil: 0,
    hopping: false,
    entry: null,
    previousEntry: null,
    pathBoost: false,
    bridgeEntry: null,
    shoalEntry: null,
    stuck: 0, // 거미줄에 묶인 남은 시간
    effects: createEffects(),
    bag: createBag(),
    seenAt: createSeen(cellCount), // 칸마다 마지막으로 본 시각 (지나온 길이 서서히 어두워지게)
    lastBagFullNotice: -Infinity,
    stats: { moves: 0, itemsPicked: 0, itemsUsed: 0, itemsHit: 0, trapsHit: 0 },
  };
}

/**
 * 플레이어를 한 업데이트만큼 진행합니다.
 * world: { maze, traps, move(MOVE 설정), onArrive(player) — 새 칸에 도착했을 때 호출 }
 * command: { held: 누르고 있는 방향(최근에 누른 것부터), pressed: 이번에 새로 누른 방향 }
 * 반환: 'moving' | 'moved' | 'idle' | 'held'(얼음·거미줄로 못 움직임) | 'finished'(학교에 들른 뒤 집 도착)
 */
export function stepPlayer(player, world, command, dt, time) {
  const { maze, move } = world;
  if (player.bump) {
    player.bump.timeLeft -= dt;
    if (player.bump.timeLeft <= 0) player.bump = null;
  }
  if (player.stuck > 0) player.stuck = Math.max(0, player.stuck - dt);
  for (const dir of command.pressed) player.buffer = { dir, time };

  if (player.shoalEntry && tidePhase(time) === 'flood' && player.moveTimer > dt + EPSILON) {
    const contact = playerRenderPosition(player);
    player.x = player.prevX = player.shoalEntry.x;
    player.y = player.prevY = player.shoalEntry.y;
    player.shoalEntry = player.entry = player.previousEntry = player.buffer = null;
    player.moveTimer = 0;
    player.stuck = LADDER_TIME;
    player.settled = true;
    player.stats.trapsHit++;
    world.onWashout?.(player, contact);
    return 'held';
  }
  if (player.moveTimer > 0) {
    player.moveTimer -= dt;
    if (player.moveTimer > EPSILON) return 'moving';
  }
  if (!player.settled) {
    player.shoalEntry = null;
    player.settled = true;
    world.onArrive?.(player);
  }
  if (player.finished) return 'finished';

  if (isFrozen(player.effects) || player.stuck > 0) {
    player.moveTimer = 0;
    player.prevX = player.x;
    player.prevY = player.y;
    return 'held';
  }

  // 선입력이 살아 있으면 먼저 시도하고, 막혀 있으면 누르고 있는 방향으로 계속 갑니다.
  // 선입력은 지우지 않고 남겨 두었다가 갈림길에 닿는 순간 꺾습니다.
  if (player.buffer && time - player.buffer.time > move.bufferTime + EPSILON) player.buffer = null;
  let candidates = player.buffer ? [player.buffer.dir] : [];
  for (const dir of command.held) if (!candidates.includes(dir)) candidates.push(dir);

  const ghostStep = (d) => player.effects.ghost > 0 && DIRS[d]
    && inBounds(maze.width, maze.height, player.x + DIRS[d].dx, player.y + DIRS[d].dy);
  const bridges = world.bridges;
  const here = player.y * maze.width + player.x;
  const shoal = world.traps?.shoals?.get(here);
  let wading = false;
  let crossing = null;
  const dir = candidates.find(d => {
    if (!DIRS[d]) return false;
    const next = (player.y + DIRS[d].dy) * maze.width + player.x + DIRS[d].dx;
    crossing = openCrossing(world.traps, here, next, time);
    wading = shoal && (shoal.a === next || shoal.b === next);
    if (wading && tidePhase(time) === 'flood') return false;
    if (!wading && !crossing && !canMove(maze, player.x, player.y, d) && !ghostStep(d)) return false;
    const hazard = world.hazards?.get(next);
    if (hazard?.kind === 'meteor' && hazard.phase === 'active') return false;
    return bridges?.get(next)?.phase !== 'fallen';
  });
  if (dir) {
    // 내부 벽 한 겹을 넘을 때만 소모하며, 학교·집·함정 도착은 일반 이동과 같습니다.
    player.hopping = Boolean(crossing);
    if (crossing) {
      const held = attemptPad(crossing, time, world.padRng);
      world.onPondAttempt?.(player, held);
      if (!held) {
        player.hopping = false;
        player.buffer = null;
        player.facing = dir;
        player.prevX = player.x;
        player.prevY = player.y;
        player.moveTimer = 0;
        player.stuck = 0.7;
        player.stats.trapsHit++;
        return 'held';
      }
    } else if (!wading && !canMove(maze, player.x, player.y, dir)) {
      player.effects.ghost = 0;
      player.hopping = true;
    }
    const terrain = world.terrain ?? TERRAIN[0];
    const nextX = player.x + DIRS[dir].dx;
    const nextY = player.y + DIRS[dir].dy;
    const onPath = trapAt(world.traps, maze.width, nextX, nextY) === TRAP.ICE;
    const entering = onPath && trapAt(world.traps, maze.width, player.x, player.y) !== TRAP.ICE;
    const bridge = bridges?.get(nextY * maze.width + nextX);
    if (bridge) {
      player.bridgeEntry = { x: player.x, y: player.y };
      if (bridge.phase === 'open') {
        bridge.phase = 'cracking';
        bridge.until = time + 0.98;
      }
    }
    if (!onPath) player.pathBoost = false;
    if (entering && terrain.pulse) player.pathBoost = starsLit(time);
    let pace = onPath ? terrain.speed : 1;
    if (terrain.pulse && !player.pathBoost) pace = 1;
    if (player.venom > 0) pace *= 0.5;
    player.shoalEntry = wading ? {x:player.x,y:player.y} : null;
    const interval = wading ? SHOAL_WALK / speedMultiplier(player.effects) : (crossing ? 1.6 : 1) / (move.cellsPerSecond * speedMultiplier(player.effects) * pace);
    player.prevX = player.x;
    player.prevY = player.y;
    player.previousEntry = player.entry;
    player.entry = { x: player.x, y: player.y };
    player.x += DIRS[dir].dx;
    player.y += DIRS[dir].dy;
    // 남은 자투리 시간을 이어 받아서 속도가 프레임에 따라 흔들리지 않게 합니다.
    player.moveTimer = Math.min(0, player.moveTimer) + interval;
    player.moveDuration = interval;
    player.facing = dir;
    player.settled = false;
    if (player.buffer?.dir === dir) player.buffer = null;
    player.stats.moves += 1;
    return 'moved';
  }

  player.moveTimer = 0;
  player.prevX = player.x;
  player.prevY = player.y;
  if (command.pressed.length > 0) {
    player.bump = { dir: command.pressed[command.pressed.length - 1], timeLeft: move.bumpTime };
  }
  return 'idle';
}

/** 화면에 그릴 위치 (칸 사이를 부드럽게 이어 줍니다). extraTime은 마지막 업데이트 뒤로 흐른 시간 */
export function playerRenderPosition(player, extraTime = 0) {
  if (player.moveTimer <= 0) return { x: player.x, y: player.y };
  const left = Math.max(0, player.moveTimer - extraTime);
  const t = Math.min(1, Math.max(0, 1 - left / player.moveDuration));
  return {
    x: player.prevX + (player.x - player.prevX) * t,
    y: player.prevY + (player.y - player.prevY) * t,
  };
}
