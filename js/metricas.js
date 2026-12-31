// Importa lo que junta el addon Anotador Datos y dibuja las métricas de cada sesión.

const CLASE_JUEGO = {
  WARRIOR: "guerrero", PALADIN: "paladin", HUNTER: "cazador", ROGUE: "picaro", PRIEST: "sacerdote",
  SHAMAN: "chaman", MAGE: "mago", WARLOCK: "brujo", DRUID: "druida",
};
const RAZA_JUEGO = {
  Human: "humano", Dwarf: "enano", NightElf: "elfonoche", Gnome: "gnomo",
  Orc: "orco", Scourge: "nomuerto", Tauren: "tauren", Troll: "trol",
};
const ROL_JUEGO = { TANK: "Tanque", HEALER: "Sanador", DAMAGER: "DPS" };

/* ---------- Leer el texto del addon ---------- */

function leerTexto(texto) {
  const desde = texto.indexOf("ANOTADOR1:");
  if (desde < 0) throw new Error("marca");
  const d = JSON.parse(texto.slice(desde + "ANOTADOR1:".length).trim());
  if (!Array.isArray(d.corridas)) throw new Error("formato");
  // El addon manda [] cuando no hay nada, así que todo se revisa como lista.
  return d.corridas.filter((c) => c && typeof c.instancia === "string").map((c) => ({
    id: Number(c.id) || 0,
    instancia: c.instancia,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(c.fecha) ? c.fecha : hoy(),
    miembros: (Array.isArray(c.miembros) ? c.miembros : []).filter((m) => m && typeof m.nombre === "string"),
    combates: limpiarCombates(c.combates),
  }));
}

function limpiarCombates(lista) {
  const filas = (x) => (Array.isArray(x) ? x : [])
    .filter((f) => f && typeof f.n === "string" && Number(f.t) > 0)
    .map((f) => ({ n: f.n, c: typeof f.c === "string" ? f.c : "", t: Number(f.t) }));
  return (Array.isArray(lista) ? lista : []).filter(Boolean).map((k) => ({
    nombre: typeof k.nombre === "string" ? k.nombre : "",
    jefe: typeof k.jefe === "string" ? k.jefe : "",
    dura: Number(k.dura) || 0,
    dano: filas(k.dano), cura: filas(k.cura), recibido: filas(k.recibido),
  }));
}

function instanciaDelJuego(nombre) {
  const n = plano(nombre).replace(/^the /, "");
  return INSTANCIAS.find((i) => [i.en, i.nombre].some((x) => plano(x).replace(/^the /, "") === n))?.id ?? "";
}

/* ---------- Convertir en jugadores, sesión y core ---------- */

function buscarPorNombre(nombre) {
  const activos = datos.jugadores.filter((j) => !j.archivado);
  const completo = nombre.toLowerCase();
  return activos.find((j) => j.nombre.toLowerCase() === completo)
    ?? activos.find((j) => j.nombre.toLowerCase() === completo.split("-")[0]);
}

function jugadorDelJuego(m, faccion) {
  const clase = CLASE_JUEGO[m.clase];
  if (!clase) return null;
  let raza = /skyborne/i.test(m.raza) ? (faccion === "Horda" ? "skyborne_h" : "skyborne_a") : RAZA_JUEGO[m.raza];
  if (!RAZAS[raza]?.clases.includes(clase)) {
    raza = Object.keys(RAZAS).find((r) => RAZAS[r].faccion === faccion && RAZAS[r].clases.includes(clase))
      ?? Object.keys(RAZAS).find((r) => RAZAS[r].clases.includes(clase));
  }
  const specs = CLASES[clase].specs;
  const rol = ROL_JUEGO[m.rol] ?? "DPS";
  const spec = (specs.find(([, r]) => r === rol) ?? specs[0])[0];
  return { id: nuevoId(), nombre: m.nombre.slice(0, 32), raza, clase, spec, rol, perfil: "", ilvl: null, base: baseDeIngreso() };
}

