// Menu editor (owner/admin). Prices here are what the DB charges; keep js/data.js in sync.
import { sb, S, $, $$, esc, toast, errMsg } from "../lib.js";
export async function mount(el) {
  async function load() {
    const { data } = await sb.from("menu_items").select("*").order("sort");
    S.menu = data || [];
    el.innerHTML = `<p class="card">⚠️ La web muestra los precios de <code>js/data.js</code> y la base cobra los de esta tabla. Si cambiás un precio acá, cambialo también en <code>js/data.js</code> (o regenerá el seed).</p>
      <div class="toolbar"><label>Buscar<input id="mq"></label></div>
      <div class="scroll"><table><tr><th>Producto</th><th>Tipo</th><th>Descripción</th><th>Precio</th><th>Activo</th><th>Sin carne</th><th></th></tr>${S.menu.map((m) => `<tr data-id="${m.id}"><td><input data-f="name" value="${esc(m.name)}"></td><td>${esc(m.kind)}</td><td><input data-f="description" value="${esc(m.description || "")}" style="min-width:260px"></td><td><input type="number" min="0" step="0.5" data-f="price" value="${m.price}" style="width:90px"></td><td><input type="checkbox" data-f="active" ${m.active ? "checked" : ""}></td><td><input type="checkbox" data-f="veg" ${m.veg ? "checked" : ""}></td><td><button class="btn btn--sm btn--dark" data-save>Guardar</button></td></tr>`).join("")}</table></div>`;
    $("#mq", el).addEventListener("input", (e) => { const q = e.target.value.toLowerCase(); $$("tr[data-id]", el).forEach((tr) => (tr.hidden = q && !$("[data-f=name]", tr).value.toLowerCase().includes(q))); });
    $$("tr[data-id]", el).forEach((tr) => $("[data-save]", tr).addEventListener("click", async () => {
      const p = {}; $$("[data-f]", tr).forEach((f) => (p[f.dataset.f] = f.type === "checkbox" ? f.checked : f.type === "number" ? Number(f.value) : f.value));
      const { error } = await sb.from("menu_items").update(p).eq("id", tr.dataset.id);
      if (error) toast(errMsg(error)); else toast("Guardado · acordate de data.js");
    }));
  }
  await load();
}
