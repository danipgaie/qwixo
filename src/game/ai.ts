import { Cell, LINES, Mark, Move, Rule, isThirdTime, judge, key, legalMoves, other, shift } from './engine';
export type Level = 'easy' | 'medium' | 'hard';
const WIN = 1e6, W = [0, 1, 8, 50, 400, 0];

function score(b: Cell[], me: Mark) {
  let s = 0;
  for (const l of LINES) {
    let a = 0, o = 0;
    for (const i of l) if (b[i] === me) a++; else if (b[i]) o++;
    s += W[a] - W[o] * 1.2;
  }
  return s;
}

function ordered(b: Cell[], m: Mark, rule: Rule, seen: string[]) {
  return legalMoves(b, m, rule, seen).map(move => {
    const next = shift(b, move, m), w = judge(next, m).winner, k = key(next, other(m));
    const draw = !w && isThirdTime(rule, seen, k);
    return { move, next, w, draw, seen: [...seen, k], s: w ? (w === m ? WIN : -WIN) : draw ? 0 : score(next, m) };
  }).sort((x, y) => y.s - x.s);
}

class Timeout extends Error {}

function search(b: Cell[], m: Mark, depth: number, alpha: number, beta: number, end: number, rule: Rule, seen: string[]): number {
  if (Date.now() > end) throw new Timeout();
  let best = -Infinity;
  for (const c of ordered(b, m, rule, seen)) {
    const v = c.w ? (c.w === m ? WIN + depth : -WIN - depth) : c.draw || depth <= 1 ? c.s : -search(c.next, other(m), depth - 1, -beta, -alpha, end, rule, c.seen);
    best = Math.max(best, v);
    alpha = Math.max(alpha, v);
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseMove(b: Cell[], me: Mark, level: Level, budget = 1200, rng = Math.random, rule: Rule = 'none', seen: string[] = []): Move {
  if (level === 'easy') { const all = legalMoves(b, me, rule, seen); return all[Math.floor(rng() * all.length)]; }
  let list = ordered(b, me, rule, seen.length ? seen : [key(b, me)]);
  if (list[0].w === me) return list[0].move;
  const danger = (c: (typeof list)[number]) => !!c.w || (!c.draw && ordered(c.next, other(me), rule, c.seen)[0].s === WIN);
  const safe = list.filter(c => !danger(c));
  if (safe.length) list = safe;
  let best = list[0].move;
  if (level === 'medium') return best;
  const end = Date.now() + budget;
  try {
    for (let depth = 2; depth <= 6; depth++) {
      let alpha = -Infinity, pick = best;
      for (const c of [...list].sort((x, y) => Number(y.move === best) - Number(x.move === best))) {
        const v = c.w ? -WIN : c.draw ? 0 : -search(c.next, other(me), depth - 1, -Infinity, -alpha, end, rule, c.seen);
        if (v > alpha) { alpha = v; pick = c.move; }
      }
      best = pick;
      if (Math.abs(alpha) >= WIN) break;
    }
  } catch (e) { if (!(e instanceof Timeout)) throw e; }
  return best;
}
