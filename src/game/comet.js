import { DIRS } from './dir.js';
import { canMove } from './maze.js';
import { playerRenderPosition } from './player.js';

export const COMET_WARNING = 0.85;
const LEAD = 3;
const COOLDOWN = 8;
const STUN = 1.8;
export const COMET_FLASH = 0.45;

export function createCometShower() {
  return {nextAt:3, strike:null};
}

// 예고할 때의 진행 방향만 봅니다. 갈림길에서 어느 쪽으로 갈지는 예측하지 않습니다.
function aim(maze, runner) {
  let {x,y} = runner;
  if (runner.moveTimer > 0) {
    const dir = DIRS[runner.facing];
    const steps = Math.round((COMET_WARNING - runner.moveTimer) / runner.moveDuration);
    for (let i=0; i<steps && canMove(maze,x,y,dir.name); i++) {
      x += dir.dx;
      y += dir.dy;
    }
  }
  return {x,y};
}

export function updateComets(match, remainingGap) {
  const shower = match.comets;
  const {time,players} = match;
  const strike = shower.strike;
  if (strike) {
    if (!strike.landed && time + 1e-9 >= strike.landsAt) {
      strike.landed = true;
      const target = players[strike.target];
      const pos = playerRenderPosition(target);
      if (!target.finished && Math.round(pos.x) === strike.x && Math.round(pos.y) === strike.y) {
        if (target.shieldUntil > time) {
          target.shieldUntil = 0;
          match.events.push({type:'starBlock',player:target.index});
        } else {
          target.stuck = Math.max(target.stuck, STUN);
          target.stats.trapsHit++;
          match.events.push({type:'hazardHit',kind:'comet',player:target.index});
        }
      }
    }
    if (time >= strike.landsAt + COMET_FLASH) shower.strike = null;
    return;
  }
  if (time < shower.nextAt || Math.abs(remainingGap) < LEAD) return;
  const leader = players[remainingGap < 0 ? 0 : 1];
  if (leader.finished || leader.stuck > 0 || leader.effects.freeze > 0) return;
  shower.strike = {...aim(match.maze,leader), target:leader.index, landsAt:time+COMET_WARNING, landed:false};
  shower.nextAt = time + COOLDOWN;
  match.events.push({type:'cometWarning',player:leader.index});
}
