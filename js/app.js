const CLAVE = "anotador-wow-forever";
const vacio = () => ({ version: 2, fase: 1, jugadores: [], sesiones: [], cores: [], activa: null });
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const instancia = (id) => INSTANCIAS.find((i) => i.id === id);
const jugador = (id) => datos.jugadores.find((j) => j.id === id);

let datos = cargar();
let vista = "sesion";
let editando = null; // id del jugador que se está editando
let nuevaSesion = null; // fecha, raid y core elegidos antes de empezar
let coreAbierto = null; // id del core que se está editando

// Una formación es una lista de lugares (5 por grupo); null es un lugar libre.
const presentes = (lugares) => lugares.filter(Boolean);
const recortar = (lugares) => {
  const l = [...lugares];
  while (l.length && !l.at(-1)) l.pop();
  return l;
};
function sumar(lugares, id) {
  const libre = lugares.findIndex((p) => !p);
  if (libre < 0) lugares.push(id); else lugares[libre] = id;
}

// Descarta lo que no tenga la forma esperada (archivo importado o guardado viejo).
function normalizar(d) {
  if (!d || !Array.isArray(d.jugadores) || !Array.isArray(d.sesiones)) throw new Error("formato");
  const jugadores = d.jugadores.filter((j) => j && typeof j.id === "string" && typeof j.nombre === "string"
    && RAZAS[j.raza] && CLASES[j.clase] && ROLES.includes(j.rol))
    .map((j) => ({ ...j, perfil: typeof j.perfil === "string" ? perfilValido(j.perfil) : "", ilvl: Number(j.ilvl) > 0 ? Number(j.ilvl) : null }));
  const ids = new Set(jugadores.map((j) => j.id));
  const sesiones = d.sesiones.filter((s) => s && typeof s.id === "string" && instancia(s.instancia)
    && Array.isArray(s.participantes) && Array.isArray(s.loot))
    .map((s) => ({
      ...s,
      fase: Number(s.fase) || 1,
      metricas: limpiarCombates(s.metricas),
      participantes: recortar(s.participantes.map((p) => (ids.has(p) ? p : null))),
      sinRequisitos: Array.isArray(s.sinRequisitos) ? s.sinRequisitos.filter((p) => ids.has(p)) : [],
      loot: s.loot.filter((l) => l && typeof l.item === "string" && CALIDADES[l.calidad]
        && (ids.has(l.jugador) || (l.jugador === null && l.categoria === "banco"))),
    }));
  const activos = new Set(jugadores.filter((j) => !j.archivado).map((j) => j.id));
  const cores = (Array.isArray(d.cores) ? d.cores : [])
    .filter((c) => c && typeof c.id === "string" && typeof c.nombre === "string" && [5, 10, 20, 40].includes(c.tam) && Array.isArray(c.lugares))
    .map((c) => ({ id: c.id, nombre: c.nombre, tam: c.tam, lugares: recortar(c.lugares.slice(0, c.tam).map((p) => (activos.has(p) ? p : null))) }));
  return { version: 2, fase: Number(d.fase) || 1, jugadores, sesiones, cores, activa: sesiones.some((s) => s.id === d.activa) ? d.activa : null };
}

function cargar() {
  try {
    const texto = localStorage.getItem(CLAVE);
    return texto ? normalizar(JSON.parse(texto)) : vacio();
  } catch {
    return vacio();
  }
}

function avisar(texto) {
  const p = document.getElementById("aviso");
  p.textContent = texto;
  p.hidden = !texto;
}

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
    avisar("");
  } catch {
    avisar("El navegador no dejó guardar. Exportá una copia antes de cerrar la página.");
  }
  dibujar();
}

// Crea elementos. Los textos van siempre como texto, nunca como HTML.
function h(tag, props = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "color") el.style.setProperty("--clase", v);
    else if (v !== false && v != null) el[k] = v;
  }
  el.append(...hijos.flat().filter((x) => x != null && x !== false));
  return el;
}
const opcion = (value, texto, selected = false) => h("option", { value, selected }, texto);
const campo = (etiqueta, control) => h("label", {}, h("span", {}, etiqueta), control);
const fechaLinda = (f) => f.split("-").reverse().join("/");
function hoy() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
const detalle = (j) => `${RAZAS[j.raza].nombre} · ${CLASES[j.clase].nombre} ${j.spec}`;
const iconoSpec = (j) => CLASES[j.clase].specs.find(([s]) => s === j.spec)?.[2];

