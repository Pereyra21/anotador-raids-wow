// Datos de WoW Forever. Si Blizzard agrega una raid, dungeon o combinación, se toca solo este archivo.
// Fuente: warcraft.wiki.gg (consultado el 2026-12-28).

const CLASES = {
  guerrero:  { icono: "classicon_warrior", nombre: "Guerrero",  color: "#C69B6D", specs: [["Armas", "DPS", "ability_warrior_savageblow"], ["Furia", "DPS", "ability_warrior_innerrage"], ["Protección", "Tanque", "ability_warrior_defensivestance"]] },
  paladin:   { icono: "classicon_paladin", nombre: "Paladín",   color: "#F48CBA", specs: [["Sagrado", "Sanador", "spell_holy_holybolt"], ["Protección", "Tanque", "spell_holy_devotionaura"], ["Reprensión", "DPS", "spell_holy_auraoflight"]] },
  cazador:   { icono: "classicon_hunter", nombre: "Cazador",   color: "#AAD372", specs: [["Bestias", "DPS", "ability_hunter_beasttaming"], ["Puntería", "DPS", "ability_marksmanship"], ["Supervivencia", "DPS", "ability_hunter_swiftstrike"]] },
  picaro:    { icono: "classicon_rogue", nombre: "Pícaro",    color: "#FFF468", specs: [["Asesinato", "DPS", "ability_rogue_eviscerate"], ["Combate", "DPS", "ability_backstab"], ["Sutileza", "DPS", "ability_stealth"]] },
  sacerdote: { icono: "classicon_priest", nombre: "Sacerdote", color: "#FFFFFF", specs: [["Disciplina", "Sanador", "spell_holy_wordfortitude"], ["Sagrado", "Sanador", "spell_holy_guardianspirit"], ["Sombras", "DPS", "spell_shadow_shadowwordpain"]] },
  chaman:    { icono: "classicon_shaman", nombre: "Chamán",    color: "#2A8CF0", specs: [["Elemental", "DPS", "spell_nature_lightning"], ["Mejora", "DPS", "spell_nature_lightningshield"], ["Restauración", "Sanador", "spell_nature_magicimmunity"]] },
  mago:      { icono: "classicon_mage", nombre: "Mago",      color: "#3FC7EB", specs: [["Arcano", "DPS", "spell_holy_magicalsentry"], ["Fuego", "DPS", "spell_fire_firebolt02"], ["Escarcha", "DPS", "spell_frost_frostbolt02"]] },
  brujo:     { icono: "classicon_warlock", nombre: "Brujo",     color: "#9B9CF5", specs: [["Aflicción", "DPS", "spell_shadow_deathcoil"], ["Demonología", "DPS", "spell_shadow_metamorphosis"], ["Destrucción", "DPS", "spell_shadow_rainoffire"]] },
  druida:    { icono: "classicon_druid", nombre: "Druida",    color: "#FF7C0A", specs: [["Equilibrio", "DPS", "spell_nature_starfall"], ["Feral", "DPS", "ability_racial_bearform"], ["Restauración", "Sanador", "spell_nature_healingtouch"]] },
};

const RAZAS = {
  humano:        { icono: "race_human_male", nombre: "Humano",           faccion: "Alianza", clases: ["guerrero", "paladin", "cazador", "picaro", "sacerdote", "mago", "brujo"] },
  enano:         { icono: "race_dwarf_male", nombre: "Enano",            faccion: "Alianza", clases: ["guerrero", "paladin", "cazador", "picaro", "sacerdote", "chaman"] },
  elfonoche:     { icono: "race_nightelf_male", nombre: "Elfo de la noche", faccion: "Alianza", clases: ["guerrero", "cazador", "picaro", "sacerdote", "druida"] },
  gnomo:         { icono: "race_gnome_male", nombre: "Gnomo",            faccion: "Alianza", clases: ["guerrero", "picaro", "sacerdote", "mago", "brujo"] },
  skyborne_a:    { icono: "race_skyborne_male", nombre: "Skyborne (Alianza)", faccion: "Alianza", clases: ["guerrero", "cazador", "picaro", "mago", "druida"] },
  orco:          { icono: "race_orc_male", nombre: "Orco",             faccion: "Horda", clases: ["guerrero", "cazador", "picaro", "chaman", "mago", "brujo"] },
  nomuerto:      { icono: "race_scourge_male", nombre: "No-muerto",        faccion: "Horda", clases: ["guerrero", "paladin", "picaro", "sacerdote", "mago", "brujo"] },
  tauren:        { icono: "race_tauren_male", nombre: "Tauren",           faccion: "Horda", clases: ["guerrero", "cazador", "chaman", "druida"] },
  trol:          { icono: "race_troll_male", nombre: "Trol",             faccion: "Horda", clases: ["guerrero", "cazador", "picaro", "sacerdote", "chaman", "mago", "brujo"] },
  skyborne_h:    { icono: "race_skyborne_male", nombre: "Skyborne (Horda)", faccion: "Horda", clases: ["guerrero", "cazador", "picaro", "chaman", "druida"] },
};

