import { logger } from "./logger.js";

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
    logger.info("Set Access Token from getClientAccessToken");
    return data.access_token;
  }

  setAccessToken(token: string, expiresIn: number, tokenType: string): void {
    logger.info("Set token from redirect");
    this.clientAccessToken = token;
    this.expirationTime = Date.now() + (expiresIn * 1000);
    this.tokenType = tokenType;
  }

  async refreshClientAccessToken(): Promise<void> {
    if (this.expirationTime && Date.now() >= this.expirationTime) {
      await this.getClientAccessToken();
      logger.info(`expiration time: ${this.expirationTime}, now: ${Date.now()}`);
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
      logger.info("Logging in as anonymous user");
      return {
        username: 'justinfan42',
        password: 'THIS_PASSWORD_IS_VERY_SECURE_AND_REAL'
      };
    } 
    // Otherwise, login as the client or the bot
    else {
      logger.info("Logging in as bot or client with access token");
      return {
        username: this.clientUsername,
        password: this.clientAccessToken
      };
    }
  }
}