/* ---------- Iconos ---------- */

// Los iconos del juego vienen del servidor de Wowhead; si no cargan, la página sigue funcionando.
function icono(nombre, titulo) {
  return h("img", {
    className: "icono", alt: titulo, title: titulo, width: 20, height: 20, hidden: !nombre,
    src: nombre ? `https://wow.zamimg.com/images/wow/icons/medium/${nombre}.jpg` : null,
    onerror: (e) => { e.target.hidden = true; },
  });
}
const FORMAS = {
  Tanque: "M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z",
  Sanador: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  DPS: "M20 2h2v2L11 15l2 2-1.5 1.5-2.5-2.5-4 4-2-2 4-4-2.5-2.5L6 10l2 2z",
};
function iconoRol(rol) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", `rol ${rol.toLowerCase()}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", rol);
  const titulo = document.createElementNS(svg.namespaceURI, "title");
  titulo.textContent = rol;
  const forma = document.createElementNS(svg.namespaceURI, "path");
  forma.setAttribute("d", FORMAS[rol]);
  svg.append(titulo, forma);
  return svg;
}
const iconos = (j) => h("span", { className: "iconos" },
  icono(RAZAS[j.raza].icono, RAZAS[j.raza].nombre),
  icono(CLASES[j.clase].icono, CLASES[j.clase].nombre),
  icono(iconoSpec(j), j.spec),
  iconoRol(j.rol));

/* ---------- Raider.IO ---------- */

// Devuelve el enlace limpio, o "" si no es un perfil de personaje de Raider.IO.
function perfilValido(texto) {
  try {
    const u = new URL(/^https?:/i.test(texto) ? texto : `https://${texto}`);
    const sitio = /(^|\.)(raiderio\.com|raider\.io)$/.test(u.hostname);
    return sitio && /^\/characters\/[^/]+\/[^/]+\/[^/]+/.test(u.pathname) ? `https://${u.hostname}${u.pathname}` : "";
  } catch {
    return "";
  }
}
const nombreDePerfil = (url) => {
  try { return decodeURIComponent(url.split("/")[6]); } catch { return ""; }
};
const enlacePerfil = (j) => j.perfil && h("a", {
  className: "perfil", href: j.perfil, target: "_blank", rel: "noopener noreferrer", title: `Ver a ${j.nombre} en Raider.IO`,
}, "Raider.IO ↗");
const nombreColor = (j) => h("strong", { className: "nombre", color: CLASES[j.clase].color }, j.nombre);

/* ---------- Jugadores ---------- */

