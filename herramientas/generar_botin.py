"""Genera js/botin.js a partir del addon ForeverMyBis instalado en el juego.

Uso: python herramientas/generar_botin.py "E:/World of Warcraft/_forever_/Interface/AddOns/ForeverMyBis"
Los datos tienen sus licencias en LICENCIAS-DATOS.txt.
"""
import collections, json, re, sys
from pathlib import Path
from lua_tabla import P, tables

addon = Path(sys.argv[1])
datos = addon / "Data"
items = tables(datos / "Items.lua", "ns.items")
stats = tables(datos / "Stats.lua", "ns.itemStats")
codigos = tables(datos / "Stats.lua", "ns.statCodes")
texto = (datos / "Items.lua").read_text(encoding="utf-8")
npcs = P(texto, texto.index("return ", texto.index("\nns.npcs")) + 7).value()
mx = {k: tables(datos / "Names_esMX.lua", "N." + k) for k in "id"}
es = {k: tables(datos / "Names_esES.lua", "N." + k) for k in "id"}

slug = lambda n: re.sub(r"[^a-z]+", "-", n.lower())
ALAS = ["Scarlet Graveyard", "Scarlet Library", "Scarlet Armory", "Scarlet Cathedral"]
MASACRE = ["Warpwood Quarter (Dire Maul East)", "Capital Gardens (Dire Maul West)", "Gordok Commons (Dire Maul North)"]
ZONAS = {
    "The Hall of Thanes": ["Hall of Thanes"], "The Shaper's Terrace": ["Shaper's Terrace"],
    "Stratholme Live": ["Stratholme Main Gate"], "Stratholme Undead": ["Stratholme Service Gate"],
    "Stratholme": ["Stratholme Main Gate", "Stratholme Service Gate"],
    "Dire Maul East": MASACRE[:1], "Dire Maul West": MASACRE[1:2], "Dire Maul North": MASACRE[2:], "Dire Maul": MASACRE,
    "Blackrock Spire": ["Lower Blackrock Spire", "Upper Blackrock Spire"], "Scarlet Monastery": ALAS,
}
ALA_DE = {
    "Interrogator Vishas": 0, "Bloodmage Thalnos": 0, "Azshir the Sleepless": 0, "Fallen Champion": 0, "Ironspine": 0,
    "Houndmaster Loksey": 1, "Arcanist Doan": 1, "Herod": 2,
    "Scarlet Commander Mograine": 3, "High Inquisitor Whitemane": 3, "High Inquisitor Fairbanks": 3,
}
MISMO_JEFE = {
    "Bandalar, Summit Guardian": "Bandalar Summit Guardian", "Kathris": "Kathris the Haunted",
    "Time-Lost Battalion Controller": "Time-Lost Battalion", "Ravus": "Ravus and Darlissa",
    "Darlissa": "Ravus and Darlissa", "Cache of the Warden": "Sonya Darkhallow", "Del'lynar's Effects": "Del'lynar Songwood",
}
GENERICOS = {"Trash", "Multiple NPCs", "World Drop"}
OTROS = "Trash"
RAIDS = ["Barrow Deeps", "Hyjal Summit", "Onyxia's Lair"]

# Nombres en español. Los que no trae el juego base son traducción propia.
PROPIOS = {
    "Hall of Thanes": "Sala de los Thanes", "Ruins of Lordaeron": "Ruinas de Lordaeron",
    "Excavation Site: Wetlands": "Excavación: Los Humedales", "City of Dalaran": "Ciudad de Dalaran",
    "The Drowned City": "La Ciudad Sumergida", "Krol'dok Stronghold": "Bastión Krol'dok", "Alcaz Prison": "Prisión de Alcaz",
    "Blackmaw Hold": "Bastión Faucenegra", "Shaper's Terrace": "Bancal del Hacedor", "Scholomance": "Scholomance",
    "Gnomeregan": "Gnomeregan", "Uldaman": "Uldaman", "Zul'Farrak": "Zul'Farrak", "Maraudon": "Maraudon",
    "Scarlet Graveyard": "Monasterio Escarlata: Cementerio", "Scarlet Library": "Monasterio Escarlata: Biblioteca",
    "Scarlet Armory": "Monasterio Escarlata: Arsenal", "Scarlet Cathedral": "Monasterio Escarlata: Catedral",
    MASACRE[0]: "La Masacre: Este", MASACRE[1]: "La Masacre: Oeste", MASACRE[2]: "La Masacre: Norte",
    "Lower Blackrock Spire": "Cumbre de Roca Negra inferior", "Upper Blackrock Spire": "Cumbre de Roca Negra superior",
    "Stratholme Main Gate": "Stratholme: entrada principal", "Stratholme Service Gate": "Stratholme: entrada de servicio",
}
JEFES_ES = {
    "Khalith the Dreadspinner": "Khalith, Tejeterror", "Ravus and Darlissa": "Ravus y Darlissa",
    "Elder Tangleclaw": "Ancestro Zarpaenredada", "Well of Sorrow": "Pozo de la Pena",
    "Bandalar Summit Guardian": "Bandalar, guardián de la cima", "Ancient of Decay": "Anciano de la Putrefacción",
    "Time-Lost Battalion": "Batallón Perdido en el Tiempo", "Old Gloomlurker": "Viejo Acechapenumbra",
    "Gharalis the Abyssal": "Gharalis el Abisal", "Kathris the Haunted": "Kathris el Atormentado",
    "Elder Minderel": "Ancestro Minderel", "Tracker Stillwind": "Rastreador Stillwind",
    "Council of Thorns": "Consejo de Espinas", "Nythus the Dreambound": "Nythus, atado al Sueño",
    "The Wild King": "El Rey Salvaje",
}

