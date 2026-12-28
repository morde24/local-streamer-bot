import { subscribe } from "node:diagnostics_channel";
import { closeSync, fsyncSync, openSync, renameSync, writeSync } from "node:fs";
import path from "node:path";

export enum RestrictedLevel {
  Chatter = 0,
  Subscriber = 1,
  //room for multiple tiers of subs
  VIP = 5,
  Moderator = 6,
  //room for other things?
  HeadModerator = 8,
  Broadcaster = 10
}

export const userTagToRestrictionLevelMap: ReadonlyMap<string, RestrictedLevel> = new Map([
  ["Chatter", RestrictedLevel.Chatter],
  ["Subscriber", RestrictedLevel.Subscriber],
  ["VIP", RestrictedLevel.VIP],
  ["Moderator", RestrictedLevel.Moderator],
  ["HeadModerator", RestrictedLevel.HeadModerator],
  ["Broadcaster", RestrictedLevel.Broadcaster],
]);


export function getRandomNumber():number {
  return Math.floor(Math.random() * 100)
}

export function atomicFileOverwriting(filePath: string, contents: string){
  const tempPath = `${filePath}.tmp`;
      const fd = openSync(tempPath, "w");
      try{
        writeSync(fd, contents);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
      renameSync(tempPath, filePath);
}
