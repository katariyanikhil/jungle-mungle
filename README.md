# Jungle Mungle

## Run on your computer
1. Install Node.js 18 or newer.
2. In this folder: `npm install`, then `npm start`.
3. Open http://localhost:3000 in two browser windows.

## Put it online (Render)
1. Upload these files to a new GitHub repository.
2. On Render choose New > Web Service and connect the repository.
3. Build command: `npm install`. Start command: `npm start`.
4. Share the address Render gives you.

## Soft launch limits
- The host's device runs the game. If the host leaves, the next player takes over.
- A player who leaves or disconnects is removed and cannot rejoin.
- Meant for friends: game data, including hidden traps, is readable by a technical player.
- Run one server instance only, as parties are held in memory.
