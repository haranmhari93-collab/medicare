import { KEYS, getData, saveData, generateId } from "./storage.js";
import { hashCode, isValidCode } from "./doctor-code.js";

const $ = (id) => document.getElementById(id);
const form = $("doctorForm");
const rows = $("doctorRows");
let doctors = getData(KEYS.doctors);
let editingId = null;

const render = () => {
  const text = $("searchInput").value.trim().toLowerCase();
  const spec = $("specFilter").value;
  const visible = doctors.filter(
    (d) =>
      `${d.name} ${d.id}`.toLowerCase().includes(text) &&
      (!spec || d.specialization === spec)
  );

  rows.textContent = "";
  if (visible.length === 0) {
    rows.innerHTML = '<tr><td colspan="7">No doctors found</td></tr>';
    return;
  }

  visible.forEach((d) => {
    const tr = document.createElement("tr");
    [d.id, d.name, d.specialization, d.days.join(", "), `₹${d.fee}`, d.status]
      .forEach((value) => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });

    const actions = document.createElement("td");
    ["View", "Edit", "Delete"].forEach((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action";
      button.textContent = label;
      button.dataset.action = label;
      button.dataset.id = d.id;
      actions.appendChild(button);
    });
    tr.appendChild(actions);
    rows.appendChild(tr);
  });
};

const openForm = (doctor) => {
  form.reset();
  $("formError").textContent = "";
  editingId = doctor?.id ?? null;
  $("formTitle").textContent = doctor ? `Edit ${doctor.id}` : "New doctor";

  // Edit: code blank-a vittaa pazhaya code apdiye irukkum
  form.elements.code.placeholder =
    doctor?.codeHash ? "Leave blank to keep current code" : "Create a 4-6 digit code";

  if (doctor) {
    ["name", "specialization", "phone", "fee", "status"]
      .forEach((key) => (form.elements[key].value = doctor[key]));
    form.querySelectorAll('[name="days"]')
      .forEach((box) => (box.checked = doctor.days.includes(box.value)));
  }
  $("doctorDialog").showModal();
};

const viewDoctor = (doctor) => {
  const list = $("doctorDetails");
  list.textContent = "";

  const entries = Object.entries(doctor)
    .filter(([key]) => key !== "codeHash")             // hash-a kaattaadhu
    .concat([["code", doctor.codeHash ? "Set" : "Not set"]]);

  entries.forEach(([key, value]) => {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = key;
    dd.textContent = Array.isArray(value) ? value.join(", ") : value;
    list.append(dt, dd);
  });
  $("viewDialog").showModal();
};

const deleteDoctor = ({ id, name }) => {
  if (getData(KEYS.appointments).some((a) => a.doctorId === id)) {
    return alert("This doctor has appointments, so cannot be deleted.");
  }
  if (!confirm(`Delete ${name} (${id})?`)) return;

  const updated = doctors.filter((d) => d.id !== id);
  if (!saveData(KEYS.doctors, updated)) return alert("Could not delete.");
  doctors = updated;
  render();
};

const validate = ({ name, specialization, phone, fee, days, code, codeConfirm }, codeRequired) => {
  if (!/^[\p{L}\p{M} .]{3,}$/u.test(name)) return "Enter a valid name";
  if (!specialization) return "Select specialization";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a valid 10-digit phone number";
  if (!(Number(fee) > 0)) return "Fee must be more than 0";
  if (days.length === 0) return "Select at least one day";

  if (codeRequired || code) {
    if (!isValidCode(code)) return "Doctor code must be 4 to 6 digits";
    if (code !== codeConfirm) return "Codes do not match";
  }
  return "";
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const data = {
    name: formData.get("name").trim(),
    specialization: formData.get("specialization"),
    phone: formData.get("phone").trim(),
    fee: formData.get("fee"),
    status: formData.get("status"),
    days: formData.getAll("days"),
    code: formData.get("code").trim(),
    codeConfirm: formData.get("codeConfirm").trim(),
  };

  const existing = doctors.find((d) => d.id === editingId);
  const codeRequired = !existing?.codeHash; // pudhu doctor, illa code illaatha doctor

  const error = validate(data, codeRequired);
  $("formError").textContent = error;
  if (error) return;

  const id = editingId ?? generateId("DOC", doctors);
  const { code, codeConfirm, ...details } = data;     // code-a doctor object-la serkkaadhu
  const values = { ...details, fee: Number(details.fee) };

  let codeHash = existing?.codeHash;
  if (code) {
    try {
      codeHash = await hashCode(id, code);
    } catch {
      $("formError").textContent = "Code protection needs localhost or https. Open the site via Live Server.";
      return;
    }
  }

  const updated = editingId
    ? doctors.map((d) => (d.id === id ? { ...d, ...values, codeHash } : d))
    : [...doctors, { id, ...values, codeHash }];

  if (!saveData(KEYS.doctors, updated)) {
    $("formError").textContent = "Could not save. Try again.";
    return;
  }
  doctors = updated;
  render();
  $("doctorDialog").close();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const doctor = doctors.find((d) => d.id === button.dataset.id);
  if (!doctor) return;

  const { action } = button.dataset;
  if (action === "View") viewDoctor(doctor);
  if (action === "Edit") openForm(doctor);
  if (action === "Delete") deleteDoctor(doctor);
});

$("openForm").addEventListener("click", () => openForm());
$("closeForm").addEventListener("click", () => $("doctorDialog").close());
$("closeView").addEventListener("click", () => $("viewDialog").close());
$("searchInput").addEventListener("input", render);
$("specFilter").addEventListener("change", render);

render();