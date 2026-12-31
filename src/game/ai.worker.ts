import { chooseMove } from './ai';
onmessage = e => { const { board, mark, level } = e.data; postMessage(chooseMove(board, mark, level)); };
