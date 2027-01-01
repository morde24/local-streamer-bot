/*
  Here is a skeleton for potentially handling other ChatBadge types later, right now we only care about the actual level of the badge, and we only have a few we care about
*/

import { BadgeError } from "./Errors/BadgeError.js";

export function makeChatBadges(rawBadges: string): Array<ChatBadge>{
  if (rawBadges === null || rawBadges.trim().length === 0){
    return [];
  }
  const badges = rawBadges.trim().split(",");
  if (badges === undefined){
    throw new BadgeError(`no text to parse for badges${rawBadges}`);
  }
  var badge;
  var badgeArray = []
  for (badge of badges){
    var [name, version] = badge.split("/");
    if (name == undefined || version == undefined){
      throw new BadgeError(`Error parsing badge ${badge}, couldnt get a name and a version`);
    }
    try {
      badgeArray.push(new ChatBadge(name, Number(version)));
    } catch(error){
      throw new BadgeError(`version given in ${badge} was not a number`)
    } 
  }
  return badgeArray;
}

export function getHighestRestrictedLevel(badges:Array<ChatBadge>): RestrictedLevel{
  badges.sort((a,b) => {
    if (a.getRestrictedLevel() === b.getRestrictedLevel())
      return 0;
    if (a.getRestrictedLevel() > b.getRestrictedLevel())
      return -1;
    else 
      return 1;
  });
  var highestBadge = badges.at(0);
  if (highestBadge === undefined)
    return RestrictedLevel.Chatter;
  return highestBadge.getRestrictedLevel();
}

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

interface ChatBadgeInterface{
  name: string,
  version: number,
  restrictedLevel: RestrictedLevel
}

export const userTagToRestrictionLevelMap: ReadonlyMap<string, RestrictedLevel> = new Map([
  ["chatter", RestrictedLevel.Chatter],
  ["subscriber", RestrictedLevel.Subscriber],
  ["vip", RestrictedLevel.VIP],
  ["moderator", RestrictedLevel.Moderator],
  ["headmoderator", RestrictedLevel.HeadModerator],
  ["broadcaster", RestrictedLevel.Broadcaster],
]);


export class ChatBadge implements ChatBadgeInterface{
  name: string;
  version: number;
  restrictedLevel: RestrictedLevel;
  constructor(name: string, version: number){
    this.name = name;
    this.version = version;
    this.restrictedLevel = userTagToRestrictionLevelMap.get(name) ?? RestrictedLevel.Chatter;
  }

  getName(): string {
    return this.name;
  }

  getVersion(): number{
    return this.version
  }

  getRestrictedLevel(): RestrictedLevel {
    return this.restrictedLevel;
  }
}

