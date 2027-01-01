import { describe, expect, it } from 'vitest';
import { ALL_MOVES, Cell, LINES, judge, key, legalMoves, newGame, play, shift, square, undo } from './engine';
import { chooseMove } from './ai';

const make = (x: number[], o: number[] = []) => { const b = newGame().board; x.forEach(i => (b[i] = 'X')); o.forEach(i => (b[i] = 'O')); return b; };
const letters = [...'abcdefghijklmnopqrstuvwxy'];

describe('engine', () => {
  it('starts blank', () => expect(newGame().board.every(c => c === '')).toBe(true));
  it('has 44 moves from the 16 edge cubes, never back into the same spot', () => {
    expect(ALL_MOVES.length).toBe(44);
    expect(new Set(ALL_MOVES.map(m => m.from)).size).toBe(16);
    expect(ALL_MOVES.every(m => m.from !== m.to)).toBe(true);
    expect(ALL_MOVES.filter(m => m.from === 0).map(m => m.to)).toEqual([4, 20]);
    expect(ALL_MOVES.filter(m => m.from === 2).map(m => m.to)).toEqual([0, 4, 22]);
  });
  it('rejects opponent, interior and same-spot moves', () => {
    const s = { ...newGame(), board: make([], [0]) };
    for (const m of [{ from: 0, to: 4 }, { from: 12, to: 10 }, { from: 1, to: 1 }]) expect(() => play(s, m)).toThrow();
    expect(legalMoves(s.board, 'X').some(m => m.from === 0)).toBe(false);
  });
  it('shifts rows and columns both ways', () => {
    expect(shift(letters, { from: 0, to: 4 }).slice(0, 5).join('')).toBe('bcdea');
    expect(shift(letters, { from: 4, to: 0 }).slice(0, 5).join('')).toBe('eabcd');
    expect([0, 5, 10, 15, 20].map(i => shift(letters, { from: 0, to: 20 })[i]).join('')).toBe('fkpua');
    expect([0, 5, 10, 15, 20].map(i => shift(letters, { from: 20, to: 0 })[i]).join('')).toBe('uafkp');
  });
  it('detects every row, column and diagonal', () => LINES.forEach(l => expect(judge(make(l), 'X').winner).toBe('X')));
  it('gives the opponent the win, even with a simultaneous line', () => {
    expect(judge(make([], LINES[0]), 'X').winner).toBe('O');
    expect(judge(make(LINES[1], LINES[0]), 'X').winner).toBe('O');
    expect(judge(make(LINES[1], LINES[0]), 'O').winner).toBe('X');
  });
  it('stops after a win', () => {
    const s = play({ ...newGame(), board: make([0, 1, 2, 3]) }, { from: 24, to: 4 });
    expect(s.winner).toBe('X');
    expect(() => play(s, { from: 20, to: 0 })).toThrow();
  });
  it('undoes consistently and restarts', () => {
    const a = newGame(), b = play(a, { from: 0, to: 4 }), c = play(b, { from: 0, to: 20 });
    expect(undo([a, b, c])).toEqual([a, b]);
    expect(undo([a, b, c], 'X')).toEqual([a]);
    expect(undo([a, b], 'O')).toEqual([a, b]);
    expect(play(undo([a, b, c])[1], c.history[1])).toEqual(c);
    expect(newGame().history).toEqual([]);
    expect(square(24)).toBe('E5');
  });
});
describe('repetition rules', () => {
  // Corner cubes slid back and forth: the fifth and sixth moves only shuffle existing marks.
  const loop = [{ from: 0, to: 4 }, { from: 20, to: 24 }, { from: 4, to: 0 }, { from: 24, to: 20 }];
  const run = (rule: 'none' | 'noReversal' | 'threefold', n: number) => Array.from({ length: n }, (_, i) => loop[i % 4]).reduce(play, newGame('X', rule));
  it('allows loops with no restriction', () => expect(run('none', 16).draw).toBe(false));
  it('draws on the third occurrence only', () => {
    expect(run('threefold', 9).draw).toBe(false);
    const s = run('threefold', 10);
    expect(s.draw).toBe(true);
    expect(() => play(s, loop[0])).toThrow();
  });
  it('blocks an immediate reversal, for people and the computer', () => {
    // X swaps past an adjacent O; O doing the same would swap them straight back.
    const board = make([3], [4]);
    const s = play({ ...newGame('X', 'noReversal'), board, seen: [key(board, 'X')] }, { from: 3, to: 4 });
    const swap = { from: 3, to: 4 };
    expect(() => play(s, swap)).toThrow();
    expect(() => play({ ...s, rule: 'none' }, swap)).not.toThrow();
    const ban = JSON.stringify(swap);
    expect(legalMoves(s.board, s.turn, s.rule, s.seen).map(m => JSON.stringify(m))).not.toContain(ban);
    for (const level of ['easy', 'medium', 'hard'] as const)
      expect(JSON.stringify(chooseMove(s.board, s.turn, level, 200, () => 0, s.rule, s.seen))).not.toBe(ban);
  });
});
describe('ai', () => {
  const after = (b: Cell[], level: 'medium' | 'hard') => shift(b, chooseMove(b, 'X', level, 300), 'X');
  for (const level of ['medium', 'hard'] as const) {
    it(`${level} takes a win`, () => expect(judge(after(make([0, 1, 2, 3]), level), 'X').winner).toBe('X'));
    it(`${level} blocks a threat`, () => {
      const b = after(make([], [0, 1, 2, 3]), level);
      expect(legalMoves(b, 'O').some(m => judge(shift(b, m, 'O'), 'O').winner === 'O')).toBe(false);
    });
  }
  it('easy is legal', () => expect(legalMoves(make([], [0]), 'X')).toContainEqual(chooseMove(make([], [0]), 'X', 'easy', 0, () => 0)));
});
