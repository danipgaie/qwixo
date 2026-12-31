import { describe, expect, it } from 'vitest';
import { ALL_MOVES, Cell, LINES, judge, legalMoves, newGame, play, shift, square, undo } from './engine';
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
