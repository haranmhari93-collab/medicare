import { KEYS, getData, saveData, generateId } from "./storage.js";
import { CATEGORIES, CONSULTATION_GST, ROOM_GST_LIMIT, loadCatalog, resolveGstRate } from "./catalog.js";
import {
  calculateBill,
  normalizeBill,
  summaryLines,
  buildBillSheets,
  money,
  round2,
} from "./bill-utils.js";
import { downloadExcel, downloadPdf, pdfMoney } from "./export.js";

const $ = (id) => document.getElementById(id);
const form = $("billForm");
const rows = $("billRows");

const patients = getData(KEYS.patients);
const doctors = getData(KEYS.doctors);
const appointments = getData(KEYS.appointments);
const catalog = loadCatalog();
let bills = getData(KEYS.bills);

let draftItems = [];
let currentInvoice = null;

const today = () => new Date().toLocaleDateString("en-CA");
const findName = (list, id) => list.find((item) => item.id === id)?.name ?? "Unknown";
const patientName = (id) => findName(patients, id);
const doctorName = (id) => findName(doctors, id);

// ===== Small DOM helpers =====
const makeCell = (value) => {
  const td = document.createElement("td");
  td.textContent = value;
  return td;
};

const makeButton = (label, data = {}) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action";
  button.textContent = label;
  Object.assign(button.dataset, data);
  return button;
};

// ===== Bill form =====
const selectedAppointment = () =>
  appointments.find((a) => a.id === $("appointmentSelect").value);

// Attend panna doctor-oda fee automatic-a mudhal line
const consultationItem = () => {
  const doctor = doctors.find((d) => d.id === selectedAppointment()?.doctorId);
  if (!doctor) return null;

  return {
    category: "Consultation",
    name: `Consultation - ${doctor.name}`,
    unitPrice: Number(doctor.fee),
    qty: 1,
    gstRate: CONSULTATION_GST,
  };
};

const allItems = () => [consultationItem(), ...draftItems].filter(Boolean);
const readDiscount = () => Number(form.elements.discountPercent.value) || 0;

const showAppointmentInfo = () => {
  const appointment = selectedAppointment();

  if (!appointment) {
    $("attendInfo").textContent = "Only completed appointments are listed here.";
    $("doctorNotesView").value = "";
    return;
  }

  $("attendInfo").textContent =
    `Patient: ${patientName(appointment.patientId)} | Attended by: ${doctorName(appointment.doctorId)}`;
  $("doctorNotesView").value = appointment.doctorNotes || "No instructions were given by the doctor.";
};

const renderSummary = (container, bill) => {
  container.textContent = "";
  const lines = summaryLines(bill);

  lines.forEach(([label, amount], index) => {
    const row = document.createElement("p");
    row.className = index === lines.length - 1 ? "summary-row summary-total" : "summary-row";

    const left = document.createElement("span");
    left.textContent = label;
    const right = document.createElement("strong");
    right.textContent = amount < 0 ? `- ${money(-amount)}` : money(amount);

    row.append(left, right);
    container.appendChild(row);
  });
};

const renderDraft = () => {
  const body = $("itemRows");
  body.textContent = "";

  const discountPercent = Math.min(100, Math.max(0, readDiscount()));
  const calc = calculateBill(allItems(), discountPercent);

  if (calc.items.length === 0) {
    body.innerHTML = '<tr><td colspan="6">Select a completed appointment to start</td></tr>';
  }

  const offset = consultationItem() ? 1 : 0;

  calc.items.forEach((item, index) => {
    const tr = document.createElement("tr");
    [
      `${item.name} (${item.category})`,
      item.qty,
      money(item.unitPrice),
      `${item.gstRate}%`,
      money(item.amount),
    ].forEach((value) => tr.appendChild(makeCell(value)));

    const action = document.createElement("td");
    if (item.category !== "Consultation") {
      action.appendChild(makeButton("Remove", { index: index - offset }));
    }
    tr.appendChild(action);
    body.appendChild(tr);
  });

  renderSummary($("summary"), { ...calc, discountPercent });
};

// ===== Category and item pickers (price list-la irundhu) =====
const itemsOf = (category) => catalog.filter((item) => item.category === category);

const updateHint = () => {
  const item = catalog.find((i) => i.id === $("itemSelect").value);
  if (!item) {
    $("gstHint").textContent = "";
    return;
  }

  const rate = resolveGstRate(item);
  $("gstHint").textContent =
    item.category === "Bed stay"
      ? `GST ${rate}% | Qty = days. Non-ICU room above ${money(ROOM_GST_LIMIT)}/day: 5% on the full rent. ICU and lower rooms: exempt.`
      : `GST ${rate}%`;
};

