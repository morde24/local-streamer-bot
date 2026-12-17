# local-streamer-bot

A local streamer bot server written in TypeScript (JavaScript files also work). It serves a browser source for OBS and talks to it over WebSocket.

## Setup

```sh
npm install
npm start      # run the server
npm run dev    # run with auto-restart on file changes
```

Other scripts: `npm run typecheck`, `npm run build`.

The server listens on `http://localhost:3000` (override with the `PORT` environment variable).

## OBS browser source

In OBS, add a **Browser** source and set the URL to:

```
http://localhost:3000/overlay.html
```

The overlay connects to the server's WebSocket at `/ws`.

## Layout

- `src/server.ts` — Express static server + WebSocket server
- `public/` — files served to OBS (overlay pages)
