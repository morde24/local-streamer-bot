import { json } from "node:stream/consumers";
import { atomicFileOverwriting, getRandomNumber,RestrictedLevel, userTagToRestrictionLevelMap } from "../utils.js";
import { CommandError } from "./Errors/CommandError.js";
import * as path from 'path';
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { error } from "node:console";



//set regex in here, so that it isnt recreated with each command
/* 
    only parts we need to parse out of rawContents are
      <@random_user>   @${randomChatter}
      <@calling_user>  @${tags['display-name']
      <@random_number> getRandomNumber()
*/

const randomUserRegex = /@random_user\b/g;
const randomUserReplacement = "@${randomChatter}";
const callingUserRegex = /@calling_user/g;
const callingUserReplacement = "@${tags['display-name']";
const randomNumberRegex = /@random_number\b/g;
const randomNumberReplacement = "${getRandomNumber()}";
const userRequestTypeRegex = /^(!\S+)\s*(.*)$/s;
const portionSplitRegex = /<[^>]*>/g;
const portionInsidesRegex = /^<@(\S+) ([^>]*)>$/

enum UserRequestType {
  Addition = 0,
  Modification = 1,
  Deletion = 2 
}

enum CommandPortions {
  Title = 0,
  Rarity = 1,
  RestrictionLevel = 2,
  Delay = 3,
  Content = 4,
  Variant_Number = 5
}

export const COMMAND_ALIASES: ReadonlyMap<string, UserRequestType> = new Map([
  ["!addcomm", UserRequestType.Addition],
  ["!addcommand", UserRequestType.Addition],
  ["!editcomm", UserRequestType.Modification],
  ["!delcom", UserRequestType.Deletion],
  ["!deletecommand", UserRequestType.Deletion],
]);

export const constantReplacementMap:ReadonlyMap<string, string> = new Map([

])

export interface PlaceholderContext {
  readonly callingUser: string;
  readonly randomChatter: string;
  readonly randomNumber: () => number;
}
const PLACEHOLDERS: Readonly<Record<string, (ctx: PlaceholderContext) => string>> = {
  "@random_user": (ctx) => `@${ctx.randomChatter}`,
  "@calling_user": (ctx) => `@${ctx.callingUser}`,
  "@random_number": (ctx) => String(ctx.randomNumber()),
};

const PLACEHOLDER_PATTERN = new RegExp(`(${Object.keys(PLACEHOLDERS).join("|")})\\b`, "g");

const PORTION_ALIASES: ReadonlyMap<string, CommandPortions> = new Map([
  ["title", CommandPortions.Title],
  ["rarity", CommandPortions.Rarity],
  ["restrictionLevel", CommandPortions.RestrictionLevel],
  ["delay", CommandPortions.Delay],
  ["content", CommandPortions.Content],
  ["variant_num", CommandPortions.Variant_Number],
])

export function parseTitle(userInput: string): [string, string] {
  const titleMatch = userInput.trim().match(userRequestTypeRegex);
  if (!titleMatch){
    throw new CommandError(`${userInput} is not a title`);
  }
  const [, title, leftovers] = titleMatch;
  return [title, leftovers];
}



export class CommandRegistry {
  private commands: Map<string, Map<number, Command>>;

  constructor() {
    this.commands = new Map<string, Map<number, Command>>();
  }

  inCommandRegistry(title: string, variant_num: number | null) {
    if (!variant_num){
      return (this.commands.has(title));
    } else {
      return (this.getVariantList(title).has(variant_num));
    }
  }
  
  getVariantList(title: string): Map<number, Command>{
    const variant_list = this.commands.get(title);
    if (variant_list === undefined || variant_list.size === 0){
      throw new CommandError(`There is no command with the name ${title}`);
    } else {
      return variant_list;
    }
  }

  /*
    Returns the asked for command that matches the following logic:
      if a command exists with the title and variant_number, then it will be returned
      if you pass a variant_num then there must be a match or an error will be thrown
      if no variant_num is passed, the size must be 1 to receive a command otherwise an error will be thrown
    
    @returns: command with title and variant number to match, or only command with the title, if one command created and no variant number
    @throws: CommandError
  */
  getCommand(title:string, variant_num: number | null):Command {
    const variant_list = this.getVariantList(title);
    if (variant_num == null || variant_num == undefined && variant_list.size == 1){
      const result = variant_list.values().next().value;
      if (result == undefined){
        throw new CommandError(`An undefined value made it into the variant list somehow`);
      } 
      return result;
    } else {
      const result = variant_list.get(variant_num);
      if (result == undefined){
        throw new CommandError(`There is no command with name ${title} and variant ${variant_num}`);
      } 
      return result;
    }
  }

