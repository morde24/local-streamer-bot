import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import express from "express";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

const app = express();
app.use(express.static(publicDir));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (socket) => {
  console.log(`[ws] client connected (${wss.clients.size} total)`);
  socket.send(JSON.stringify({ type: "hello", message: "Connected to local-streamer-bot" }));

  socket.on("message", (data) => {
    console.log("[ws] received:", data.toString());
  });
  socket.on("close", () => {
    console.log(`[ws] client disconnected (${wss.clients.size} total)`);
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`OBS browser source URL: http://localhost:${PORT}/overlay.html`);
});