const fillItems = () => {
  const select = $("itemSelect");
  select.textContent = "";

  itemsOf($("categorySelect").value).forEach((item) =>
    select.add(new Option(`${item.name} - ${money(item.price)}`, item.id))
  );
  updateHint();
};

const fillCategories = () => {
  const select = $("categorySelect");
  select.textContent = "";
  CATEGORIES.filter((category) => itemsOf(category).length > 0).forEach((category) =>
    select.add(new Option(category, category))
  );
  fillItems();
};

const addItem = () => {
  const catalogItem = catalog.find((i) => i.id === $("itemSelect").value);
  const qty = Number($("qtyInput").value);

  if (!catalogItem) return;
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
    $("formError").textContent = "Quantity must be a whole number from 1 to 999";
    return;
  }
  $("formError").textContent = "";

  const exists = draftItems.some((i) => i.name === catalogItem.name && i.category === catalogItem.category);

  draftItems = exists
    ? draftItems.map((i) =>
        i.name === catalogItem.name && i.category === catalogItem.category
          ? { ...i, qty: i.qty + qty }
          : i
      )
    : [
        ...draftItems,
        {
          category: catalogItem.category,
          name: catalogItem.name,
          unitPrice: catalogItem.price,           // price snapshot: pinnaadi price maarinaalum indha bill maaraadhu
          qty,
          gstRate: resolveGstRate(catalogItem),   // GST automatic
        },
      ];

  $("qtyInput").value = 1;
  renderDraft();
};

// Completed aana, bill pottaadha appointments mattum
const billableAppointments = () =>
  appointments.filter(
    (a) => a.status === "Completed" && !bills.some((b) => b.appointmentId === a.id)
  );

const fillAppointments = () => {
  const select = $("appointmentSelect");
  select.textContent = "";
  select.add(new Option("Select", ""));
  billableAppointments().forEach((a) => {
    const label = `${a.id} - ${patientName(a.patientId)} with ${doctorName(a.doctorId)} (${a.date})`;
    select.add(new Option(label, a.id));
  });
};

const validate = ({ appointmentId, discountPercent }) => {
  if (!appointmentId) return "Select a completed appointment";
  if (discountPercent < 0 || discountPercent > 100) return "Discount must be 0 to 100";
  return "";
};

// ===== Bills table =====
const render = () => {
  rows.textContent = "";

  if (bills.length === 0) {
    rows.innerHTML = '<tr><td colspan="7">No bills generated yet</td></tr>';
    return;
  }

  [...bills].reverse().forEach((bill) => {
    const tr = document.createElement("tr");
    [
      bill.id,
      patientName(bill.patientId),
      doctorName(bill.doctorId),
      bill.date,
      money(bill.total),
      bill.paymentStatus,
    ].forEach((value) => tr.appendChild(makeCell(value)));

    const labels = bill.paymentStatus === "Unpaid" ? ["Invoice", "Mark Paid"] : ["Invoice"];
    const actions = document.createElement("td");
    labels.forEach((label) => actions.appendChild(makeButton(label, { action: label, id: bill.id })));
    tr.appendChild(actions);
    rows.appendChild(tr);
  });
};

// ===== Invoice =====
const showInvoice = (rawBill) => {
  const bill = normalizeBill(rawBill);
  currentInvoice = bill;

  $("invoiceMeta").textContent = `${bill.id} | ${bill.date}`;

  const info = $("invoiceInfo");
  info.textContent = "";

  const addInfo = (label, value) => {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = `${label}: `;
    p.append(strong, document.createTextNode(value));
    info.appendChild(p);
  };

  addInfo("Patient", `${patientName(bill.patientId)} (${bill.patientId})`);
  addInfo("Attended by", doctorName(bill.doctorId));

  const bedDays = bill.items
    .filter((i) => i.category === "Bed stay")
    .reduce((total, i) => total + i.qty, 0);
  if (bedDays > 0) addInfo("Admitted", `${bedDays} day(s)`);

  addInfo("Payment status", bill.paymentStatus);

  const body = $("invoiceItems");
  body.textContent = "";
  bill.items.forEach((item) => {
    const tr = document.createElement("tr");
    [
      `${item.name} (${item.category})`,
      item.qty,
      money(item.unitPrice),
      `${item.gstRate}%`,
      money(item.amount),
    ].forEach((value) => tr.appendChild(makeCell(value)));
    body.appendChild(tr);
  });

  renderSummary($("invoiceSummary"), bill);
  $("invoiceNotes").textContent = bill.treatment || "-";   // notes: bill-oda kadaisila
  $("invoiceDialog").showModal();
};