function formularioJugador() {
  const j = editando ? jugador(editando) : null;
  const nombre = h("input", { required: true, maxLength: 32, value: j?.nombre ?? "", placeholder: "Nombre del personaje" });
  const raza = h("select", {}, ["Alianza", "Horda"].map((f) => h("optgroup", { label: f },
    Object.entries(RAZAS).filter(([, r]) => r.faccion === f).map(([id, r]) => opcion(id, r.nombre, id === j?.raza)))));
  const clase = h("select");
  const spec = h("select");
  const rol = h("select");
  const perfil = h("input", { value: j?.perfil ?? "", placeholder: "https://forever.raiderio.com/characters/…" });
  const ilvl = h("input", { type: "number", min: 1, max: 999, value: j?.ilvl ?? "", placeholder: "Opcional" });
  const vistaPrevia = h("span", { className: "iconos previa" });
  const pintar = () => {
    const actual = { raza: raza.value, clase: clase.value, spec: spec.value, rol: rol.value };
    vistaPrevia.replaceChildren(iconos(actual));
  };
  // Al pegar el enlace, completa el nombre si está vacío.
  perfil.addEventListener("input", () => {
    const url = perfilValido(perfil.value.trim());
    if (url && !nombre.value.trim()) nombre.value = nombreDePerfil(url);
  });

  const llenarClases = (elegida) => {
    clase.replaceChildren(...RAZAS[raza.value].clases.map((c) => opcion(c, CLASES[c].nombre, c === elegida)));
  };
  const llenarSpecs = (elegida) => {
    spec.replaceChildren(...CLASES[clase.value].specs.map(([s]) => opcion(s, s, s === elegida)));
  };
  const llenarRol = (elegido) => {
    const sugerido = elegido ?? CLASES[clase.value].specs.find(([s]) => s === spec.value)[1];
    rol.replaceChildren(...ROLES.map((r) => opcion(r, r, r === sugerido)));
  };
  llenarClases(j?.clase);
  llenarSpecs(j?.spec);
  llenarRol(j?.rol);
  raza.addEventListener("change", () => { llenarClases(clase.value); llenarSpecs(spec.value); llenarRol(); });
  clase.addEventListener("change", () => { llenarSpecs(); llenarRol(); });
  spec.addEventListener("change", () => llenarRol());
  for (const c of [raza, clase, spec, rol]) c.addEventListener("change", pintar);
  pintar();

  return h("form", {
    className: "panel fila",
    onsubmit: (e) => {
      e.preventDefault();
      const limpio = nombre.value.trim();
      if (!limpio) return;
      if (datos.jugadores.some((o) => !o.archivado && o.id !== editando && o.nombre.toLowerCase() === limpio.toLowerCase())) {
        return avisar(`Ya hay un jugador llamado ${limpio}.`);
      }
      const enlace = perfil.value.trim();
      if (enlace && !perfilValido(enlace)) return avisar("Ese enlace no es un perfil de personaje de Raider.IO.");
      const nuevo = {
        nombre: limpio, raza: raza.value, clase: clase.value, spec: spec.value, rol: rol.value,
        perfil: enlace ? perfilValido(enlace) : "", ilvl: Number(ilvl.value) || null,
      };
      if (j) Object.assign(j, nuevo);
      else datos.jugadores.push({ id: nuevoId(), ...nuevo, base: baseDeIngreso() });
      editando = null;
      guardar();
      document.querySelector("#vista form input").focus();
    },
  },
    campo("Nombre", nombre), campo("Raza", raza), campo("Clase", clase), campo("Especialización", spec), campo("Rol", rol),
    campo("Perfil de Raider.IO", perfil), campo("ILVL", ilvl), vistaPrevia,
    h("button", { className: "principal" }, j ? "Guardar cambios" : "Agregar jugador"),
    j && h("button", { type: "button", onclick: () => { editando = null; dibujar(); } }, "Cancelar"),
  );
}

function borrarJugador(j) {
  if (!confirm(`¿Sacar a ${j.nombre} del plantel?`)) return;
  // Si tiene historial se archiva, para no romper las sesiones viejas.
  if (datos.sesiones.some((s) => s.participantes.includes(j.id))) j.archivado = true;
  else datos.jugadores = datos.jugadores.filter((o) => o.id !== j.id);
  for (const c of datos.cores) c.lugares = recortar(c.lugares.map((p) => (p === j.id ? null : p)));
  if (editando === j.id) editando = null;
  guardar();
}

function vistaJugadores() {
  const lista = datos.jugadores.filter((j) => !j.archivado).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return [
    formularioJugador(),
    h("h2", {}, `Plantel (${lista.length})`),
    lista.length
      ? h("ul", { className: "lista" }, lista.map((j) => h("li", {},
          iconos(j), nombreColor(j), h("span", { className: "suave" }, detalle(j)),
          j.ilvl && h("span", { className: "ilvl" }, `ILVL ${j.ilvl}`), enlacePerfil(j),
          h("span", { className: "botones" },
            h("button", { type: "button", onclick: () => { editando = j.id; dibujar(); } }, "Editar"),
            h("button", { type: "button", onclick: () => borrarJugador(j) }, "Sacar")))))
      : h("p", { className: "suave" }, "Todavía no hay jugadores. Cargá el primero arriba."),
  ];
}

/* ---------- Sesión ---------- */

