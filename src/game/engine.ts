export type Mark = 'X' | 'O';
export type Cell = Mark | '';
export type Move = { from: number; to: number };
export type Rule = 'none' | 'noReversal' | 'threefold';
export type State = { rule: Rule; seen: string[]; draw: boolean; board: Cell[]; turn: Mark; winner: Mark | null; line: number[]; history: Move[] };

export const other = (m: Mark): Mark => (m === 'X' ? 'O' : 'X');
const I = [0, 1, 2, 3, 4];
export const LINES = [...I.map(r => I.map(c => r * 5 + c)), ...I.map(c => I.map(r => r * 5 + c)), I.map(i => i * 6), I.map(i => i * 4 + 4)];

export const ALL_MOVES: Move[] = [...Array(25).keys()].flatMap(from => {
  const r = Math.floor(from / 5), c = from % 5;
  if (r > 0 && r < 4 && c > 0 && c < 4) return [];
  return [...new Set([r * 5, r * 5 + 4, c, 20 + c])].filter(to => to !== from).map(to => ({ from, to }));
});

export const key = (b: Cell[], turn: Mark) => b.map(c => c || '.').join('') + turn;
export const newGame = (first: Mark = 'X', rule: Rule = 'none'): State => ({ rule, draw: false, seen: [key(Array<Cell>(25).fill(''), first)], board: Array<Cell>(25).fill(''), turn: first, winner: null, line: [], history: [] });
/** `seen` lists every position so far, ending with the current one. */
export function legalMoves(b: Cell[], m: Mark, rule: Rule = 'none', seen: string[] = []): Move[] {
  const moves = ALL_MOVES.filter(v => b[v.from] === '' || b[v.from] === m);
  const before = seen[seen.length - 2]?.slice(0, 25);
  if (rule !== 'noReversal' || !before) return moves;
  return moves.filter(v => key(shift(b, v, m), m).slice(0, 25) !== before);
}
export const isThirdTime = (rule: Rule, seen: string[], next: string) => rule === 'threefold' && seen.filter(k => k === next).length >= 2;

/** Removes the item at `from` and pushes `moved` in at `to`, sliding the items between. */
export function shift<T>(a: T[], { from, to }: Move, moved: T = a[from]): T[] {
  const out = a.slice();
  const step = Math.floor(from / 5) === Math.floor(to / 5) ? Math.sign(to - from) : Math.sign(to - from) * 5;
  for (let i = from; i !== to; i += step) out[i] = a[i + step];
  out[to] = moved;
  return out;
}

/** A line of the opponent's marks beats the mover, even if the mover also made one. */
export function judge(board: Cell[], mover: Mark): { winner: Mark | null; line: number[] } {
  for (const m of [other(mover), mover]) {
    const line = LINES.find(l => l.every(i => board[i] === m));
    if (line) return { winner: m, line };
  }
  return { winner: null, line: [] };
}

export function play(s: State, move: Move): State {
  if (s.winner || s.draw || !legalMoves(s.board, s.turn, s.rule, s.seen).some(v => v.from === move.from && v.to === move.to)) throw new Error('Illegal move');
  const board = shift(s.board, move, s.turn);
  const result = judge(board, s.turn), next = key(board, other(s.turn));
  return { rule: s.rule, board, turn: other(s.turn), ...result, draw: !result.winner && isThirdTime(s.rule, s.seen, next), seen: [...s.seen, next], history: [...s.history, move] };
}

/** `human` set: rewind to before that player's latest move. Otherwise rewind one move. */
export function undo(states: State[], human?: Mark): State[] {
  for (let i = states.length - 2; i >= 0; i--) if (!human || states[i].turn === human) return states.slice(0, i + 1);
  return states;
}

export const square = (i: number) => 'ABCDE'[i % 5] + (Math.floor(i / 5) + 1);
