const CLAVE = "anotador-wow-forever";
const vacio = () => ({ version: 2, fase: 1, jugadores: [], sesiones: [], activa: null });
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const instancia = (id) => INSTANCIAS.find((i) => i.id === id);
const jugador = (id) => datos.jugadores.find((j) => j.id === id);

let datos = cargar();
let vista = "sesion";
let editando = null; // id del jugador que se está editando
let nuevaSesion = null; // fecha y raid elegidas antes de empezar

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
      participantes: s.participantes.filter((p) => ids.has(p)),
      sinRequisitos: Array.isArray(s.sinRequisitos) ? s.sinRequisitos.filter((p) => ids.has(p)) : [],
      loot: s.loot.filter((l) => l && typeof l.item === "string" && CALIDADES[l.calidad]
        && (ids.has(l.jugador) || (l.jugador === null && l.categoria === "banco"))),
    }));
  return { version: 2, fase: Number(d.fase) || 1, jugadores, sesiones, activa: sesiones.some((s) => s.id === d.activa) ? d.activa : null };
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
  nuevaSesion ??= { fecha: hoy(), instancia: RAIDS[0].id };
  const n = nuevaSesion;
  return h("form", {
    className: "panel fila",
    onsubmit: (e) => {
      e.preventDefault();
      const s = { id: nuevoId(), fecha: n.fecha, instancia: n.instancia, fase: datos.fase, participantes: [], sinRequisitos: [], loot: [] };
      datos.sesiones.push(s);
      datos.activa = s.id;
      nuevaSesion = null;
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
    h("button", { className: "principal" }, "Empezar sesión"));
}

function banda(s) {
  const { tam } = instancia(s.instancia);
  const presentes = s.participantes.map(jugador);
  const grupos = [];
  for (let g = 0; g < tam / 5; g++) {
    const lugares = [];
    for (let i = 0; i < 5; i++) {
      const j = presentes[g * 5 + i];
      if (!j) { lugares.push(h("li", { className: "libre" }, "Libre")); continue; }
      const items = s.loot.filter((l) => l.jugador === j.id).length;
      lugares.push(h("li", { color: CLASES[j.clase].color, title: `${detalle(j)} · ${j.rol}` },
        icono(CLASES[j.clase].icono, CLASES[j.clase].nombre), icono(iconoSpec(j), j.spec), iconoRol(j.rol),
        j.perfil
          ? h("a", { className: "nombre", color: CLASES[j.clase].color, href: j.perfil, target: "_blank", rel: "noopener noreferrer" }, j.nombre)
          : nombreColor(j),
        j.ilvl && h("span", { className: "suave" }, String(j.ilvl)),
        items > 0 && h("span", { className: "cuenta", title: "Items recibidos" }, String(items)),
        h("button", {
          type: "button", className: "quitar", title: `Quitar a ${j.nombre}`,
          onclick: () => {
            if (items && !confirm(`${j.nombre} tiene ${items} item(s) anotados en esta sesión. ¿Quitarlo y borrarlos?`)) return;
            s.participantes = s.participantes.filter((p) => p !== j.id);
            s.loot = s.loot.filter((l) => l.jugador !== j.id);
            guardar();
          },
        }, "×")));
    }
    grupos.push(h("div", { className: "grupo" }, h("h3", {}, `Grupo ${g + 1}`), h("ul", {}, lugares)));
  }
  return h("div", { className: "banda" }, grupos);
}

function agregadores(s) {
  const { tam } = instancia(s.instancia);
  const libres = datos.jugadores.filter((j) => !j.archivado && !s.participantes.includes(j.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (s.participantes.length >= tam) return h("p", { className: "suave" }, "Banda completa.");
  if (!libres.length) {
    return h("p", { className: "suave" }, "No quedan jugadores sin sumar. ",
      h("button", { type: "button", onclick: () => ir("jugadores") }, "Cargar jugadores"));
  }
  return h("div", { className: "fichas" },
    h("span", { className: "suave" }, "Sumar:"),
    libres.map((j) => h("button", {
      type: "button", color: CLASES[j.clase].color, className: "ficha", title: detalle(j),
      onclick: () => { s.participantes.push(j.id); guardar(); },
    }, icono(CLASES[j.clase].icono, CLASES[j.clase].nombre), j.nombre)));
}

function vistaSesion() {
  const s = datos.sesiones.find((o) => o.id === datos.activa);
  if (!s) return [h("h2", {}, "Nueva sesión"), formularioNuevaSesion()];
  const inst = instancia(s.instancia);
  const presentes = s.participantes.map(jugador);
  return [
    h("div", { className: "titulo" },
      h("h2", {}, `${inst.nombre} · ${fechaLinda(s.fecha)}`),
      h("button", { type: "button", onclick: () => { datos.activa = null; guardar(); } }, "Cerrar sesión")),
    h("p", { className: "resumen" }, `${presentes.length} / ${inst.tam} jugadores`,
      ROLES.map((r) => h("span", { className: "conteo" }, iconoRol(r), `${r}: ${presentes.filter((j) => j.rol === r).length}`))),
    agregadores(s),
    banda(s),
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
      h("summary", {}, `${fechaLinda(s.fecha)} · ${instancia(s.instancia).nombre} — ${s.participantes.length} jugadores, ${s.loot.length} items`),
      h("p", { className: "fichas" }, s.participantes.map(jugador).map((j) => nombreColor(j))),
      tablaLoot(s, false),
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
    if (!confirm(`La copia tiene ${nuevos.jugadores.length} jugadores y ${nuevos.sesiones.length} sesiones. Reemplaza todo lo que hay ahora. ¿Seguir?`)) return;
    datos = nuevos;
    editando = null;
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