function formularioNuevaSesion() {
  nuevaSesion ??= { fecha: hoy(), instancia: RAIDS[0].id, core: "" };
  const n = nuevaSesion;
  return h("form", {
    className: "panel fila",
    onsubmit: (e) => {
      e.preventDefault();
      const s = { id: nuevoId(), fecha: n.fecha, instancia: n.instancia, fase: datos.fase, participantes: [], sinRequisitos: [], loot: [] };
      datos.sesiones.push(s);
      datos.activa = s.id;
      nuevaSesion = null;
      const core = datos.cores.find((c) => c.id === n.core);
      if (core) return cargarCore(s, core);
      guardar();
    },
  },
    campo("Fecha", h("input", { type: "date", required: true, value: n.fecha, onchange: (e) => { n.fecha = e.target.value; } })),
    campoCombo("Raid o dungeon", {
      valor: n.instancia, placeholder: "Escribí en español o inglés",
      opciones: INSTANCIAS.map((i) => ({
        valor: i.id, texto: i.nombre, buscar: buscarInstancia(i),
        sub: `${i.en} · ${i.nivel ? `nivel ${i.nivel}` : `raid de ${i.tam}`}`,
      })),
      alElegir: (v) => { if (v) n.instancia = v; dibujar(); },
    }),
    datos.cores.length > 0 && campo("Core", h("select", { onchange: (e) => { n.core = e.target.value; } },
      opcion("", "Sin core", !n.core), datos.cores.map((c) => opcion(c.id, c.nombre, c.id === n.core)))),
    h("button", { className: "principal" }, "Empezar sesión"));
}

// Los 5 lugares de cada grupo. Se puede arrastrar un jugador a otro lugar para moverlo.
function banda(lugares, tam, { alQuitar, alMover, items = () => 0 }) {
  const grupos = [];
  for (let g = 0; g < tam / 5; g++) {
    const fichas = [];
    for (let i = 0; i < 5; i++) {
      const n = g * 5 + i;
      const j = lugares[n] && jugador(lugares[n]);
      const destino = {
        ondragover: (e) => { e.preventDefault(); },
        ondrop: (e) => {
          e.preventDefault();
          const desde = e.dataTransfer.getData("text/lugar");
          if (desde !== "" && Number(desde) !== n) alMover(Number(desde), n);
        },
      };
      if (!j) { fichas.push(h("li", { className: "libre", ...destino }, "Libre")); continue; }
      const cuantos = items(j);
      fichas.push(h("li", {
        color: CLASES[j.clase].color, title: `${detalle(j)} · ${j.rol}`, draggable: true,
        ondragstart: (e) => { e.dataTransfer.setData("text/lugar", String(n)); }, ...destino,
      },
        icono(CLASES[j.clase].icono, CLASES[j.clase].nombre), icono(iconoSpec(j), j.spec), iconoRol(j.rol),
        j.perfil
          ? h("a", { className: "nombre", color: CLASES[j.clase].color, href: j.perfil, target: "_blank", rel: "noopener noreferrer" }, j.nombre)
          : nombreColor(j),
        j.ilvl && h("span", { className: "suave" }, String(j.ilvl)),
        cuantos > 0 && h("span", { className: "cuenta", title: "Items recibidos" }, String(cuantos)),
        h("button", { type: "button", className: "quitar", title: `Quitar a ${j.nombre}`, onclick: () => alQuitar(j) }, "×")));
    }
    grupos.push(h("div", { className: "grupo" }, h("h3", {}, `Grupo ${g + 1}`), h("ul", {}, fichas)));
  }
  return h("div", { className: "banda" }, grupos);
}

function mover(lugares, desde, hasta) {
  const l = [...lugares];
  while (l.length <= Math.max(desde, hasta)) l.push(null);
  [l[desde], l[hasta]] = [l[hasta], l[desde]];
  return recortar(l);
}

