import { logger } from "./logger.js";

export class ChatterRegistry {
  private chatters: Set<string>;

  constructor() {
    this.chatters = new Set<string>();
  }

  addChatter(username: string) {
    this.chatters.add(username);
  }

  getRandomChatter(): string {
    const chattersArray = Array.from(this.chatters);
    if (chattersArray.length === 0) {
      logger.error("no chatters to receive");
    }
    const randomIndex = Math.floor(Math.random() * chattersArray.length);
    return chattersArray[randomIndex];
  }

  //TODO periodically gather all chatters from viewer list
}