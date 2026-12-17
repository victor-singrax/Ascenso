// Classify for display only. The raw source group is needed by rescans and sync.
const mixed = new Set([
  "Menu e progresso",
  "Configurações",
  "Pausa e partida",
  "Interface e tutoriais",
  "Controles e interface",
  "Interface • avisos",
  "Avisos",
  "Mensagens animadas",
  "Itens e criaturas",
  "Contadores",
  "Classificação",
  "QuietOS",
  "Mensagens",
  "Modos",
  "Desbloqueios",
  "Interface de desafios",
  "Estatísticas",
]);

export function area(group: string, source: string): string {
  if (group === "Melhorias" && /^Reach the Nest$/i.test(source.trim()))
    return "Desbloqueios";
  if (group === "Itens") {
    if (/ Added to Vendors$/i.test(source)) return "Desbloqueios";
    // Item_Object also holds the readable contents of paper notes.
    if (/\n|[.!?](?:\s|$)/.test(source) && source.length > 35)
      return "Bilhetes";
    return group;
  }
  if (!mixed.has(group) && group !== "Descrições de itens") return group;
  const text = source
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/^Trinket:/i.test(text)) return "Amuletos";
  if (group === "Descrições de itens") return group;
  if (
    /^<size=20>[^<]+<\/size>\s*<color=grey>Unlocked<\/color>$/i.test(source) ||
    /^(?:\[REDACTED\]|NEW UNLOCKS|UNLOCKS|THE FACILITY GROWS New |.* Added to Vendors$)/i.test(
      text,
    )
  )
    return "Desbloqueios";
  if (
    /^(?:Reach (?:The |\d|Habitation|Pipeworks)|Beat the (?:Campaign|Tutorial)|Finish the Tutorial$)/i.test(
      text,
    )
  )
    return "Desbloqueios";
  if (
    /^(?:Advanced Course|The Advanced Course|Play the Campaign|Failure)$/i.test(
      text,
    )
  )
    return "Modos";
  if (group === "Desbloqueios") return group;
  if (/^(?:Items|(?:RED|GOLD|PLAT) ROACH)$/i.test(text)) return "Itens";
  if (/^(?:Play|Exit|Loading\.*|Reset)$/i.test(text)) return "Menu e progresso";
  if (/^Locked$/i.test(text)) return "Mensagens";
  if (/^Lighting in Corridor B12/i.test(text)) return "Comunicados";
  if (/^ERASER OFFLINE$/i.test(text)) return "Núcleo";
  if (
    /^(?:Unlocker|Roaches|Global|Sector|Printing|Migrate|Install Complete|Installing\.*)$/i.test(
      text,
    )
  )
    return "QuietOS";
  if (
    /^(?:Race|Flood|Flood Speed|Spawn Hunter|Sector Mastery|Modifiers|Medals:|Gold Rank|Challenge:)$/i.test(
      text,
    )
  )
    return "Desafios";
  if (/^(?:New High Score!|Score|Score: \{0\})$/i.test(text))
    return "Classificação";
  if (/^(?:Denizens|Creatures|Turrets|Hazards|Barnacles|Drones)$/i.test(text))
    return "Itens e criaturas";
  if (/^(?:Cause of Death:|You Died$)/i.test(text)) return "Mensagens de morte";
  if (
    /^(?:Shimmer Color |Use the Forward\+ renderer|\(Default: (?:On|Off)\)|Use New Sprinting Animation|Video\s*\/\s*Audio$|Settings$|Onscreen Timer$)/i.test(
      text,
    )
  )
    return "Configurações";
  if (
    /^(?:Controls|Camera Controls|Control Scheme|Mouse|Controller|Keyboard & Mouse|Keyboard & Mouse Binds|Controller Binds|Reset Bindings|Use Gyroscope|Gyro Sensitivity|Invert Y Axis|Controller Acceleration|Allow Multiple Input Sources|Toggle (?:Grab|Inventory|Crouch|Focus Mode)|Always Sprint|Inverse Rope Swing|Directional Swing|Inventory Grab Memory|\{Jump\})$/i.test(
      text,
    ) ||
    /^(?:(?:Mouse|Controller) Look Sensitivity|Double Tap .Shift.|\{Hand-Left\} - LEFT HAND)/i.test(
      text,
    )
  )
    return "Controles";
  if (group === "Controles e interface") {
    if (
      /^(?:Drop-|Hand-|Pocket-|Jump$|Forward$|Alt$|Swap |Sprint$|Move |Inventory$|Backwards$|Right$|Left$)/i.test(
        text,
      )
    )
      return "Controles";
    if (text === "Buy") return "Loja";
    return "QuietOS";
  }
  if (
    /^(?:BANK \{0\} ROACHES|\{0\} roaches banked|SCORE BONUS$)/i.test(text) ||
    group === "Interface de desafios"
  )
    return "Desafios";
  if (
    /^(?:Leaderboard|Tutorial - Global|Score: \{0\} Distance:|SCORE:|SCORE MULTIPLIER|Score Bonuses|FINAL:|(?:DISTANCE|SPEED): \.{3}|\{0\} (?:REVIVES? |DEATHS ))/.test(
      text,
    )
  )
    return "Classificação";
  if (group === "Classificação") return group;
  if (
    /^(?:Runs|Wins|Deaths|Total .+|Current Roaches Stored|Lifetime Roaches Stored|Roaches (?:Banked|Crushed|Stored)|(?:Best|Average|Highest|Fastest) .+|Height At Death|Death Height|Distance(?: Climbed)?|Run (?:Playtime|Time)|Ascent|Ascent Rate|Rate of Ascent|Speed|Time|Score|Crimes Committed|Rebar Thrown|Food Eaten|Pills Taken|Pitons Placed|Rope Placed|Injectors Used|Explosives Detonated|Eyes Squished|Flares Shot):\s*(?:\{0\}|N\/A)/i.test(
      text,
    ) ||
    /^(?:(?:Lifetime|Best|Run|Global|Session|Other) )?Stats$|^LIFETIME$/i.test(
      text,
    )
  )
    return "Estatísticas";
  if (
    /^(?:Cost:|Reward:|Roaches: .* Cost:|BANK:|Sold Out$|Too Expensive!|Purchased$|Purchase(?: Selected)?$|Not Enough Credits$)/i.test(
      text,
    )
  )
    return "Loja";
  if (/^Tip:/i.test(text)) return "Dicas";
  if (/^(?:Objectives:|OBJECTIVES$)/i.test(text)) return "Objetivos";
  if (
    /^(?:SILOS DEEP STORAGE|Habitation (?:Service Shaft|Forlorn Gate)|Shortcut Expulsion Chute)/i.test(
      text,
    )
  )
    return "Regiões";
  if (/^(?:Trinkets(?: & Bindings)?|Bindings)$/i.test(text)) return "Amuletos";
  if (group === "Menu e progresso") {
    if (
      /^(?:Special Thanks|Community Discord|Dark Machine Games|DreadXP|Early Supporters|Potaterminator|Volunteer Moderators|QA |Writing |Authorizers |Fonts:|Ethan 'Mantisek'|Concept Art|Textures:|CREDITS$|DEV & QA)/i.test(
        text,
      )
    )
      return "Créditos";
    if (
      /^(?:COSMETICS|Hammers|Hands|Voices|Palette .*|Color|Accessory Opacity|White Knuckle \(.*\))$/i.test(
        text,
      )
    )
      return "Cosméticos";
    if (/^ACHIEVEMENT /i.test(text)) return "Conquistas";
    if (/^(?:Regions \(|SECRET REGIONS)/i.test(text)) return "Regiões";
  }
  if (
    /^(?:Hard ?Mode(?:$|:)|Iron Knuckle|Endless(?: |$)|Campaign$|Challenge$|Single Region$|Training$|Tutorial$|Competitive$|(?:Enter (?:Campaign )?|Generate With )Seed$|Seeded$|No Banking,|Mode: |Mode Selection$|Gamemode$|Try These Modes$|Play the Campaign$)/i.test(
      text,
    )
  )
    return "Modos";
  if (
    /^(?:Climb with \{|Drop Items with \{|LESSON |Hint:|SRA Training|Exit Training|Item Training|Basic Climbing|Training Zones|The Training Sector|Want more practice|This wall is mantleable|Don't forget |Use rebar to|By using two rebar|Throw the Rebar|You can boost off|Flareguns provide|Note how your hands|Good Work! Just)/i.test(
      text,
    ) ||
    /^<color="?yellow"?>(?:<size="?2|CANS OF FOOD|Rebar Rope|ENCUMBERANCE)/i.test(
      source,
    )
  )
    return "Tutoriais";
  if (
    /^(?:LOCAL DISKS|Global Disks|REFORMAT DISKS|MIGRATE(?: |$)|NO DISKS|P-SPACE BACKUP|PREPARE NEW BACKUP|WELCOME AUTHORIZED USER|ENTER PASSCODE|ENTER PASSWORD|To backup neural|To receive biological|LOCAL: SL-|LOCKER 0)/i.test(
      text,
    )
  )
    return "QuietOS";
  if (
    /^(?:Faster Cannon|SHIP UPGRADES|WASD - Move Space|Solar Knight$|Lives: \{0\})/i.test(
      text,
    )
  )
    return "Solar Knight";
  if (
    /^(?:Are you sure\?|Warning!|Caution!|Notice:|You are playing on a game save)/i.test(
      text,
    ) ||
    group === "Interface • avisos"
  )
    return "Avisos";
  if (
    /^(?:Save and Exit|Unpause|Continue From Checkpoint|New Run|Return to Main Menu|Main Menu|Continue|Try Again|Game Over|You Died)$/i.test(
      text,
    )
  )
    return "Pausa e partida";
  if (
    (group === "Itens e criaturas" || group === "Menu e progresso") &&
    /^(?:Injector|Brick|Glove|Wine|Rapier|Remote|Translocator|Fruit|(?:Auto |Grapple )?Piton|GRUB|Roach(?: \(.+\))?|P-Beans|Hammer|Barnacle Hook(?: \(Infinite\))?|Timepiece|Flares|Milk|Crossbow|Machine Gun|Flashgun|Rho Stone|Cleaver|Grenade|Food Bar|Handgun|Rebar Rope|Blink Eye|Spear|Food|Pills|Rebar|Flare Gun|Meat|10mm|Explosive Rebar|Tracker|Items)$/i.test(
      text,
    )
  )
    return "Itens";
  if (group === "Mensagens animadas") return "Mensagens";
  if (group === "Interface e tutoriais") return "Interface";
  return group;
}
