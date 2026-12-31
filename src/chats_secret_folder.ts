import irc from 'tmi.js';
import { ChatterRegistry } from './classes/chatterRegistry.js';
import { TwitchAuth } from './classes/twitchAuth.js';
import { COMMAND_ALIASES, CommandRegistry, parseTitle, PlaceholderContext } from './classes/commandRegistry.js'
import { exit, title } from 'node:process';
import { CommandError } from './classes/Errors/CommandError.js';
import { getRandomNumber } from './utils.js';
import { getHighestRestrictedLevel, makeChatBadges } from './classes/chatBadges.js';
import { raw } from 'express';


export async function connectToTwitchChat(twitchAuth: TwitchAuth, commandRegistry: CommandRegistry) {
  const chatterRegistry = new ChatterRegistry();
  await twitchAuth.refreshClientAccessToken();

  // TODO: add a way for the bot to connect using credentials from the .env file
  // right now, the bot connects as an anonymous user with the username 'justinfan42' and the password 'THIS_PASSWORD_IS_VERY_SECURE_AND_REAL
  var options = {
    options: { debug: true },
    connection: {
      reconnect: true,
      random: 'chat'
    },
    identity: await twitchAuth.getIdentity(),
    channels: [process.env.CHANNEL_NAME]
  };

  const client = new irc.client(options);

  client.on('connected', function(address:string, port:number) {
    console.log(`Connected to ${address}:${port}`);
  });


  client.on('message', function(channel:string, tags:any, message:string, self:boolean) {
    chatterRegistry.addChatter(tags['display-name']);
    //console.log(`[${channel}] ${tags['display-name']}: ${message}`);
  });

  client.on('message', function(channel:string, tags:any, message:string, self:boolean) {
    if (message === "serialize"){
      commandRegistry.storeCommands()
      console.log("Serialized");
    } else if (message == "deserialize"){
      const newRegistry = CommandRegistry.deserialize();
      console.log("Deserialized")
    }
  });

  //  !addcommand <!%?> <@content mortana says @random_number%>
  //  !addcommand <!1deag> <@content @calling_user one deags @random_user>

  //All Commands go through here
  client.on('message', function(channel:string, tags:any, message:string, self:boolean) {
    if (tags['display-name'] === process.env.BOT_USERNAME) return;
    var commandName, userMessage, result;
    try {
      [commandName, userMessage] = parseTitle(message);
      const requestType = COMMAND_ALIASES.get(commandName);
      if (requestType != undefined){
        result = commandRegistry.parseUserInput(requestType, userMessage);
      } else {
        if (!commandRegistry.inCommandRegistry(commandName, null)){
          return;
        }
        //TODO fix it so every single command doesnt have context created for it
        const ctx: PlaceholderContext = {
          callingUser: tags["display-name"] ?? tags.username ?? "",
          randomChatter: chatterRegistry.getRandomChatter(),
          randomNumber: getRandomNumber,
          userAccessLevel: getHighestRestrictedLevel(makeChatBadges(tags["badges-raw"]))
        };
        result = commandRegistry.getVariantList(commandName).get(0)?.executeCommand(ctx);
      }
      if (result != null){
        client.say(channel, result);
      }
      
    } catch (error:unknown){
      if (!(error instanceof CommandError)){
        console.error(error);
      } else {
        client.say(channel, error.message);
      }
    }
  });

  client.connect();
}