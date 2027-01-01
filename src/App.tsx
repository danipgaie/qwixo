import { useEffect, useMemo, useState } from 'react';
import { Mark, Move, Rule, State, legalMoves, newGame, other, play, shift, square, undo } from './game/engine';
import type { Level } from './game/ai';

type Setup = { ai: boolean; human: Mark; first: Mark; level: Level; rule: Rule; names: Record<Mark, string> };
type Prefs = { sound: boolean; anim: boolean };

const RULES: Record<Rule, string> = {
  none: 'Any position may repeat.',
  noReversal: 'You can’t restore the board to how it was before your opponent’s last move.',
  threefold: 'The game is a draw when a position appears for the third time with the same player to move.',
};

function loadPrefs(): Prefs {
  try { return { sound: true, anim: true, ...JSON.parse(localStorage.getItem('quixo') ?? '{}') }; } catch { return { sound: true, anim: true }; }
}
let audio: AudioContext | undefined;
function beep(freq: number) {
  try {
    audio ??= new AudioContext(); void audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.16);
  } catch { /* sound is optional */ }
}

function Pick<T extends string>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (v: T) => void }) {
  return <fieldset><legend>{label}</legend>{options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => set(v)}>{t}</button>)}</fieldset>;
}

function Menu({ start }: { start: (s: Setup) => void }) {
  const [s, setS] = useState<Setup>({ ai: false, human: 'X', first: 'X', level: 'medium', rule: 'none', names: { X: '', O: '' } });
  const set = (p: Partial<Setup>) => setS({ ...s, ...p });
  const marks: [Mark, string][] = [['X', 'X'], ['O', 'O']];
  return <section className="panel">
    <Pick label="Opponent" value={s.ai ? 'ai' : 'two'} options={[['two', 'Two players'], ['ai', 'Computer']]} set={v => set({ ai: v === 'ai' })} />
    {s.ai ? <>
      <Pick label="You play" value={s.human} options={marks} set={human => set({ human })} />
      <Pick label="Difficulty" value={s.level} options={[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} set={level => set({ level })} />
    </> : marks.map(([m]) => <label key={m}>Player {m}<input maxLength={16} value={s.names[m]} placeholder={`Player ${m}`} onChange={e => set({ names: { ...s.names, [m]: e.target.value } })} /></label>)}
    <Pick label="Moves first" value={s.first} options={marks} set={first => set({ first })} />
    <Pick label="Repeated positions" value={s.rule} options={[['none', 'No restriction'], ['noReversal', 'No immediate reversal'], ['threefold', 'Threefold draw']]} set={rule => set({ rule })} />
    <p>{RULES[s.rule]}</p>
    <button className="primary" onClick={() => start(s)}>Start game</button>
  </section>;
}

function Game({ setup, prefs, leave }: { setup: Setup; prefs: Prefs; leave: () => void }) {
  const [states, setStates] = useState<State[]>([newGame(setup.first, setup.rule)]);
  const [sel, setSel] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [wins, setWins] = useState({ X: 0, O: 0 });
  const s = states[states.length - 1];
  const over = !!s.winner || s.draw;
  const moves = over ? [] : legalMoves(s.board, s.turn, s.rule, s.seen);
  const thinking = setup.ai && !over && s.turn !== setup.human;
  const name = (m: Mark) => (setup.ai ? (m === setup.human ? 'You' : 'Computer') : setup.names[m].trim() || `Player ${m}`);
  const ids = useMemo(() => s.history.reduce((a, m) => shift(a, m), [...Array(25).keys()]), [s]);
  const targets = sel === null ? [] : moves.filter(m => m.from === sel);

  const commit = (m: Move) => {
    const next = play(s, m);
    setStates([...states, next]); setSel(null); setNote('');
    if (next.winner) setWins(w => ({ ...w, [next.winner!]: w[next.winner!] + 1 }));
    if (prefs.sound) beep(next.winner ? 660 : 220);
  };

  useEffect(() => {
    if (!thinking) return;
    const worker = new Worker(new URL('./game/ai.worker.ts', import.meta.url), { type: 'module' });
    let timer = 0;
    const began = Date.now();
    worker.onmessage = e => { timer = window.setTimeout(() => commit(e.data), Math.max(0, 600 - (Date.now() - began))); };
    worker.onerror = () => setNote('The computer could not load. Reload the page.');
    worker.postMessage({ board: s.board, mark: s.turn, level: setup.level, rule: s.rule, seen: s.seen });
    return () => { worker.terminate(); clearTimeout(timer); };
  }, [s]);

  const tap = (i: number) => {
    if (thinking || over) return;
    const move = targets.find(m => m.to === i);
    if (move) return commit(move);
    if (moves.some(m => m.from === i)) { setSel(sel === i ? null : i); setNote(''); return; }
    const usual = legalMoves(s.board, s.turn);
    const blocked = usual.some(m => m.from === i) || usual.some(m => m.from === sel && m.to === i);
    setNote(blocked ? 'That would reverse your opponent’s last move.' : s.board[i] === other(s.turn) ? 'That cube belongs to your opponent.' : 'Pick a cube on the outer edge.');
    if (prefs.sound) beep(110);
  };
  const arrow = (to: number) => Math.floor(to / 5) === Math.floor(sel! / 5) ? (to % 5 === 0 ? '→' : '←') : (to < 5 ? '↓' : '↑');
  const back = undo(states, setup.ai ? setup.human : undefined);
  const undoable = back.length < states.length && !thinking;
  const ongoing = s.history.length > 0 && !over;
  const restart = () => { if (!ongoing || confirm('Restart this game?')) { setStates([newGame(setup.first, setup.rule)]); setSel(null); setNote(''); } };
  const status = s.draw ? 'Draw by threefold repetition' : s.winner ? (name(s.winner) === 'You' ? 'You win!' : `${name(s.winner)} wins`) : thinking ? 'Computer is thinking' : `${name(s.turn)} to move (${s.turn})`;

  return <section className="game">
    <p className="score">{(['X', 'O'] as Mark[]).map(m => <span key={m} className={!over && s.turn === m ? 'on' : ''}>{name(m)} ({m}) <b>{wins[m]}</b></span>)}</p>
    {setup.ai && <p>Playing the computer on {setup.level}</p>}
    {s.rule !== 'none' && <p>{RULES[s.rule]}</p>}
    <h2 role="status" className={thinking ? 'thinking' : ''}>{status}</h2>
    <div className="board">
      {ids.map((id, i) => ({ id, i })).sort((a, b) => a.id - b.id).map(({ id, i }) => {
        const t = targets.find(m => m.to === i);
        const legal = !thinking && moves.some(m => m.from === i);
        return <button key={id} onClick={() => tap(i)} style={{ left: `${(i % 5) * 20}%`, top: `${Math.floor(i / 5) * 20}%` }}
          className={['cube', s.board[i], legal && 'legal', sel === i && 'sel', t && 'target', s.line.includes(i) && 'win'].filter(Boolean).join(' ')}
          aria-label={`${square(i)} ${s.board[i] || 'blank'}${t ? ', insert here' : ''}`}>
          <span>{s.board[i] === 'X' ? '✕' : s.board[i] === 'O' ? '◯' : ''}</span>{t && <em>{arrow(i)}</em>}
        </button>;
      })}
    </div>
    <p className="note" aria-live="polite">{note || (sel !== null ? 'Tap an arrow to push the cube in.' : ' ')}</p>
    <nav>
      <button disabled={!undoable} onClick={() => { if (s.winner) setWins(w => ({ ...w, [s.winner!]: w[s.winner!] - 1 })); setStates(back); setSel(null); }}>Undo</button>
      <button onClick={restart}>{over ? 'New game' : 'Restart'}</button>
      <button onClick={() => { if (!ongoing || confirm('Leave this game? Progress and score will be lost.')) leave(); }}>Main menu</button>
    </nav>
    <details><summary>Moves: {s.history.length}</summary><ol>{s.history.map((m, i) => <li key={i}>{states[i].turn}: {square(m.from)} to {square(m.to)}</li>)}</ol></details>
  </section>;
}

export default function App() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [prefs, setPrefs] = useState(loadPrefs);
  const toggle = (k: keyof Prefs) => {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    try { localStorage.setItem('quixo', JSON.stringify(next)); } catch { /* private mode */ }
  };
  return <main className={prefs.anim ? '' : 'still'}>
    <h1>Quixo</h1>
    {setup ? <Game setup={setup} prefs={prefs} leave={() => setSetup(null)} /> : <Menu start={setSetup} />}
    <details><summary>Rules</summary><p>On your turn, take a blank cube or one of yours from the outer edge. It gets your symbol. Push it back into the same row or column from another end; you can’t put it back where it was. Make five in a row, column or diagonal to win. If your move completes your opponent’s line, you lose, even if you also complete yours. Optional rules for repeated positions are chosen before each game.</p></details>
    <details><summary>Settings</summary>{(['sound', 'anim'] as const).map(k => <label key={k} className="check"><input type="checkbox" checked={prefs[k]} onChange={() => toggle(k)} />{k === 'sound' ? 'Sound effects' : 'Animations'}</label>)}</details>
  </main>;
}