def nombre(v):
    n = npcs.get(v, v)
    return MISMO_JEFE.get(n, n)

def zonas(v):
    return list((v.get("dz") or {}).values())

def fuentes(v):
    return [nombre(s["n"]) for s in (v.get("so") or {}).values() if s["k"] == "d" and s.get("n") is not None]

utiles = {i: v for i, v in items.items() if v.get("q", 0) >= 3 and zonas(v)}
# Cuántos items deja cada origen en cada zona, y cuál es la zona propia de cada uno.
cuenta = collections.defaultdict(collections.Counter)
for v in utiles.values():
    if len(zonas(v)) == 1:
        for f in set(fuentes(v)):
            cuenta[f][zonas(v)[0]] += 1

salida, jefes = {}, collections.defaultdict(collections.Counter)
for i, v in utiles.items():
    donde = {}
    for zona in zonas(v):
        for inst in ZONAS.get(zona, [zona]):
            lista = set()
            for f in fuentes(v):
                if f == "World Drop" or (cuenta[f] and f not in GENERICOS and cuenta[f].most_common(1)[0][0] != zona):
                    continue
                es_jefe = f not in GENERICOS and (cuenta[f][zona] >= 3 or zona in RAIDS and f in JEFES_ES)
                if zona == "Scarlet Monastery" and f in ALA_DE and inst != ALAS[ALA_DE[f]]:
                    continue
                lista.add(f if es_jefe else OTROS)
            if zona == "Scarlet Monastery" and not lista:
                continue
            donde[slug(inst)] = sorted(lista) or [OTROS]
            for f in donde[slug(inst)]:
                jefes[slug(inst)][f] += 1
    if not donde:
        continue
    st = {}
    codigo = stats.get(i, "")
    for k, n in re.findall(r"([a-z]+)(-?[\d.]+)", codigo):
        if k in ("r", "t", "x", "u", "k"):
            continue
        st["velocidad" if k == "s" else codigos.get(k, k)] = float(n) if "." in n else int(n)
    salida[i] = {
        "n": mx["i"].get(i, v["n"]), "en": v["n"], "es": es["i"].get(i, ""), "q": v["q"], "i": v.get("i"), "r": v.get("r"),
        "s": v.get("s"), "am": v.get("am"), "wk": v.get("wk"), "ic": v.get("ic"), "st": st, "x": 1 if re.search(r"(?<![a-z])x\d", codigo) else 0, "d": donde,
    }

instancias = {}
for n in RAIDS + list(PROPIOS) + list(mx["d"]):
    esp = PROPIOS.get(n) or mx["d"].get(n)
    if esp:
        instancias[slug("Onyxia" if n == "Onyxia's Lair" else n)] = {"es": esp, "alias": es["d"].get(n, "")}
# La página usa "onyxia" como id de la raid.
for v in salida.values():
    if "onyxia-s-lair" in v["d"]:
        v["d"]["onyxia"] = v["d"].pop("onyxia-s-lair")
jefes["onyxia"] = jefes.pop("onyxia-s-lair", {})

botin = {
    "instancias": instancias,
    "jefes": {k: [j for j, _ in c.most_common() if j != OTROS] for k, c in jefes.items()},
    "jefesEs": JEFES_ES,
    "items": salida,
}
destino = Path(__file__).resolve().parent.parent / "js" / "botin.js"
destino.write_text("// Generado por herramientas/generar_botin.py. No editar a mano. Licencias: LICENCIAS-DATOS.txt\n"
                   "const BOTIN = " + json.dumps(botin, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8", newline="\n")
print(len(salida), "items,", destino.stat().st_size // 1024, "KB")
for k in ["barrow-deeps", "hyjal-summit", "onyxia", "scarlet-cathedral", "deadmines"]:
    print(k, sum(k in v["d"] for v in salida.values()), botin["jefes"].get(k))