  //Need to parse input into separate portions, then each portion
  parseUserInput(requestType:UserRequestType, userInput: string): string  {
    //the first portion is always the title 
    const titleMatch = userInput.trim().match(portionSplitRegex);
    if (!titleMatch){
      throw new CommandError(`No title was included in ${userInput}`); // the first portion after the request type must always be the title
    }
    if (titleMatch.length === 3){
      throw new CommandError(`There were extra bits in the command that we werent expecting: ${titleMatch[0]}`);
    }
    const [titlePortion, titleRemainder] = titleMatch;
    // split titlePortion into title and variant num
    const titlePortionArray = titlePortion.substring(1, titlePortion.length - 1).split(" ");
    const title = titlePortionArray[0];
    var variant_num = null;
    if (titlePortionArray.length === 2){
      variant_num = Number(titlePortionArray[1]);
    } else if (titlePortionArray.length > 2){
      throw new CommandError(`There was an error with your command the entire command was: \n ${userInput} 
        the specific problem was with ${titlePortion}, it contained more than the allowed 2 parts of title and variant_num`);
    }

    switch(requestType){
      case UserRequestType.Addition:
        return this.addCommand(title, variant_num, titleRemainder);
      case UserRequestType.Deletion:
        return this.deleteCommand(title, variant_num);
      case UserRequestType.Modification:
        return this.modifyCommand(title, variant_num, titleRemainder);
      default:
        throw new CommandError(`There was an error with your command the entire command was: \n ${userInput}, it did not conform to one of the Request Types `)
    }
      
  }


  parseInputPortion(inputPortions: string): [CommandPortions, string, string]{
    const portionMatch = inputPortions.trim().match(portionSplitRegex);
    if (!portionMatch){
      throw new CommandError(`Unable to parse a portion out of ${inputPortions}`);
    }
    var [portion, rest] = portionMatch;
    if (!portion){
      throw new CommandError(`Unable to parse a portion out of ${inputPortions}`);
    }

    const portionPartsMatch = portion.trim().match(portionInsidesRegex);
    if (!portionPartsMatch){
      throw new CommandError(`Unable to parse Command Portion Contents out of ${portion}`);
    }

    const [, portionName, portionString] = portionPartsMatch;  
    const portionType = PORTION_ALIASES.get(portionName);
    //check for nulls
    if (portionType === null || portionType === undefined){
      throw new CommandError(`Command Portion Type was null or undefined: portion: ${portion}. 
        full portion ${inputPortions}`);
    }
    if (portionString === null || portionString === undefined){
      throw new CommandError(`Command Portion string was null or undefined: portion: ${portion}. 
        full portion ${inputPortions}`);
    }
    return [portionType, portionString, rest];
  }



  addCommand(title: string, variant_num: number | null, portions: string): string{
    var command;
    var variantList;
    var rawContents = null;
    var delay = null;
    var restrictedLevel = null;
    var rarity = null;

    //get variant list
    try {
      variantList = this.getVariantList(title);
    } catch(Exception){
      variantList = new Map<number, Command>;
      this.commands.set(title, variantList);
    }
    //setup variant_num and command
    if (variant_num != null && variantList.has(variant_num)){
      throw new CommandError(`The variant_num ${variant_num} already exists for the command ${title}`);
    } else if (variant_num == null){
      variant_num = 0
      while (variantList.has(variant_num) && variant_num <= 1000){
        variant_num++;
      }
    }

    var hasNextPortion = true;
    while (hasNextPortion){
      var [portionType, portionContents, rest] = this.parseInputPortion(portions);

      switch(portionType){
        case CommandPortions.Delay:
          try {
            delay = Number(portionContents);
          } catch (Exception){
            throw new CommandError(`A delay was asked for but it was not given as a number ${portionContents}`);
          }
          break;
        case CommandPortions.Content:
          if (portionContents === null || portionContents == undefined){
            throw new CommandError(`the raw contents of the given command were empty ${rawContents}`);
          }
          rawContents = portionContents;
          break;
        case CommandPortions.Rarity:
          try {
            rarity = Number(portionContents);
          } catch (Exception){
            throw new CommandError(`A rarity was asked for but it was not given as a number ${portionContents}`);
          }
          break;
        case CommandPortions.RestrictionLevel:
          restrictedLevel = userTagToRestrictionLevelMap.get(portionContents);
          if (restrictedLevel === undefined){
            throw new CommandError(`a restriction level was asked for that does not exist ${portionContents}`);
          }
          break;
        default:
          throw new CommandError(`Either you made a mistake with your portion entering, or morde made a dumb dumb \n
            ${portionType} : ${portionContents}`);
      }
      if (rest === undefined || rest === null || rest.trim() === ''){
        hasNextPortion = false;
      } else {
        portions = rest;
      }
    }

    if (rawContents === null){
      throw new CommandError(`You must include the contents of a command when creating a command`);
    }

    command = new Command(
      title,
      rawContents,
      rarity,
      delay? delay : null,
      null,
      null,
      restrictedLevel,
      variant_num
    )

    variantList.set(variant_num, command);

    return `Succesfully added ${title} as variant number ${variant_num}`;
  }

