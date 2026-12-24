HOW DOES A COMMAND WORK
  - The user who called the COMMAND     <@calling_user>

  - Call a random user in chat          <@random_user>
  - Add our own text                    Any text, in the "text" portion, that isnt set aside for other specific items.
  - Summon a random number              <@random_number>
  - determine a title for a command     !addcomm <Title> <@contents command_contents>
  
  - add delay timers                    <@command_delay seconds>      example: <@command_delay 69>
                                        !addcomm <Title> <@contents command_contents> <@command_delay seconds>


  - add user level restrictions (mod, VIP, streamer, subscriber, subscriber tier)
                                        !addcom <Title> <@Restrict user_level>

  - add a command                       !addcommand <> !addcomm
  - add command variants a command variant, is a command with the same name, that does something different. These are denoted, by just a number after the title:
      If there is no variant_num included in the title, we assume you mean the original. 
      There are two ways to add a variant:
        - bot should pick the next number ->    !addcom <title @new_variant>
        - you specify the bot's number    ->    !addcom <title specific_number>

    - add rarities options:
      1. specify a variant
      2. randomize, equally random
      3. randomize - streamer chooses the rarities Whole Numbers [1,1000]
                                                !addcomm <@rarity how_frequent>


    - view command you can combine, @all_variants, with @portion, to view all of what you have done, for a command, and that portion. this will allow you to say, look at all of the rarities for a specific command
      - view variants
      - view rarities
                                                !viewcomm <title variant_num>
                                                !viewcomm <title @all_variants>
                                                !viewcomm <title> <@portion>


        


  - modify commands                     
    To modify a command, you must include the title, and the portion of the command you would like to modify for example:
                                        !modify <Title variant_num> <@portion> <@portion new_portion>
                                        !modify <Title variant_num> <@title> <@title new_title>
                                        !modify <Title variant_num> <@command_delay> <@command_delay new_delay_seconds>
                                        !modify <Title variant_num> <@contents command_contents> <@contents new_contents>

  - delete commands or command portions by naming the command portion you would like to delete
    Optional: include variant number. if you do not include a variant number, and 
                                        !delete <Title variant_num>
                                        !delete <Title variant_num> <@command_delay>

  - user specific variants
                                        !addcom <Title> <@user_id / @user_name> <@contents command_contents>
  - first entry messages
                                        !addcomm <@First_Message> <@user_id / @user_name> <@contents command_contents>


  

  - TODO add in interactions with events

  - TODO add queue interactivity

  - TODO fish command to add in embeds (talk to zeyzo, 24k reelin)


  !addcommand !sr <@addqueue 5> <@website_connect youtube_music> <@searchfeature youtube_music>

  !addcommand !queueVideo <@addqueue 1000> <@website_connect youtube> <@searchfeature youtube> 

!addcommand

morde language: <@calling_user> 1deags <@random_user>
typescript: `@${tags['display-name']} pops a deag on @${randomChatter}!`




BACKEND
  - How to save commands
  - How to ensure commands are single use
    dict? dict of dicts?
  - TODO We want commands to be like a finite-state machine, for speed