import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import express from "express";
import { WebSocketServer } from "ws";
import { loadEnvFile } from "node:process";
import * as chats_secret_folder from "./chats_secret_folder.js";
import { TwitchAuth } from "./classes/twitchAuth.js";
import { CommandRegistry } from "./classes/commandRegistry.js";
import { error } from "node:console";

loadEnvFile(".env");

// Throw some errors here if we are missing ENV variables that are required for the bot to work
if (!process.env.CHANNEL_NAME) {
  throw new Error("Missing required environment variable: CHANNEL_NAME");
}



const PORT = Number(process.env.PORT) || 3001;
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");





const twitchAuth = new TwitchAuth(
  process.env.BOT_CLIENT_ID || "", 
  process.env.BOT_CLIENT_SECRET || "", 
  process.env.CHANNEL_NAME, 
  process.env.BOT_USERNAME || ""
);

//Startup command registry
const commandRegistry = await CommandRegistry.deserialize();


const app = express();
app.use(express.static(publicDir));

const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });



//handle a server side exception gracefully
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception on the server side: ', error);
  process.exitCode = 1;
  wss.clients.forEach((client) =>{
    client.close(1011, 'Server error'); 
  });
});

//handle an individual client connection error gracefully
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection:', reason);
    process.exitCode = 1;
});


// Graceful shutdown handler
function shutdown(signal: NodeJS.Signals): void{
  console.log(`Received ${signal}, closing connections gracefully`);
  commandRegistry.storeCommands();

  wss.clients.forEach((client) => {
      // Send close frame with reason
      client.close(1001, 'Server shutting down');
  });

  // Give clients time to receive close frame
  setTimeout(() => {
      process.exit(0);
  }, 5000);

  console.log("Finished smooth shutdown process, thank you for waiting");
}


process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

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

app.get("/twitch-redirect", (req, res) => {
  console.log("[twitch-redirect] received request:", req.query);
  twitchAuth.setAccessToken(req.query.refresh_token as string, parseInt(req.query.expires_in as string), req.query.token_type as string);
  res.send("Received Twitch redirect request. You can close this window.");
});

server.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`OBS browser source URL: http://localhost:${PORT}/overlay.html`);
  await twitchAuth.getClientAccessToken();
  twitchAuth.amIAnonymous() ? console.log("Bot is running as anonymous user") : console.log("Bot is running with access token");
  chats_secret_folder.connectToTwitchChat(twitchAuth, commandRegistry);
});