  modifyCommand(title: string, variant_num: number | null, portions: string): string {
    const command = this.getCommand(title,variant_num);
    var hasNextPortion = true;
    var counter = 0;
    while (hasNextPortion){
      var rest = this.modifyCommandByPortion(command, portions);
      counter++;
      if (rest === undefined || rest === null || rest.trim() === ''){
        hasNextPortion = false;
      } else {
        portions = rest;
      }
    }
    if (variant_num == null){
      return `${title} has been modified by ${counter} portions`;
    }
    return `${title} ${variant_num} has been modified by ${counter} portions`;
  }

  modifyCommandByPortion(command:Command, portions: string): string{
    var [portionType, portionContents, rest] = this.parseInputPortion(portions);
      switch(portionType){
        case CommandPortions.Delay:
          try {
            const delay = Number(portionContents);
            command.changeDelay(delay);
          } catch (Exception){
            throw new CommandError(`A delay was asked for but it was not given as a number ${portionContents}`);
          }
          break;
        case CommandPortions.Content:
          if (portionContents === null || portionContents == undefined){
            throw new CommandError(`the raw contents of the given command were empty ${rawContents}`);
          }
          command.modifyCommandContents(portionContents);
          break;
        case CommandPortions.Rarity:
          try {
            const rarity = Number(portionContents);
            command.changeRarity(rarity);
          } catch (Exception){
            throw new CommandError(`A rarity was asked for but it was not given as a number ${portionContents}`);
          }
          break;
        case CommandPortions.RestrictionLevel:
          const restrictedLevel = userTagToRestrictionLevelMap.get(portionContents);
          if (restrictedLevel === undefined){
            throw new CommandError(`a restriction level was asked for that does not exist ${portionContents}`);
          }
          command.changeRestrictedLevel(restrictedLevel);
          break;
        default:
          throw new CommandError(`Either you made a mistake with your portion entering, or morde made a dumb dumb \n
            ${portionType} : ${portionContents}`);
      }
    return rest;
  }
  
  deleteCommand(title: string, variant_num: number | null): string {
    const variant_list = this.getVariantList(title);    
    if (variant_list.size === 1 && variant_num == null){
      this.commands.delete(title);
      return `No more commands remain with the name ${title}`;
    } else {
      if (variant_num && variant_list.has(variant_num)){
        variant_list.delete(variant_num);
      return `Deleted variant number ${variant_num} from command ${title}`;
      } else {
        throw new CommandError(`There was an error with your command to delete ${title} delete was routed to a list of variants but no variant of that variant number (${variant_num}) was found`);
      }
      
    }
  }

  

  storeCommands() {
    const filePath = path.join(process.cwd(), process.env.DATA_DIR_LOCATION ?? "data", "/commandDB.json");
    var variantLists = this.commands.values(); //alphabetically sorted array
    var list;
    var contents = {Commands: [] as Command[]};
    for (list of variantLists){
      list.forEach((command) => {contents.Commands.push(command)}); //add in every command to the command array
    }
    atomicFileOverwriting(filePath, JSON.stringify(contents));
  }

  registerCommandFromDeserialization(command: CommandData){
    const newCommand = Command.deserialize(command);
    var variant_list;
    try {
      variant_list = this.getVariantList(newCommand.commandName);
    } catch (error){
      if (!(error instanceof CommandError)){
        console.error(error);
      } else {
        variant_list = new Map<number, Command>;
        this.commands.set(newCommand.commandName, variant_list);
      }
    }
    variant_list?.set(newCommand.variant_num, newCommand);
  }


