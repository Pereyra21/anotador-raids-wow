// Sistema de loot de Crowned in Glory y buscador de items.

const CATEGORIAS = { principal: "Principal", menor: "Menor", offspec: "Offspec", tier: "Tier" };
const ORDEN = { principal: 0, menor: 1, offspec: 2, tier: 0 };
const RANURAS_ARMA = ["one-hand", "two-hand", "main-hand", "off-hand", "ranged", "thrown"];
const RANURAS = {
  head: "Cabeza", neck: "Cuello", shoulder: "Hombros", back: "Espalda", chest: "Pecho", wrist: "Muñecas", hands: "Manos",
  waist: "Cintura", legs: "Piernas", feet: "Pies", finger: "Dedo", trinket: "Abalorio", "one-hand": "Una mano",
  "two-hand": "Dos manos", "main-hand": "Mano derecha", "off-hand": "Mano izquierda", "held-in-off-hand": "Sostener en la izquierda",
  shield: "Escudo", ranged: "A distancia", thrown: "Arrojadiza", relic: "Reliquia",
};
const ARMADURAS = { c: "Tela", l: "Cuero", m: "Malla", p: "Placas" };
const STATS = {
  dps: "DPS", velocidad: "Velocidad", armor: "Armadura", bonusArmor: "Armadura extra", strength: "Fuerza", agility: "Agilidad",
  stamina: "Aguante", intellect: "Intelecto", spirit: "Espíritu", health: "Salud", mana: "Maná", attackPower: "Poder de ataque",
  rangedAttackPower: "Poder de ataque a distancia", feralAttackPower: "Poder de ataque feral", spellPower: "Poder con hechizos",
  healing: "Sanación", spellDamage: "Daño con hechizos", holyDamage: "Daño Sagrado", fireDamage: "Daño de Fuego",
  natureDamage: "Daño de Naturaleza", frostDamage: "Daño de Escarcha", shadowDamage: "Daño de Sombras", arcaneDamage: "Daño Arcano",
  crit: "Índice de crítico", critMelee: "Crítico cuerpo a cuerpo", critRanged: "Crítico a distancia", critSpell: "Crítico con hechizos",
  hit: "Índice de golpe", hitMelee: "Golpe cuerpo a cuerpo", hitRanged: "Golpe a distancia", hitSpell: "Golpe con hechizos",
  haste: "Celeridad", hasteMelee: "Celeridad cuerpo a cuerpo", hasteRanged: "Celeridad a distancia", hasteSpell: "Celeridad con hechizos",
  expertise: "Pericia", defense: "Defensa", dodge: "Esquivar", parry: "Parar", block: "Bloqueo", blockValue: "Valor de bloqueo",
  mp5: "Maná cada 5 s", hp5: "Salud cada 5 s", fireRes: "Resist. Fuego", frostRes: "Resist. Escarcha", natureRes: "Resist. Naturaleza",
  shadowRes: "Resist. Sombras", arcaneRes: "Resist. Arcano", holyRes: "Resist. Sagrado", spellPen: "Penetración de hechizos",
  threatReduction: "Reducción de amenaza", weaponDamage: "Daño de arma",
};
const CALIDAD_DE = { 3: "raro", 4: "epico", 5: "legendario" };

// Nombres en español; el inglés queda para buscar.
for (const i of INSTANCIAS) {
  const t = BOTIN.instancias[i.id];
  i.en = i.nombre;
  i.alias = t?.alias ?? "";
  if (t) i.nombre = t.es;
}
const nombreJefe = (j) => (j === "Trash" ? "Otros / trash" : BOTIN.jefesEs[j] ?? j);
const jefesDe = (instId) => [...new Set([...instancia(instId).jefes, ...(BOTIN.jefes[instId] ?? [])])];
const buscarInstancia = (i) => `${i.en} ${i.alias}`;

const itemsPorInstancia = new Map();
function itemsDe(instId) {
  if (!itemsPorInstancia.has(instId)) {
    itemsPorInstancia.set(instId, Object.entries(BOTIN.items)
      .filter(([, it]) => it.d[instId])
      .map(([id, it]) => ({ id, ...it }))
      .sort((a, b) => b.q - a.q || a.n.localeCompare(b.n)));
  }
  return itemsPorInstancia.get(instId);
}
const tipoItem = (it) => [RANURAS[it.s], ARMADURAS[it.am], it.i && `ILVL ${it.i}`].filter(Boolean).join(" · ");
const lineasStats = (it) => Object.entries(it.st).map(([k, v]) =>
  (k === "armor" || k === "dps" || k === "velocidad" ? `${STATS[k]}: ${v}` : `${v > 0 ? "+" : ""}${v} ${STATS[k] ?? k}`));
