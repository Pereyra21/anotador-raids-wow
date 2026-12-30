// Desplegable que se filtra al escribir. Ignora mayúsculas y acentos.
const plano = (t) => String(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const MAXIMO = 80;

// opciones: [{ valor, texto, sub, buscar, icono, color }]. libre(texto) permite usar algo que no está en la lista.
function combo({ id, opciones, valor = "", texto, placeholder, alElegir, libre }) {
  const actual = texto ?? opciones.find((o) => o.valor === valor)?.texto ?? "";
  const input = h("input", { id, value: actual, placeholder, autocomplete: "off", role: "combobox", ariaExpanded: "false" });
  const lista = h("ul", { className: "opciones", hidden: true, role: "listbox" });
  let visibles = [];
  let marcada = 0;

  const cerrar = () => { lista.hidden = true; input.ariaExpanded = "false"; };
  const elegir = (o) => {
    cerrar();
    input.value = o.texto;
    alElegir(o.valor, o);
  };
  const marcar = (i) => {
    marcada = Math.max(0, Math.min(i, visibles.length - 1));
    [...lista.querySelectorAll("[role=option]")].forEach((li, n) => li.classList.toggle("marcada", n === marcada));
    lista.querySelector(".marcada")?.scrollIntoView({ block: "nearest" });
  };
  const filtrar = (consulta) => {
    const palabras = plano(consulta).split(/\s+/).filter(Boolean);
    const halladas = opciones.filter((o) => {
      const donde = plano(`${o.texto} ${o.buscar ?? ""}`);
      return palabras.every((p) => donde.includes(p));
    });
    visibles = halladas.slice(0, MAXIMO);
    const escrito = consulta.trim();
    if (libre && escrito && !halladas.some((o) => plano(o.texto) === plano(escrito))) {
      visibles.push({ ...libre(escrito), texto: escrito, sub: "No está en la lista: anotarlo así" });
    }
    lista.replaceChildren(...visibles.map((o) => h("li", {
      role: "option",
      onmousedown: (e) => { e.preventDefault(); elegir(o); },
    },
      o.icono && icono(o.icono, ""),
      h("span", {}, h("span", { className: o.color ? "item" : "", color: o.color }, o.texto), o.sub && h("small", {}, o.sub)))),
      ...(halladas.length > MAXIMO ? [h("li", { className: "mas" }, `Hay ${halladas.length - MAXIMO} más: seguí escribiendo.`)] : []),
      ...(visibles.length ? [] : [h("li", { className: "mas" }, "Sin resultados.")]));
    lista.hidden = false;
    input.ariaExpanded = "true";
    marcar(0);
  };

  input.addEventListener("focus", () => { input.select(); filtrar(""); });
  input.addEventListener("click", () => { if (lista.hidden) filtrar(""); });
  input.addEventListener("input", () => filtrar(input.value));
  input.addEventListener("blur", () => {
    if (lista.hidden) return;
    cerrar();
    if (!input.value.trim() && actual) alElegir("");
    else input.value = actual;
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (lista.hidden) filtrar("");
      else marcar(marcada + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && !lista.hidden) {
      e.preventDefault();
      if (visibles[marcada]) elegir(visibles[marcada]);
    } else if (e.key === "Escape") {
      cerrar();
      input.value = actual;
    }
  });
  return h("div", { className: "combo" }, input, lista);
}

const campoCombo = (etiqueta, props) => h("div", { className: "campo" }, h("span", {}, etiqueta), combo(props));