  static async deserialize(): Promise<CommandRegistry> {
    const folderPath = path.join(process.cwd(), process.env.DATA_DIR_LOCATION ?? "data");
    const filePath =  path.join(folderPath, "/commandDB.json");
    const commandRegisty = new CommandRegistry();
    var jsonContents;
    if (!existsSync(folderPath)){
      mkdirSync(folderPath,{recursive : false}); //recursiveSync is an option, but I am wary of just running through and throwing folders everywhere
    }
    if (!existsSync(filePath)){
      writeFileSync(filePath,"");
      return commandRegisty;
    }
    try {
      const contents = await readFile(filePath, 'utf8');
      if (contents === null){
        throw new CommandError(`Failed to deserialize contents of file at ${filePath}`);
      }
      if (contents.trim() === ""){
         return commandRegisty; //empty file
      } else {
        jsonContents = JSON.parse(contents) as { Commands: CommandData[]};
      }
      
    } catch (error){
      console.error(error);
      throw new CommandError(`Error reading the contents of the file at ${filePath}`);
    }

    if (jsonContents === undefined){
      throw new CommandError(`Failed to properly unpack the file`)
    }
    var command;
    for (command of jsonContents.Commands){
      commandRegisty.registerCommandFromDeserialization(command);
    }

    return commandRegisty;
  }
}

interface CommandData {
  commandName: string;
  rarity: number | null;
  delay: number | null;
  lastUsedTime: number | null;
  rawContent: string;
  restricted: boolean | null;
  restrictedLevel: number | null;
  variant_num: number;
}

export class Command implements CommandData{
  commandName: string;
  rarity: number | null;
  delay: number | null;
  lastUsedTime: number | null;
  rawContent: string;
  restricted: boolean | null;
  restrictedLevel: number | null;
  variant_num: number;

  constructor(
    commandName: string, 
    rawContent: string, 
    rarity: number | null, 
    delay: number | null, 
    lastUsedTime: number | null,
    restricted: boolean | null , 
    restrictedLevel: number | null,
    variant_num: number
  ) {
    this.commandName = commandName;
    this.rarity = rarity;
    this.delay = delay? delay * 1000 : null; //move to ms so no more math
    this.rawContent = rawContent;
    this.restricted = restricted;
    this.restrictedLevel = restrictedLevel;
    this.lastUsedTime = lastUsedTime;
    this.variant_num = variant_num;
  }

  /* 
    only parts we need to parse out of rawContents are
      <@random_user>   @${randomChatter}
      <@calling_user>  @${tags['display-name']
      <@random_number> getRandomNumber()
  */
  executeCommand(ctx: PlaceholderContext): string | null { //TODO rename this
    if (this.useAndSetLastUsedTime()){
      return this.rawContent.replaceAll(PLACEHOLDER_PATTERN, (key) => PLACEHOLDERS[key](ctx));
    } else {
      return null;
    }
    
  }

  modifyCommandContents(rawContent: string){
    this.rawContent = rawContent;
  }

  /*
    sets the last used time as now if the command can be used

    @returns: true if can be used, false if cannot be used
  */
  useAndSetLastUsedTime(): boolean {
    if (this.delay === null){ // no delay set
      return true;
    } else if (this.lastUsedTime === null){ // never used
      this.lastUsedTime = Date.now()
      return true;
    } else {
      if (this.lastUsedTime + this.delay >= Date.now()){
        return true;
      }
      return false;
    }
  }
  //TODO probably should make htis move the command to a different variant list
  changeCommandName(newName: string){
    if (newName.trim().length > 0){
      this.commandName = newName;
    } else {
      throw new CommandError("We don't accept command names that are empty");
    }
  }

  changeRarity(newRarity: number){
    if(newRarity >= 0 && Number.isInteger(newRarity) ){
      if(newRarity === 0 ){
        this.rarity = null;
      } else {
        this.rarity = newRarity;
      }
    } else {
      throw new CommandError("Rarity must be a non-negative whole number");
    }
  }

  changeDelay(newDelay: number){
    if(newDelay >= 0 && Number.isInteger(newDelay) ){
      if(newDelay === 0 ){
        this.lastUsedTime = null;
        this.delay = null;
      } else {
        this.delay = newDelay;
      }
    } else {
      throw new CommandError("delay must be a non-negative whole number");
    }
  }
  
  changeRestrictedLevel(newRestrictedLevel: RestrictedLevel){
    this.restrictedLevel = newRestrictedLevel;
    if (this.restrictedLevel === RestrictedLevel.Chatter){
      this.restricted = false
    } else {
      this.restricted = true
    }
  }

  getVariantNum(){
    return this.variant_num;
  }

  getCommandName(){
    return this.commandName;
  }

  serialize():string{
    return JSON.stringify(this);
  }

  static deserialize(commandJson:CommandData): Command{
      return new Command(
      commandJson.commandName,
      commandJson.rawContent,
      commandJson.rarity,
      commandJson.delay,
      commandJson.lastUsedTime,
      commandJson.restricted,
      commandJson.restrictedLevel,
      commandJson.variant_num
    );
  }

  static compare(a: Command, b: Command): number{
      return a.commandName.localeCompare(b.commandName) || a.variant_num - b.variant_num;
  }
}