const colorCalidad = (it) => CALIDADES[CALIDAD_DE[it.q]]?.[1];

function fichaItem(it) {
  return h("div", { className: "ficha-item" },
    icono(it.ic, ""),
    h("div", {},
      h("strong", { className: "item", color: colorCalidad(it) }, it.n),
      h("div", { className: "suave" }, [it.en !== it.n && it.en, tipoItem(it), it.r && `Requiere nivel ${it.r}`].filter(Boolean).join(" · ")),
      h("ul", {}, lineasStats(it).map((l) => h("li", {}, l))),
      it.x ? h("div", { className: "suave" }, "Tiene efectos especiales que acá no se muestran.") : null));
}

/* ---------- Contadores ---------- */

function contador(jugadorId, cat, fase) {
  let n = jugador(jugadorId).base?.[fase]?.[cat] ?? 0;
  for (const s of datos.sesiones) {
    if (s.fase !== fase) continue;
    n += s.loot.filter((l) => l.jugador === jugadorId && l.suma && l.categoria === cat).length;
  }
  return n;
}

// Los que entran con la fase empezada arrancan con el promedio del grupo.
function baseDeIngreso() {
  const grupo = datos.jugadores.filter((j) => !j.archivado);
  if (!grupo.length) return {};
  const base = Object.fromEntries(Object.keys(CATEGORIAS).map((c) =>
    [c, Math.round(grupo.reduce((n, j) => n + contador(j.id, c, datos.fase), 0) / grupo.length)]));
  return { [datos.fase]: base };
}

/* ---------- Reglas ---------- */