// Devuelve { nuevos, sinDatos, afuera } para avisar qué pasó.
function importarCorrida(c, instId, conCore) {
  const inst = instancia(instId);
  const faccion = c.miembros.map((m) => RAZAS[RAZA_JUEGO[m.raza]]?.faccion).find(Boolean) ?? "Alianza";
  const resultado = { nuevos: 0, sinDatos: 0, afuera: 0 };

  let s = c.id ? datos.sesiones.find((o) => o.juego === c.id) : null;
  if (!s) {
    s = { id: nuevoId(), juego: c.id, fecha: c.fecha, instancia: instId, fase: datos.fase, participantes: [], sinRequisitos: [], loot: [] };
    datos.sesiones.push(s);
  }
  s.metricas = c.combates;

  const orden = { TANK: 0, HEALER: 1 };
  for (const m of [...c.miembros].sort((a, b) => (orden[a.rol] ?? 2) - (orden[b.rol] ?? 2))) {
    let j = buscarPorNombre(m.nombre);
    if (!j) {
      j = jugadorDelJuego(m, faccion);
      if (!j) { resultado.sinDatos++; continue; }
      datos.jugadores.push(j);
      resultado.nuevos++;
    }
    if (s.participantes.includes(j.id)) continue;
    // En raid respeta el grupo del juego; si no hay lugar ahí, ocupa el primero libre.
    const base = (Math.max(1, Number(m.grupo) || 1) - 1) * 5;
    let lugar = [0, 1, 2, 3, 4].map((i) => base + i).find((n) => n < inst.tam && !s.participantes[n]);
    lugar ??= Array.from({ length: inst.tam }, (_, n) => n).find((n) => !s.participantes[n]);
    if (lugar === undefined) { resultado.afuera++; continue; }
    while (s.participantes.length < lugar) s.participantes.push(null);
    s.participantes[lugar] = j.id;
  }

  if (conCore && presentes(s.participantes).length && !s.core) {
    let nombre = `${inst.nombre} ${fechaLinda(s.fecha)}`.slice(0, 32);
    for (let n = 2; datos.cores.some((o) => o.nombre === nombre); n++) nombre = `${inst.nombre.slice(0, 26)} (${n})`;
    s.core = crearCore(nombre, [5, 10, 20, 40].find((t) => t >= inst.tam), s.participantes).id;
  }
  datos.activa = s.id;
  return resultado;
}

/* ---------- Panel para pegar ---------- */

let pegado = null; // corridas leídas, esperando confirmación

function panelImportar() {
  if (!pegado) {
    const caja = h("textarea", { rows: 3, placeholder: "Pegá acá el texto que muestra /anotador en el juego" });
    return h("form", {
      className: "panel",
      onsubmit: (e) => {
        e.preventDefault();
        try {
          const corridas = leerTexto(caja.value);
          if (!corridas.length) return avisar("El texto no trae ninguna dungeon guardada.");
          pegado = corridas.map((c) => ({ c, instancia: instanciaDelJuego(c.instancia), usar: true, core: true }));
          avisar("");
          dibujar();
        } catch {
          avisar("Ese texto no es del addon o se copió incompleto. En el juego: /anotador y Ctrl+C.");
        }
      },
    }, caja, h("button", {}, "Leer texto"));
  }
  return h("form", {
    className: "panel",
    onsubmit: (e) => {
      e.preventDefault();
      const elegidas = pegado.filter((p) => p.usar);
      if (!elegidas.length) return avisar("Marcá al menos una.");
      if (elegidas.some((p) => !p.instancia)) return avisar("Elegí a qué dungeon o raid corresponde.");
      const total = { nuevos: 0, sinDatos: 0, afuera: 0 };
      for (const p of elegidas) {
        const r = importarCorrida(p.c, p.instancia, p.core);
        for (const k in total) total[k] += r[k];
      }
      pegado = null;
      nuevaSesion = null;
      guardar();
      avisar([
        total.nuevos && `Se sumaron ${total.nuevos} jugadores nuevos: revisá su especialización y rol en Jugadores.`,
        total.sinDatos && `${total.sinDatos} venían sin clase y no se cargaron.`,
        total.afuera && `${total.afuera} no entraron en la banda.`,
      ].filter(Boolean).join(" "));
    },
  },
    pegado.map((p) => h("div", { className: "fila" },
      h("label", { className: "marca" }, h("input", { type: "checkbox", checked: p.usar, onchange: (e) => { p.usar = e.target.checked; } }),
        `${p.c.instancia} · ${fechaLinda(p.c.fecha)} · ${p.c.miembros.length} jugadores, ${p.c.combates.length} combates`),
      campo("Dungeon o raid", h("select", { onchange: (e) => { p.instancia = e.target.value; } },
        opcion("", "Elegí…", !p.instancia), INSTANCIAS.map((i) => opcion(i.id, i.nombre, i.id === p.instancia)))),
      h("label", { className: "marca" }, h("input", { type: "checkbox", checked: p.core, onchange: (e) => { p.core = e.target.checked; } }), "Guardar el grupo como core"))),
    h("div", { className: "botones" },
      h("button", { className: "principal" }, "Importar"),
      h("button", { type: "button", onclick: () => { pegado = null; dibujar(); } }, "Cancelar")));
}

