import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import express from "express";
import { WebSocketServer } from "ws";
import { loadEnvFile } from "node:process";
import * as chats_secret_folder from "./chats_secret_folder.js";
import { Router } from "express";

loadEnvFile(".env");
export class TwitchAuth {
  //TODO refresh token is a bit jank, we dont have the initializer right now
  channelUsername: string;
  clientUsername: string;
  clientId: string;
  clientSecret: string;
  clientRefreshToken: string;
  clientAccessToken: string | null;
  expirationTime: number | null;
  tokenType: string | null;

  constructor(clientId: string, clientSecret: string, channelUsername: string, botUsername?: string) {
    if (!process.env.BOT_REFRESH_TOKEN) {
      throw new Error("Missing required environment variable: BOT_REFRESH_TOKEN");
    }

    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.channelUsername = channelUsername;
    this.clientUsername = botUsername? botUsername : channelUsername;
    this.clientAccessToken = null;
    this.clientRefreshToken = process.env.BOT_REFRESH_TOKEN;
    this.expirationTime = null;
    this.tokenType = null;
  }

  async getClientAccessToken(): Promise<string> {
    if (this.clientAccessToken && this.expirationTime && Date.now() < this.expirationTime) {
      return this.clientAccessToken;
    }

    if (!this.clientRefreshToken || !this.clientId || !this.clientSecret) {
      throw new Error("Missing required credentials for token refresh");
    }

    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: this.clientRefreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });
    if (!response.ok) {
      throw new Error(`Token refresh failed: ${response.status} ${await response.text()}`);
    }

    const data = await response.json();
    this.setAccessToken(data.access_token, data.expires_in, data.token_type);
    console.log("Set Access Token from getClientAccessToken");
    return data.access_token;
  }

  setAccessToken(token: string, expiresIn: number, tokenType: string): void {
    console.log("Set token from redirect");
    this.clientAccessToken = token;
    this.expirationTime = Date.now() + (expiresIn * 1000);
    this.tokenType = tokenType;
  }

  async refreshClientAccessToken(): Promise<void> {
    if (this.expirationTime && Date.now() >= this.expirationTime) {
      await this.getClientAccessToken();
      console.log(this.expirationTime, Date.now());
    }
  }

  amIAnonymous(): boolean {
    if (this.clientUsername && this.clientId && this.clientSecret) {
      return false;
    }
    return true;
  }

  async getIdentity(): Promise<{ username: string; password: string; }> {
    await this.refreshClientAccessToken();
    if (this.amIAnonymous() || !this.clientAccessToken) {
      //Login as anonymous user if no access token is available
      console.log("Logging in as anonymous user");
      return {
        username: 'justinfan42',
        password: 'THIS_PASSWORD_IS_VERY_SECURE_AND_REAL'
      };
    } 
    // Otherwise, login as the client or the bot
    else {
      console.log("Logging in as bot or client with access token");
      return {
        username: this.clientUsername,
        password: this.clientAccessToken
      };
    }
  }
}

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
  chats_secret_folder.connectToTwitchChat(twitchAuth);
});
