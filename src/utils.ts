import { subscribe } from "node:diagnostics_channel";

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
