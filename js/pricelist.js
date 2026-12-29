import { generateId } from "./storage.js";
import { money } from "./bill-utils.js";
import {
  CATEGORIES,
  GST_SLABS,
  ROOM_GST_LIMIT,
  loadCatalog,
  saveCatalog,
  resetCatalog,
  resolveGstRate,
} from "./catalog.js";

const $ = (id) => document.getElementById(id);
const form = $("itemForm");
const rows = $("itemRows");

let items = loadCatalog();
let editingId = null;

// Dropdowns fill
CATEGORIES.forEach((category) => $("categoryField").add(new Option(category, category)));
$("categoryFilter").add(new Option("All categories", ""));
CATEGORIES.forEach((category) => $("categoryFilter").add(new Option(category, category)));
GST_SLABS.forEach((rate) => $("gstSelect").add(new Option(`${rate}%`, rate)));

const render = () => {
  const text = $("searchInput").value.trim().toLowerCase();
  const category = $("categoryFilter").value;

  const visible = items
    .filter((i) => (!category || i.category === category) && i.name.toLowerCase().includes(text))
    .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.name.localeCompare(b.name));

  rows.textContent = "";
  if (visible.length === 0) {
    rows.innerHTML = '<tr><td colspan="5">No items found</td></tr>';
    return;
  }

  visible.forEach((item) => {
    const tr = document.createElement("tr");
    const gstText =
      item.category === "Bed stay"
        ? `${resolveGstRate(item)}% (auto${item.icu ? ", ICU" : ""})`
        : `${resolveGstRate(item)}%`;

    [item.category, item.name, money(item.price), gstText].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    const actions = document.createElement("td");
    ["Edit", "Delete"].forEach((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action";
      button.textContent = label;
      button.dataset.action = label;
      button.dataset.id = item.id;
      actions.appendChild(button);
    });
    tr.appendChild(actions);
    rows.appendChild(tr);
  });
};

// Bed stay: GST automatic, ICU checkbox. Matha category: GST dropdown
const syncFields = () => {
  const isBed = $("categoryField").value === "Bed stay";
  $("gstField").hidden = isBed;
  $("icuField").hidden = !isBed;
  $("gstNote").textContent = isBed
    ? `GST is automatic: 5% on the full rent for non-ICU rooms above ${money(ROOM_GST_LIMIT)} per day. ICU and lower rooms are exempt.`
    : "Doctor, clinic and test services are normally exempt (0%). Most medicines are 5%.";
};

const openForm = (item) => {
  form.reset();
  $("formError").textContent = "";
  editingId = item?.id ?? null;
  $("formTitle").textContent = item ? `Edit ${item.name}` : "New item";

  if (item) {
    form.elements.category.value = item.category;
    form.elements.name.value = item.name;
    form.elements.price.value = item.price;
    form.elements.gstRate.value = item.gstRate;
    form.elements.icu.checked = Boolean(item.icu);
  }
  syncFields();
  $("itemDialog").showModal();
};

const validate = ({ category, name, price, gstRate }) => {
  if (name.length < 2) return "Enter an item name";
  if (!(price > 0) || price > 10000000) return "Enter a valid price";
  if (!GST_SLABS.includes(gstRate)) return "Select a GST rate";

  const duplicate = items.some(
    (i) =>
      i.id !== editingId &&
      i.category === category &&
      i.name.toLowerCase() === name.toLowerCase()
  );
  return duplicate ? "This item already exists in the category" : "";
};

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const category = form.elements.category.value;
  const data = {
    category,
    name: form.elements.name.value.trim(),
    price: Number(form.elements.price.value),
    gstRate: category === "Bed stay" ? 0 : Number(form.elements.gstRate.value),
    icu: category === "Bed stay" && form.elements.icu.checked,
  };

  const error = validate(data);
  $("formError").textContent = error;
  if (error) return;

  const updated = editingId
    ? items.map((i) => (i.id === editingId ? { ...i, ...data } : i))
    : [...items, { id: generateId("ITM", items), ...data }];

  if (!saveCatalog(updated)) {
    $("formError").textContent = "Could not save. Try again.";
    return;
  }
  items = updated;
  render();
  $("itemDialog").close();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const item = items.find((i) => i.id === button.dataset.id);
  if (!item) return;

  if (button.dataset.action === "Edit") return openForm(item);

  if (items.length === 1) return alert("Keep at least one item in the price list.");
  if (!confirm(`Delete ${item.name}? Old bills will not change.`)) return;

  const updated = items.filter((i) => i.id !== item.id);
  if (saveCatalog(updated)) {
    items = updated;
    render();
  }
});

$("openForm").addEventListener("click", () => openForm());
$("closeForm").addEventListener("click", () => $("itemDialog").close());
$("categoryField").addEventListener("change", syncFields);
$("searchInput").addEventListener("input", render);
$("categoryFilter").addEventListener("change", render);

$("resetPrices").addEventListener("click", () => {
  if (!confirm("Reset all prices to the default list? Your changes will be lost.")) return;

  const defaults = resetCatalog();
  if (defaults) {
    items = defaults;
    render();
  }
});

render();