// Menor clave = va primero: arma BIS al final, después categoría, requisitos y cantidad de +1.
function ordenar(s, quieren, esArma) {
  return Object.entries(quieren).filter(([id]) => s.participantes.includes(id)).map(([id, cat]) => {
    const conArma = esArma && cat !== "offspec" && Boolean(jugador(id).armaBis);
    const sinReq = cat === "principal" && s.sinRequisitos.includes(id);
    const n = contador(id, cat, s.fase);
    return { id, cat, n, conArma, sinReq, clave: [Number(conArma), ORDEN[cat], Number(sinReq), n] };
  }).sort((a, b) => compararClave(a.clave, b.clave) || jugador(a.id).nombre.localeCompare(jugador(b.id).nombre));
}
function compararClave(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/* ---------- Anotar loot ---------- */

let borrador = null;
function borradorDe(s) {
  if (borrador?.sesion !== s.id) borrador = { sesion: s.id, instancia: s.instancia, jefe: "", ...itemVacio() };
  return borrador;
}
function itemVacio() {
  return { itemId: "", libre: "", calidad: "epico", esArma: false, tier: false, quieren: {}, filtro: "" };
}

function anotar(s, jugadorId, categoria, suma) {
  const b = borradorDe(s);
  const it = BOTIN.items[b.itemId];
  s.loot.push({
    id: nuevoId(), instancia: b.instancia, jefe: b.jefe, itemId: it ? b.itemId : null,
    item: it ? it.n : b.libre, calidad: it ? CALIDAD_DE[it.q] : b.calidad, jugador: jugadorId, categoria, suma,
  });
  Object.assign(b, itemVacio());
  guardar();
}

function selectoresLoot(s, b) {
  const items = itemsDe(b.instancia).filter((it) => !b.jefe || it.d[b.instancia].includes(b.jefe));
  return h("div", { className: "panel fila" },
    campoCombo("Raid o dungeon", {
      id: "loot-instancia", valor: b.instancia, placeholder: "Escribí en español o inglés",
      opciones: INSTANCIAS.map((i) => ({ valor: i.id, texto: i.nombre, sub: i.en, buscar: buscarInstancia(i) })),
      alElegir: (v) => { if (v) Object.assign(b, { instancia: v, jefe: "" }, itemVacio()); dibujar(); },
    }),
    campoCombo("Jefe", {
      id: "loot-jefe", valor: b.jefe, placeholder: "Todos los jefes",
      opciones: [...jefesDe(b.instancia), "Trash"].map((j) =>
        ({ valor: j, texto: nombreJefe(j), sub: nombreJefe(j) !== j && j !== "Trash" ? j : "", buscar: j })),
      alElegir: (v) => {
        b.jefe = v;
        if (v && b.itemId && !BOTIN.items[b.itemId].d[b.instancia]?.includes(v)) Object.assign(b, itemVacio());
        dibujar();
      },
    }),
    campoCombo("Item", {
      id: "loot-item", valor: b.itemId, texto: b.itemId ? BOTIN.items[b.itemId].n : b.libre, placeholder: "Buscar item…",
      opciones: items.map((it) => ({
        valor: it.id, texto: it.n, icono: it.ic, color: colorCalidad(it),
        sub: [tipoItem(it), lineasStats(it).join(", ")].filter(Boolean).join(" — "),
        buscar: `${it.en} ${it.es} ${RANURAS[it.s] ?? ""} ${ARMADURAS[it.am] ?? ""}`,
      })),
      libre: (t) => ({ valor: `libre:${t}` }),
      alElegir: (v) => {
        Object.assign(b, itemVacio());
        if (v.startsWith("libre:")) b.libre = v.slice(6);
        else if (v) {
          b.itemId = v;
          const jefes = BOTIN.items[v].d[b.instancia];
          if (!jefes.includes(b.jefe)) b.jefe = jefes[0];
          b.esArma = RANURAS_ARMA.includes(BOTIN.items[v].s);
        }
        dibujar();
      },
    }));
}

function filaCandidato(s, b, j) {
  const opciones = b.tier ? ["tier"] : ["principal", "menor", "offspec"];
  return h("li", {},
    icono(CLASES[j.clase].icono, CLASES[j.clase].nombre), icono(iconoSpec(j), j.spec), nombreColor(j),
    h("span", { className: "botones" }, opciones.map((c) => h("button", {
      type: "button", className: b.quieren[j.id] === c ? "elegida" : "",
      title: b.tier ? "Lo quiere para main spec" : CATEGORIAS[c],
      onclick: () => {
        if (b.quieren[j.id] === c) delete b.quieren[j.id];
        else b.quieren[j.id] = c;
        dibujar();
      },
    }, b.tier ? "Main spec" : CATEGORIAS[c]))));
}

function quienLoQuiere(s, b) {
  const filas = presentes(s.participantes).map(jugador).map((j) => ({ texto: plano(`${j.nombre} ${CLASES[j.clase].nombre} ${j.spec}`), el: filaCandidato(s, b, j) }));
  const filtrar = () => filas.forEach((f) => { f.el.hidden = !f.texto.includes(plano(b.filtro)); });
  filtrar();
  return [
    h("h3", {}, "¿Quién lo quiere?"),
    filas.length > 5 && h("input", {
      placeholder: "Filtrar por nombre, clase o spec", value: b.filtro,
      oninput: (e) => { b.filtro = e.target.value; filtrar(); },
    }),
    h("ul", { className: "candidatos" }, filas.map((f) => f.el)),
  ];
}

function resultado(s, b) {
  const lista = ordenar(s, b.quieren, b.esArma);
  const desencantar = h("button", { type: "button", onclick: () => anotar(s, null, "banco", false) }, "Nadie lo quiere: desencantar para el banco");
  if (!lista.length) return [desencantar];
  const solo = lista.length === 1;
  const primeros = lista.filter((c) => compararClave(c.clave, lista[0].clave) === 0);
  const veredicto = solo
    ? `Sin competencia: se lo lleva ${jugador(lista[0].id).nombre} sin sumar +1.`
    : primeros.length > 1
      ? `Empate: rollean ${primeros.map((c) => jugador(c.id).nombre).join(", ")}. Dale el item a quien gane.`
      : `Se lo lleva ${jugador(primeros[0].id).nombre} (+1 ${CATEGORIAS[primeros[0].cat].toLowerCase()}).`;
  return [
    h("p", { className: "veredicto" }, veredicto),
    h("ol", { className: "ranking" }, lista.map((c) => {
      const j = jugador(c.id);
      const gana = primeros.includes(c);
      return h("li", { className: gana ? "gana" : "" },
        nombreColor(j),
        h("span", { className: "suave" }, `${CATEGORIAS[c.cat]} · ${c.n} +1${c.sinReq ? " · sin requisitos hoy" : ""}${c.conArma ? " · ya tiene su arma BIS" : ""}`),
        h("span", { className: "botones" },
          c.cat === "principal" && h("label", { className: "marca" }, h("input", {
            type: "checkbox", checked: c.sinReq,
            onchange: () => {
              s.sinRequisitos = c.sinReq ? s.sinRequisitos.filter((x) => x !== c.id) : [...s.sinRequisitos, c.id];
              guardar();
            },
          }), "No cumple requisitos"),
          b.esArma && c.cat !== "offspec" && h("label", { className: "marca" }, h("input", {
            type: "checkbox", checked: c.conArma,
            onchange: () => { j.armaBis = !c.conArma; guardar(); },
          }), "Ya tiene arma BIS"),
          h("button", {
            type: "button", className: gana ? "principal" : "",
            onclick: () => {
              if (!gana && !confirm(`Según las reglas va antes ${jugador(primeros[0].id).nombre}. ¿Dárselo igual a ${j.nombre}?`)) return;
              anotar(s, c.id, c.cat, !solo);
            },
          }, "Dárselo")));
    })),
    desencantar,
  ];
}

function formularioLoot(s) {
  if (!presentes(s.participantes).length) return h("p", { className: "suave" }, "Sumá jugadores para anotar el loot.");
  const b = borradorDe(s);
  const it = BOTIN.items[b.itemId];
  const hayItem = it || b.libre;
  const marca = (texto, clave) => h("label", { className: "marca" }, h("input", {
    type: "checkbox", checked: b[clave],
    onchange: (e) => { b[clave] = e.target.checked; if (clave === "tier") b.quieren = {}; dibujar(); },
  }), texto);
  return h("div", {},
    selectoresLoot(s, b),
    hayItem && h("div", { className: "panel" },
      it ? fichaItem(it) : h("p", {}, h("strong", {}, b.libre), h("span", { className: "suave" }, " (item escrito a mano)")),
      h("div", { className: "fila marcas" },
        marca("Es pieza de Tier (solo main spec, contador propio)", "tier"),
        !it && marca("Es un arma", "esArma")),
      quienLoQuiere(s, b),
      resultado(s, b)));
}

function tablaLoot(s, editable) {
  if (!s.loot.length) return h("p", { className: "suave" }, "Sin items anotados.");
  return h("div", { className: "tabla" }, h("table", {},
    h("thead", {}, h("tr", {}, ["Item", "Jefe", "Se lo llevó", "Categoría", ""].map((t) => h("th", {}, t)))),
    h("tbody", {}, s.loot.map((l) => {
      const it = BOTIN.items[l.itemId];
      return h("tr", {},
        h("td", { title: it ? [it.en, tipoItem(it), ...lineasStats(it)].join("\n") : "" },
          it && icono(it.ic, ""), " ", h("span", { className: "item", color: CALIDADES[l.calidad][1] }, l.item)),
        h("td", {}, l.jefe ? nombreJefe(l.jefe) : "—"),
        h("td", {}, l.jugador ? nombreColor(jugador(l.jugador)) : "Banco (desencantado)"),
        h("td", {}, CATEGORIAS[l.categoria] ? `${CATEGORIAS[l.categoria]}${l.suma ? " +1" : " (sin +1)"}` : "—"),
        h("td", {}, editable && h("button", {
          type: "button", className: "quitar", title: "Borrar item (devuelve el +1)",
          onclick: () => { s.loot = s.loot.filter((o) => o !== l); guardar(); },
        }, "×")));
    }))));
}

function vistaContadores() {
  const lista = datos.jugadores.filter((j) => !j.archivado)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  return [
    h("div", { className: "titulo" },
      h("h2", {}, `Contadores de +1 · Fase ${datos.fase}`),
      h("button", {
        type: "button",
        onclick: () => {
          if (!confirm(`¿Empezar la fase ${datos.fase + 1}? Todos los contadores arrancan en cero y se borran las marcas de arma BIS.`)) return;
          datos.fase += 1;
          datos.activa = null;
          for (const j of datos.jugadores) delete j.armaBis;
          guardar();
        },
      }, "Empezar fase nueva")),
    lista.length
      ? h("div", { className: "tabla" }, h("table", {},
          h("thead", {}, h("tr", {}, ["Jugador", ...Object.values(CATEGORIAS), "Arma BIS"].map((t) => h("th", {}, t)))),
          h("tbody", {}, lista.map((j) => h("tr", {},
            h("td", {}, nombreColor(j)),
            Object.keys(CATEGORIAS).map((c) => h("td", {}, String(contador(j.id, c, datos.fase)))),
            h("td", {}, h("input", { type: "checkbox", checked: Boolean(j.armaBis), ariaLabel: `${j.nombre} ya tiene su arma BIS`, onchange: (e) => { j.armaBis = e.target.checked; guardar(); } })))))))
      : h("p", { className: "suave" }, "Todavía no hay jugadores."),
  ];
}