/* ---------- Métricas ---------- */

const elegido = new Map(); // sesión -> qué combates se están mirando
const corto = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const numero = (n) => (n >= 1e6 ? `${corto.format(n / 1e6)} M` : n >= 1e4 ? `${corto.format(n / 1e3)} k` : corto.format(Math.round(n)));
const tiempo = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const colorClase = (c) => CLASES[CLASE_JUEGO[c]]?.color ?? "#9a98a8";

// Suma por jugador en los combates dados, de mayor a menor.
function sumarCombates(combates, clave) {
  const total = new Map();
  for (const k of combates) {
    for (const f of k[clave]) {
      const a = total.get(f.n) ?? { n: f.n, c: f.c, t: 0 };
      a.t += f.t;
      total.set(f.n, a);
    }
  }
  return [...total.values()].sort((a, b) => b.t - a.t);
}

function barras(titulo, filas, segundos, unidad) {
  const maximo = filas[0]?.t ?? 0;
  const suma = filas.reduce((n, f) => n + f.t, 0);
  return h("section", { className: "grafica" },
    h("h3", {}, titulo, suma > 0 && ` · ${numero(suma)}`),
    filas.length
      ? h("ul", {}, filas.map((f) => {
          const porSegundo = segundos ? `${numero(f.t / segundos)} ${unidad}` : "";
          const barra = h("span", { className: "barra", color: colorClase(f.c) });
          barra.style.width = `${Math.max(1, (f.t / maximo) * 100)}%`;
          return h("li", { title: `${f.n}: ${corto.format(f.t)} (${corto.format((f.t / suma) * 100)}%)` },
            h("span", { className: "quien" }, f.n),
            h("span", { className: "valor" }, numero(f.t), porSegundo && h("small", {}, porSegundo)),
            h("span", { className: "riel" }, barra));
        }))
      : h("p", { className: "suave" }, "Sin datos."));
}

const etiquetaCombate = (k, i) => `${i + 1}. ${k.jefe ? `Jefe: ${k.jefe}` : k.nombre || "Pull"}${k.dura ? ` (${tiempo(k.dura)})` : ""}`;

// DPS de cada jugador en cada pull.
function tablaPulls(combates) {
  const jugadores = sumarCombates(combates, "dano").map((f) => f.n);
  return h("div", { className: "tabla" }, h("table", {},
    h("thead", {}, h("tr", {}, h("th", {}, "Combate"), jugadores.map((n) => h("th", {}, n)))),
    h("tbody", {}, combates.map((k, i) => h("tr", {},
      h("td", {}, etiquetaCombate(k, i)),
      jugadores.map((n) => {
        const f = k.dano.find((o) => o.n === n);
        return h("td", { className: "cifra" }, f && k.dura ? numero(f.t / k.dura) : "–");
      }))))));
}

function vistaMetricas(s) {
  if (!s.metricas?.length) return [];
  const todos = s.metricas;
  const jefes = todos.filter((k) => k.jefe);
  const ver = elegido.get(s.id) ?? "todo";
  const combates = ver === "todo" ? todos : ver === "jefes" ? jefes : [todos[Number(ver)]].filter(Boolean);
  const segundos = combates.reduce((n, k) => n + k.dura, 0);
  return [
    h("h2", {}, "Métricas"),
    h("div", { className: "fila" },
      campo("Combates", h("select", { onchange: (e) => { elegido.set(s.id, e.target.value); dibujar(); } },
        opcion("todo", `Toda la instancia (${todos.length} combates)`, ver === "todo"),
        jefes.length > 0 && opcion("jefes", `Solo jefes (${jefes.length})`, ver === "jefes"),
        todos.map((k, i) => opcion(String(i), etiquetaCombate(k, i), ver === String(i))))),
      h("span", { className: "suave" }, `Tiempo en combate: ${tiempo(segundos)}`)),
    h("div", { className: "graficas" },
      barras("Daño", sumarCombates(combates, "dano"), segundos, "DPS"),
      barras("Curación", sumarCombates(combates, "cura"), segundos, "HPS"),
      barras("Daño recibido (tanqueo)", sumarCombates(combates, "recibido"), segundos, "por s")),
    h("details", { className: "panel" }, h("summary", {}, "DPS por pull"), tablaPulls(todos)),
  ];
}
