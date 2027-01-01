# Quixo

## Run locally (Node 22+)
    npm ci
    npm run dev      # open the printed URL
    npm test
    npm run build && npm run preview

## Deploy to GitHub Pages
1. Create an empty repository on GitHub.
2. In this folder:

       git init -b main
       git add . && git commit -m "Quixo"
       git remote add origin https://github.com/USERNAME/REPOSITORY.git
       git push -u origin main

3. On GitHub open Settings → Pages and set Source to **GitHub Actions**.
4. Open Actions → Deploy → Run workflow (the first automatic run may fail if step 3 wasn't done yet).
5. Play at https://USERNAME.github.io/REPOSITORY/

Asset paths are relative, so any repository name works. To force a base path: `BASE_PATH=/REPOSITORY/ npm run build`. There is no client-side routing, so no 404 fallback is needed.

## Design
`src/game` holds pure rules (`engine.ts`), the AI (`ai.ts`, run in a Web Worker) and tests. `src/App.tsx` is the interface.

## Repetition options (chosen before a game)
- No restriction.
- No immediate reversal: you can't restore the board as it was before your opponent's last move. Longer loops remain possible.
- Threefold repetition: draw when the same board, with the same player to move, appears three times.

## Rule interpretation
If one move completes lines for both players, the player who made the move loses.
