// Pestaña Cores: la ficha de cada core con sus integrantes, métricas y corridas.

let pestanaCore = "integrantes";
const filtroCore = { instancia: "", jefe: "todo", corridas: 4, medida: "segundo" };

const esGrupo = (c) => c.tam === 5; // un grupo de mazmorra; los de 10, 20 y 40 son bandas
const porFecha = (a, b) => b.fecha.localeCompare(a.fecha) || (b.juego ?? 0) - (a.juego ?? 0);
const sesionesDelCore = (c) => datos.sesiones.filter((s) => s.core === c.id).sort(porFecha);

function abrirCore(id) {
  coreAbierto = id;
  pestanaCore = "integrantes";
  Object.assign(filtroCore, { instancia: "", jefe: "todo" });
  avisar("");
  dibujar();
}

function tarjetaCore(c) {
  const corridas = sesionesDelCore(c).length;
  return h("button", { type: "button", className: "panel tarjeta", onclick: () => abrirCore(c.id) },
    h("strong", {}, c.nombre),
    h("span", { className: "suave" }, `${presentes(c.lugares).length} / ${c.tam} jugadores · ${corridas} ${corridas === 1 ? "corrida" : "corridas"}`));
}

function listaCores() {
  const nombre = nombreCore();
  const tam = h("select", {},
    [[5, "Grupo de mazmorra (5)"], [10, "Banda de 10"], [20, "Banda de 20"], [40, "Banda de 40"]]
      .map(([t, texto]) => opcion(t, texto, t === 10)));
  const seccion = (titulo, lista) => lista.length > 0 && [h("h2", {}, `${titulo} (${lista.length})`), h("div", { className: "tarjetas" }, lista.map(tarjetaCore))];
  return [
    h("h2", {}, "Nuevo core"),
    h("form", {
      className: "panel fila",
      onsubmit: (e) => {
        e.preventDefault();
        const core = crearCore(nombre.value, Number(tam.value), []);
        if (!core) return;
        abrirCore(core.id);
        guardar();
      },
    }, campo("Nombre", nombre), campo("Tipo", tam), h("button", {}, "Crear core")),
    seccion("Bandas", datos.cores.filter((c) => !esGrupo(c))),
    seccion("Grupos de mazmorra", datos.cores.filter(esGrupo)),
  ].flat().filter(Boolean);
}

function metricasCore(c) {
  const conDatos = sesionesDelCore(c).filter((s) => s.metricas?.length);
  if (!conDatos.length) {
    return [h("p", { className: "suave" }, "Este core todavía no tiene métricas. Importá una corrida del juego desde Sesión, o vinculá una desde Corridas.")];
  }
  const f = filtroCore;
  const instancias = [...new Set(conDatos.map((s) => s.instancia))];
  if (!instancias.includes(f.instancia)) f.instancia = instancias[0];
  const deInstancia = conDatos.filter((s) => s.instancia === f.instancia);
  const usadas = f.corridas ? deInstancia.slice(0, f.corridas) : deInstancia;
  const jefes = [...new Set(deInstancia.flatMap((s) => s.metricas.map((k) => k.jefe).filter(Boolean)))];
  if (!["todo", "jefes"].includes(f.jefe) && !jefes.includes(f.jefe)) f.jefe = "todo";
  const filtrar = (s) => s.metricas.filter((k) => (f.jefe === "todo" ? true : f.jefe === "jefes" ? k.jefe : k.jefe === f.jefe));
  const porCorrida = usadas.map(filtrar);
  const combates = porCorrida.flat();
  const segundos = combates.reduce((n, k) => n + k.dura, 0);

  // A cada jugador se le cuenta solo el tiempo de las corridas en las que estuvo, así un suplente no queda en desventaja.
  const tiempos = new Map();
  for (const lista of porCorrida) {
    const dura = lista.reduce((n, k) => n + k.dura, 0);
    const vistos = new Set(lista.flatMap((k) => [k.dano, k.cura, k.recibido, ...EXTRAS.map((e) => k[e] ?? [])].flat().map((x) => x.n)));
    for (const n of vistos) tiempos.set(n, (tiempos.get(n) ?? 0) + dura);
  }
  const filas = (clave) => sumarCombates(combates, clave).map((x) => ({ ...x, s: tiempos.get(x.n) }));
  const segundo = f.medida === "segundo";
  const elegir = (etiqueta, clave, opciones, leer = (v) => v) => campo(etiqueta, h("select", {
    onchange: (e) => { f[clave] = leer(e.target.value); dibujar(); },
  }, opciones.map(([v, texto]) => opcion(v, texto, v === f[clave]))));

  return [
    h("div", { className: "fila" },
      elegir("Dungeon o raid", "instancia", instancias.map((i) => [i, instancia(i).nombre])),
      elegir("Combates", "jefe", [["todo", "Todos los combates"], ["jefes", "Solo jefes"], ...jefes.map((j) => [j, j])]),
      elegir("Corridas", "corridas", [[1, "La última"], [4, "Últimas 4"], [8, "Últimas 8"], [0, "Todas"]], Number),
      elegir("Ordenar por", "medida", [["segundo", "Por segundo (DPS / HPS)"], ["total", "Total hecho"]])),
    h("p", { className: "suave" }, `${usadas.length} ${usadas.length === 1 ? "corrida" : "corridas"} · ${combates.length} combates · ${tiempo(segundos)} en combate`),
    combates.length
      ? [h("div", { className: "graficas" },
          barras("Daño", filas("dano"), segundos, "DPS", segundo),
          barras("Curación", filas("cura"), segundos, "HPS", segundo)),
        tablaTanqueo(combates, (n) => tiempos.get(n))]
      : h("p", { className: "suave" }, "No hay combates con ese filtro."),
  ];
}