// ===== Downloads =====
const downloadInvoicePdf = () => {
  const bill = currentInvoice;
  if (!bill) return;

  const summaryRows = summaryLines(bill).map(([label, amount]) => [
    label,
    amount < 0 ? `- ${pdfMoney(-amount)}` : pdfMoney(amount),
  ]);

  downloadPdf(bill.id, "MediCare Invoice", `${bill.id} | ${bill.date}`, [
    {
      heading: "Details",
      head: ["Field", "Value"],
      body: [
        ["Patient", `${patientName(bill.patientId)} (${bill.patientId})`],
        ["Attended by", doctorName(bill.doctorId)],
        ["Payment status", bill.paymentStatus],
      ],
    },
    {
      heading: "Charges",
      head: ["Item", "Category", "Qty", "Rate", "GST", "Amount"],
      body: bill.items.map((i) => [
        i.name, i.category, i.qty, pdfMoney(i.unitPrice), `${i.gstRate}%`, pdfMoney(i.amount),
      ]),
    },
    { heading: "Summary", head: ["Description", "Amount"], body: summaryRows },
    { heading: "Doctor's notes", head: ["Notes"], body: [[bill.treatment || "-"]] },
  ]);
};

const exportBillsExcel = () => {
  if (bills.length === 0) return alert("No bills to export.");
  downloadExcel(`medicare-bills-${today()}`, buildBillSheets(bills, patientName, doctorName));
};

const exportBillsPdf = () => {
  if (bills.length === 0) return alert("No bills to export.");

  const list = bills.map(normalizeBill);
  const totalOf = (key) => round2(list.reduce((sum, b) => sum + b[key], 0));

  downloadPdf(
    `medicare-bills-${today()}`,
    "MediCare Bills",
    `Generated on ${today()}`,
    [
      {
        heading: "All bills",
        head: ["Bill ID", "Date", "Patient", "Doctor", "Subtotal", "Discount", "GST", "Total", "Payment"],
        body: list.map((b) => [
          b.id, b.date, patientName(b.patientId), doctorName(b.doctorId),
          pdfMoney(b.subtotal), pdfMoney(b.discount), pdfMoney(b.gstTotal),
          pdfMoney(b.total), b.paymentStatus,
        ]),
        foot: [
          "", "", "", "Total",
          pdfMoney(totalOf("subtotal")), pdfMoney(totalOf("discount")),
          pdfMoney(totalOf("gstTotal")), pdfMoney(totalOf("total")), "",
        ],
      },
    ],
    true
  );
};

// ===== Events =====
$("openForm").addEventListener("click", () => {
  form.reset();
  draftItems = [];
  fillAppointments();
  fillCategories();
  showAppointmentInfo();
  $("formError").textContent = "";
  renderDraft();
  $("billDialog").showModal();
});

$("closeForm").addEventListener("click", () => $("billDialog").close());

$("appointmentSelect").addEventListener("change", () => {
  showAppointmentInfo();
  renderDraft();
});

$("categorySelect").addEventListener("change", fillItems);
$("itemSelect").addEventListener("change", updateHint);
$("addItem").addEventListener("click", addItem);

$("qtyInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addItem();
  }
});

form.addEventListener("input", renderDraft);

$("itemRows").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;

  const index = Number(button.dataset.index);
  draftItems = draftItems.filter((_, i) => i !== index);
  renderDraft();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const appointmentId = form.elements.appointmentId.value;
  const discountPercent = readDiscount();

  const error = validate({ appointmentId, discountPercent });
  $("formError").textContent = error;
  if (error) return;

  const appointment = appointments.find((a) => a.id === appointmentId);

  const bill = {
    id: generateId("BILL", bills),
    appointmentId,
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,                    // attend panna doctor
    treatment: appointment.doctorNotes || "-",         // doctor notes snapshot (doctor code serkkala)
    discountPercent,
    ...calculateBill(allItems(), discountPercent),
    paymentStatus: "Unpaid",
    date: today(),
  };

  const updatedBills = [...bills, bill];
  if (!saveData(KEYS.bills, updatedBills)) {
    $("formError").textContent = "Could not save. Try again.";
    return;
  }
  bills = updatedBills;

  render();
  $("billDialog").close();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const bill = bills.find((b) => b.id === button.dataset.id);
  if (!bill) return;

  if (button.dataset.action === "Invoice") return showInvoice(bill);

  const updated = bills.map((b) => (b.id === bill.id ? { ...b, paymentStatus: "Paid" } : b));
  if (saveData(KEYS.bills, updated)) {
    bills = updated;
    render();
  }
});

$("printInvoice").addEventListener("click", () => window.print());
$("downloadInvoice").addEventListener("click", downloadInvoicePdf);
$("closeInvoice").addEventListener("click", () => $("invoiceDialog").close());
$("exportExcel").addEventListener("click", exportBillsExcel);
$("exportPdf").addEventListener("click", exportBillsPdf);

render();