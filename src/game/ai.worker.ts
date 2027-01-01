import { chooseMove } from './ai';
onmessage = e => { const { board, mark, level, rule, seen } = e.data; postMessage(chooseMove(board, mark, level, undefined, undefined, rule, seen)); };