function agregadores(lugares, tam, alSumar) {
  const libres = datos.jugadores.filter((j) => !j.archivado && !lugares.includes(j.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (presentes(lugares).length >= tam) return h("p", { className: "suave" }, "Banda completa.");
  if (!libres.length) {
    return h("p", { className: "suave" }, "No quedan jugadores sin sumar. ",
      h("button", { type: "button", onclick: () => ir("jugadores") }, "Cargar jugadores"));
  }
  return h("div", { className: "fichas" },
    h("span", { className: "suave" }, "Sumar:"),
    libres.map((j) => h("button", {
      type: "button", color: CLASES[j.clase].color, className: "ficha", title: detalle(j),
      onclick: () => alSumar(j),
    }, icono(CLASES[j.clase].icono, CLASES[j.clase].nombre), j.nombre)));
}

function resumen(lugares, tam) {
  const lista = presentes(lugares).map(jugador);
  return h("p", { className: "resumen" }, `${lista.length} / ${tam} jugadores`,
    ROLES.map((r) => h("span", { className: "conteo" }, iconoRol(r), `${r}: ${lista.filter((j) => j.rol === r).length}`)));
}

/* ---------- Cores ---------- */

// Copia la formación del core a la sesión. No toca el core.
function cargarCore(s, core) {
  const { tam } = instancia(s.instancia);
  const lugares = recortar(core.lugares.slice(0, tam));
  const conLoot = s.loot.find((l) => l.jugador && !lugares.includes(l.jugador));
  if (conLoot) {
    guardar();
    return avisar(`${jugador(conLoot.jugador).nombre} ya tiene items en esta sesión y no está en ese core. Sacalo de la banda primero.`);
  }
  s.participantes = lugares;
  s.core = core.id;
  guardar();
  const afuera = presentes(core.lugares.slice(tam)).length;
  if (afuera) avisar(`El core es de ${core.tam} y esta instancia de ${tam}: quedaron ${afuera} afuera.`);
}

function crearCore(nombre, tam, lugares) {
  const limpio = nombre.trim();
  if (!limpio) return null;
  if (datos.cores.some((c) => c.nombre.toLowerCase() === limpio.toLowerCase())) {
    avisar(`Ya hay un core llamado ${limpio}.`);
    return null;
  }
  const core = { id: nuevoId(), nombre: limpio, tam, lugares: recortar(lugares) };
  datos.cores.push(core);
  return core;
}

const nombreCore = () => h("input", { required: true, maxLength: 32, placeholder: "Ej: Core martes" });

function editorCore(c) {
  const nombre = h("input", { value: c.nombre, maxLength: 32, required: true });
  return [
    h("form", {
      className: "fila",
      onsubmit: (e) => {
        e.preventDefault();
        const limpio = nombre.value.trim();
        if (!limpio) return;
        if (datos.cores.some((o) => o !== c && o.nombre.toLowerCase() === limpio.toLowerCase())) return avisar(`Ya hay un core llamado ${limpio}.`);
        c.nombre = limpio;
        guardar();
      },
    },
      campo("Nombre del core", nombre),
      h("button", {}, "Cambiar nombre"),
      h("button", {
        type: "button",
        onclick: () => {
          if (!confirm(`¿Borrar el core ${c.nombre}? Los jugadores y las sesiones no se tocan.`)) return;
          datos.cores = datos.cores.filter((o) => o !== c);
          coreAbierto = null;
          guardar();
        },
      }, "Borrar core")),
    resumen(c.lugares, c.tam),
    agregadores(c.lugares, c.tam, (j) => { sumar(c.lugares, j.id); guardar(); }),
    banda(c.lugares, c.tam, {
      alQuitar: (j) => { c.lugares = recortar(c.lugares.map((p) => (p === j.id ? null : p))); guardar(); },
      alMover: (a, b) => { c.lugares = mover(c.lugares, a, b); guardar(); },
    }),
  ];
}

function vistaCores() {
  const nombre = nombreCore();
  const tam = h("select", {}, [5, 10, 20, 40].map((t) => opcion(t, `${t} jugadores`, t === 10)));
  return [
    h("h2", {}, `Cores (${datos.cores.length})`),
    h("form", {
      className: "panel fila",
      onsubmit: (e) => {
        e.preventDefault();
        const core = crearCore(nombre.value, Number(tam.value), []);
        if (core) { coreAbierto = core.id; guardar(); }
      },
    }, campo("Nombre del core nuevo", nombre), campo("Tamaño", tam), h("button", {}, "Crear core")),
    datos.cores.map((c) => h("div", { className: "panel" },
      h("div", { className: "titulo" },
        h("strong", {}, `${c.nombre} · ${presentes(c.lugares).length} / ${c.tam}`),
        h("button", { type: "button", onclick: () => { coreAbierto = coreAbierto === c.id ? null : c.id; dibujar(); } },
          coreAbierto === c.id ? "Listo" : "Editar")),
      coreAbierto === c.id && editorCore(c))),
  ];
}

// Barra de la sesión: cargar un core, ver quién falta y guardar la formación.
function barraCore(s) {
  const { tam } = instancia(s.instancia);
  const core = datos.cores.find((c) => c.id === s.core);
  const elegido = h("select", {}, datos.cores.map((c) => opcion(c.id, `${c.nombre} (${presentes(c.lugares).length})`, c === core)));
  const nombre = nombreCore();
  const nombres = (ids) => ids.map((id) => jugador(id).nombre).join(", ");
  const faltan = core ? presentes(core.lugares).filter((id) => !s.participantes.includes(id)) : [];
  const suplentes = core ? presentes(s.participantes).filter((id) => !core.lugares.includes(id)) : [];
  // Un core más grande que la instancia no se pisa: se perderían los que no entran.
  const cambiado = core && core.tam <= tam && JSON.stringify(recortar(core.lugares)) !== JSON.stringify(recortar(s.participantes));
  return h("div", { className: "panel" },
    h("div", { className: "fila" },
      datos.cores.length > 0 && campo("Core", elegido),
      datos.cores.length > 0 && h("button", {
        type: "button",
        onclick: () => {
          const nuevo = datos.cores.find((c) => c.id === elegido.value);
          if (presentes(s.participantes).length && !confirm(`Se reemplaza la banda actual por ${nuevo.nombre}. ¿Seguir?`)) return;
          cargarCore(s, nuevo);
        },
      }, "Cargar core"),
      h("form", {
        className: "fila crear",
        onsubmit: (e) => {
          e.preventDefault();
          if (!presentes(s.participantes).length) return avisar("Sumá jugadores antes de guardar el core.");
          const nuevo = crearCore(nombre.value, tam, s.participantes);
          if (nuevo) { s.core = nuevo.id; guardar(); }
        },
      }, campo("Guardar esta banda como core", nombre), h("button", {}, "Guardar core"))),
    core && h("p", { className: "suave" },
      `Core: ${core.nombre}. `,
      faltan.length ? `Faltan: ${nombres(faltan)}. ` : "No falta nadie. ",
      suplentes.length > 0 && `Suplentes: ${nombres(suplentes)}. `),
    cambiado && h("button", {
      type: "button",
      onclick: () => {
        if (!confirm(`¿Dejar ${core.nombre} como está armada esta banda?`)) return;
        core.lugares = recortar(s.participantes);
        guardar();
      },
    }, `Guardar estos cambios en ${core.nombre}`));
}

function vistaSesion() {
  const s = datos.sesiones.find((o) => o.id === datos.activa);
  if (!s) return [h("h2", {}, "Nueva sesión"), formularioNuevaSesion(), h("h2", {}, "Importar del juego"), panelImportar(), vistaCores()].flat();
  const inst = instancia(s.instancia);
  const items = (j) => s.loot.filter((l) => l.jugador === j.id).length;
  return [
    h("div", { className: "titulo" },
      h("h2", {}, `${inst.nombre} · ${fechaLinda(s.fecha)}`),
      h("button", { type: "button", onclick: () => { datos.activa = null; guardar(); } }, "Cerrar sesión")),
    barraCore(s),
    resumen(s.participantes, inst.tam),
    agregadores(s.participantes, inst.tam, (j) => { sumar(s.participantes, j.id); guardar(); }),
    banda(s.participantes, inst.tam, {
      items,
      alQuitar: (j) => {
        const cuantos = items(j);
        if (cuantos && !confirm(`${j.nombre} tiene ${cuantos} item(s) anotados en esta sesión. ¿Quitarlo y borrarlos?`)) return;
        s.participantes = recortar(s.participantes.map((p) => (p === j.id ? null : p)));
        s.loot = s.loot.filter((l) => l.jugador !== j.id);
        guardar();
      },
      alMover: (a, b) => { s.participantes = mover(s.participantes, a, b); guardar(); },
    }),
    ...vistaMetricas(s),
    h("h2", {}, "Loot"),
    formularioLoot(s),
    tablaLoot(s, true),
  ];
}

/* ---------- Historial ---------- */

function vistaHistorial() {
  if (!datos.sesiones.length) return [h("p", { className: "suave" }, "Todavía no hay sesiones.")];
  const totales = datos.jugadores.map((j) => ({
    j,
    sesiones: datos.sesiones.filter((s) => s.participantes.includes(j.id)).length,
    items: datos.sesiones.reduce((n, s) => n + s.loot.filter((l) => l.jugador === j.id).length, 0),
  })).filter((t) => t.sesiones).sort((a, b) => b.items - a.items || a.j.nombre.localeCompare(b.j.nombre));

  const banco = datos.sesiones.flatMap((s) => s.loot.filter((l) => !l.jugador).map((l) => ({ fecha: s.fecha, item: l.item })));

  return [
    h("h2", {}, "Reparto por jugador"),
    h("div", { className: "tabla" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Jugador", "Sesiones", "Items"].map((t) => h("th", {}, t)))),
      h("tbody", {}, totales.map((t) => h("tr", {},
        h("td", {}, nombreColor(t.j)), h("td", {}, String(t.sesiones)), h("td", {}, String(t.items))))))),
    h("h2", {}, "Banco de la guild (desencantados)"),
    banco.length
      ? h("ul", { className: "lista" }, banco.map((b) => h("li", {}, h("span", { className: "suave" }, fechaLinda(b.fecha)), b.item)))
      : h("p", { className: "suave" }, "Nada todavía."),
    h("h2", {}, "Sesiones"),
    [...datos.sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((s) => h("details", { className: "panel" },
      h("summary", {}, `${fechaLinda(s.fecha)} · ${instancia(s.instancia).nombre} — ${presentes(s.participantes).length} jugadores, ${s.loot.length} items`),
      h("p", { className: "fichas" }, presentes(s.participantes).map(jugador).map((j) => nombreColor(j))),
      tablaLoot(s, false),
      vistaMetricas(s),
      h("div", { className: "botones" },
        h("button", { type: "button", onclick: () => { datos.activa = s.id; vista = "sesion"; guardar(); } }, "Editar"),
        h("button", {
          type: "button",
          onclick: () => {
            if (!confirm("¿Borrar esta sesión y su loot? No se puede deshacer.")) return;
            datos.sesiones = datos.sesiones.filter((o) => o !== s);
            if (datos.activa === s.id) datos.activa = null;
            guardar();
          },
        }, "Borrar")))),
  ];
}

/* ---------- General ---------- */

function dibujar() {
  const vistas = { sesion: vistaSesion, jugadores: vistaJugadores, contadores: vistaContadores, historial: vistaHistorial };
  document.getElementById("vista").replaceChildren(...vistas[vista]().flat());
  for (const b of document.querySelectorAll("#pestanas button")) b.classList.toggle("activa", b.dataset.vista === vista);
}

function ir(destino) {
  vista = destino;
  editando = null;
  avisar("");
  dibujar();
}

document.getElementById("pestanas").addEventListener("click", (e) => {
  if (e.target.dataset.vista) ir(e.target.dataset.vista);
});

document.getElementById("exportar").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  h("a", { href: url, download: `anotador-wow-${hoy()}.json` }).click();
  URL.revokeObjectURL(url);
});

const archivo = document.getElementById("archivo");
document.getElementById("importar").addEventListener("click", () => archivo.click());
archivo.addEventListener("change", async () => {
  const f = archivo.files[0];
  archivo.value = "";
  if (!f) return;
  try {
    const nuevos = normalizar(JSON.parse(await f.text()));
    if (!confirm(`La copia tiene ${nuevos.jugadores.length} jugadores y ${nuevos.sesiones.length} sesiones y ${nuevos.cores.length} cores. Reemplaza todo lo que hay ahora. ¿Seguir?`)) return;
    datos = nuevos;
    editando = null;
    coreAbierto = null;
    guardar();
  } catch {
    avisar("Ese archivo no es una copia del anotador.");
  }
});

// Si la página está abierta en dos pestañas, que no se pisen entre sí.
window.addEventListener("storage", (e) => {
  if (e.key === CLAVE) { datos = cargar(); editando = null; dibujar(); }
});

dibujar();