const RAIDS = [
  { id: "barrow-deeps", nombre: "Barrow Deeps", tam: 10, jefes: ["Chillhowl", "Khalith the Dreadspinner", "Amethrax", "Ravus and Darlissa", "Elder Tangleclaw", "Well of Sorrow", "Del'lynar Songwood", "Sonya Darkhallow", "Umbrinoth"] },
  { id: "hyjal-summit", nombre: "Hyjal Summit", tam: 20, jefes: ["Bandalar Summit Guardian", "Ancient of Decay", "Time-Lost Battalion", "Sylvestris Dusksong", "Old Gloomlurker", "Gharalis the Abyssal", "Kathris the Haunted", "Anara Chillwind", "Elder Minderel", "Tracker Stillwind", "Council of Thorns", "Nythus the Dreambound", "The Wild King"] },
  { id: "onyxia", nombre: "Onyxia's Lair", tam: 40, jefes: ["Onyxia"] },
];

const DUNGEONS = [
  ["Hall of Thanes", "13-20"], ["Ragefire Chasm", "13-19"], ["Ruins of Lordaeron", "15-22"], ["Wailing Caverns", "15-24"],
  ["Deadmines", "17-26"], ["Shadowfang Keep", "20-30"], ["Stormwind Stockade", "24-32"], ["Blackfathom Deeps", "24-32"],
  ["Excavation Site: Wetlands", "26-33"], ["City of Dalaran", "28-35"], ["Razorfen Kraul", "29-38"], ["Gnomeregan", "29-38"],
  ["Scarlet Graveyard", "30-38"], ["Scarlet Library", "33-41"], ["The Drowned City", "35-42"], ["Scarlet Armory", "36-44"],
  ["Razorfen Downs", "37-46"], ["Scarlet Cathedral", "38-46"], ["Krol'dok Stronghold", "40-47"], ["Uldaman", "41-51"],
  ["Zul'Farrak", "44-54"], ["Maraudon", "46-55"], ["Alcaz Prison", "48-55"], ["Sunken Temple", "50-60"],
  ["Blackrock Depths", "52-60"], ["Warpwood Quarter (Dire Maul East)", "54-60"], ["Lower Blackrock Spire", "55-60"],
  ["Blackmaw Hold", "55-60"], ["Capital Gardens (Dire Maul West)", "56-60"], ["Gordok Commons (Dire Maul North)", "56-60"],
  ["Shaper's Terrace", "58-60"], ["Stratholme Main Gate", "58-60"], ["Stratholme Service Gate", "58-60"],
  ["Scholomance", "58-60"], ["Upper Blackrock Spire", "59-60"],
].map(([nombre, nivel]) => ({ id: nombre.toLowerCase().replace(/[^a-z]+/g, "-"), nombre, nivel, tam: 5, jefes: [] }));

const INSTANCIAS = [...RAIDS, ...DUNGEONS];

const CALIDADES = { poco: ["Poco común", "#1EFF00"], raro: ["Raro", "#3B9CFF"], epico: ["Épico", "#C06CF5"], legendario: ["Legendario", "#FF8000"] };
const ROLES = ["Tanque", "Sanador", "DPS"];