function corridasCore(c) {
  const propias = sesionesDelCore(c);
  // Un grupo de mazmorra solo junta dungeons, y una banda solo raids.
  const sueltas = datos.sesiones.filter((s) => s.core !== c.id && (instancia(s.instancia).tam === 5) === esGrupo(c)).sort(porFecha);
  const nombreDe = (s) => `${fechaLinda(s.fecha)} · ${instancia(s.instancia).nombre}`;
  const elegida = h("select", {}, sueltas.map((s) => {
    const otro = datos.cores.find((o) => o.id === s.core);
    return opcion(s.id, `${nombreDe(s)}${otro ? ` (ahora en ${otro.nombre})` : ""}`);
  }));
  return [
    sueltas.length > 0 && h("form", {
      className: "panel fila",
      onsubmit: (e) => {
        e.preventDefault();
        datos.sesiones.find((s) => s.id === elegida.value).core = c.id;
        guardar();
      },
    }, campo("Sumar una sesión ya cargada", elegida), h("button", {}, "Vincular")),
    propias.length
      ? h("ul", { className: "lista" }, propias.map((s) => {
          const combates = s.metricas ?? [];
          const segundos = combates.reduce((n, k) => n + k.dura, 0);
          const dano = sumarCombates(combates, "dano").reduce((n, x) => n + x.t, 0);
          return h("li", {},
            h("strong", {}, nombreDe(s)),
            h("span", { className: "suave" }, combates.length
              ? `${combates.filter((k) => k.jefe).length} jefes · ${tiempo(segundos)} en combate${segundos ? ` · ${numero(dano / segundos)} DPS del grupo` : ""}`
              : "Sin métricas"),
            h("span", { className: "botones" },
              h("button", { type: "button", onclick: () => { datos.activa = s.id; vista = "sesion"; guardar(); } }, "Abrir"),
              h("button", { type: "button", onclick: () => { delete s.core; guardar(); } }, "Desvincular")));
        }))
      : h("p", { className: "suave" }, "Todavía no hay corridas en este core."),
  ];
}

function fichaCore(c) {
  const partes = [["integrantes", "Integrantes"], ["metricas", "Métricas"], ["corridas", "Corridas"]];
  const contenido = { integrantes: editorCore, metricas: metricasCore, corridas: corridasCore };
  return [
    h("div", { className: "titulo" },
      h("h2", {}, `${c.nombre} · ${esGrupo(c) ? "Grupo de mazmorra" : `Banda de ${c.tam}`}`),
      h("button", { type: "button", onclick: () => abrirCore(null) }, "Volver a los cores")),
    h("div", { className: "subpestanas" }, partes.map(([id, texto]) => h("button", {
      type: "button", className: id === pestanaCore ? "activa" : "",
      onclick: () => { pestanaCore = id; avisar(""); dibujar(); },
    }, texto))),
    contenido[pestanaCore](c),
  ].flat(2).filter(Boolean);
}

function vistaCores() {
  const c = datos.cores.find((o) => o.id === coreAbierto);
  return c ? fichaCore(c) : listaCores();
}
