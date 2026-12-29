import { KEYS, getData } from "./storage.js";
import { money, normalizeBill, buildBillSheets, round2 } from "./bill-utils.js";
import { downloadExcel, downloadPdf, pdfMoney } from "./export.js";

const $ = (id) => document.getElementById(id);

const patients = getData(KEYS.patients);
const doctors = getData(KEYS.doctors);
const appointments = getData(KEYS.appointments);
const bills = getData(KEYS.bills).map(normalizeBill); // pazhaya bills-um work aagum

const today = new Date().toLocaleDateString("en-CA");

// ===== Helpers =====
const countBy = (items, keyFn) =>
  items.reduce((result, item) => {
    const key = keyFn(item);
    result[key] = (result[key] ?? 0) + 1;
    return result;
  }, {});

const sumBy = (items, keyFn, valueFn) =>
  items.reduce((result, item) => {
    const key = keyFn(item);
    result[key] = (result[key] ?? 0) + valueFn(item);
    return result;
  }, {});

const sum = (items, valueFn) => items.reduce((total, item) => total + valueFn(item), 0);

const roundValues = (data) =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, round2(value)]));

const doctorName = (id) => doctors.find((d) => d.id === id)?.name ?? "Unknown";
const patientName = (id) => patients.find((p) => p.id === id)?.name ?? "Unknown";

const renderBars = (containerId, data, format = String) => {
  const container = $(containerId);
  container.textContent = "";

  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted-text";
    empty.textContent = "No data yet";
    container.appendChild(empty);
    return;
  }

  const max = Math.max(...entries.map(([, value]) => value));

  entries.forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "bar-row";

    const name = document.createElement("span");
    name.className = "bar-label";
    name.textContent = label;

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = max ? `${(value / max) * 100}%` : "0%";
    track.appendChild(fill);

    const amount = document.createElement("span");
    amount.className = "bar-value";
    amount.textContent = format(value);

    row.append(name, track, amount);
    container.appendChild(row);
  });
};

// ===== KPI numbers =====
const paidBills = bills.filter((b) => b.paymentStatus === "Paid");
const unpaidBills = bills.filter((b) => b.paymentStatus !== "Paid");

const paidTotal = round2(sum(paidBills, (b) => b.total));
const unpaidTotal = round2(sum(unpaidBills, (b) => b.total));
const averageBill = bills.length ? round2(sum(bills, (b) => b.total) / bills.length) : 0;

$("paidRevenue").textContent = money(paidTotal);
$("unpaidAmount").textContent = money(unpaidTotal);
$("totalBills").textContent = bills.length;
$("averageBill").textContent = money(averageBill);

// ===== Charts =====
const statusCounts = {
  Pending: 0,
  Approved: 0,
  Completed: 0,
  Cancelled: 0,
  ...countBy(appointments, (a) => a.status),
};

const doctorRevenue = roundValues(
  sumBy(paidBills, (b) => doctorName(b.doctorId), (b) => b.total)
);

const paidLines = paidBills.flatMap((b) => b.items);

const categoryRevenue = roundValues(
  sumBy(paidLines, (i) => i.category, (i) => i.taxable)
);

const gstCollected = roundValues(
  sumBy(
    paidLines.filter((i) => i.gstRate > 0),
    (i) => `GST ${i.gstRate}%`,
    (i) => i.gst
  )
);

renderBars("statusChart", statusCounts);
renderBars("doctorChart", doctorRevenue, money);
renderBars("categoryChart", categoryRevenue, money);
renderBars("gstChart", gstCollected, money);
renderBars("genderChart", countBy(patients, (p) => p.gender || "Unknown"));
renderBars("bloodChart", countBy(patients, (p) => p.bloodGroup || "Unknown"));

// ===== Today's patients report =====
const todayBills = bills.filter((b) => b.date === today);
const todayTotal = round2(sum(todayBills, (b) => b.total));
const todayGst = round2(sum(todayBills, (b) => b.gstTotal));
const todayPaid = round2(
  sum(todayBills.filter((b) => b.paymentStatus === "Paid"), (b) => b.total)
);
const todayPatientCount = new Set(todayBills.map((b) => b.patientId)).size;

$("todaySummary").textContent =
  `${today} | Patients: ${todayPatientCount} | Total fee: ${money(todayTotal)} | ` +
  `GST: ${money(todayGst)} | Paid: ${money(todayPaid)} | Unpaid: ${money(round2(todayTotal - todayPaid))}`;

const todayHeader = ["Bill ID", "Patient", "Doctor", "Treatment", "GST", "Fee (total)", "Payment"];

// Raw numbers: Excel-la sum panna easy
const todayData = todayBills.map((b) => [
  b.id,
  patientName(b.patientId),
  doctorName(b.doctorId),
  b.treatment ?? "-",
  b.gstTotal,
  b.total,
  b.paymentStatus,
]);

const todayBody = $("todayRows");
todayBody.textContent = "";

const addTodayRow = (cells, className = "") => {
  const tr = document.createElement("tr");
  tr.className = className;
  cells.forEach((value) => {
    const td = document.createElement("td");
    td.textContent = value;
    tr.appendChild(td);
  });
  todayBody.appendChild(tr);
};

if (todayData.length === 0) {
  addTodayRow(["No bills generated today", "", "", "", "", "", ""]);
} else {
  todayData.forEach(([id, patient, doctor, treatment, gst, total, payment]) =>
    addTodayRow([id, patient, doctor, treatment, money(gst), money(total), payment])
  );
  addTodayRow(
    ["", "Total", `${todayPatientCount} patient(s)`, "", money(todayGst), money(todayTotal), ""],
    "total-row"
  );
}

// ===== Downloads =====
const kpiRows = [
  ["Paid revenue", paidTotal],
  ["Unpaid amount", unpaidTotal],
  ["Total bills", bills.length],
  ["Average bill", averageBill],
];

const todayTotalRow = ["", "Total", `${todayPatientCount} patient(s)`, "", todayGst, todayTotal, ""];

const exportExcel = () => {
  const summary = [
    ["MediCare report", today],
    [],
    ["Key figures", "Value"],
    ...kpiRows,
    [],
    ["Appointments by status", "Count"],
    ...Object.entries(statusCounts),
    [],
    ["Paid revenue by doctor", "Amount"],
    ...Object.entries(doctorRevenue),
    [],
    ["Paid revenue by category (before GST)", "Amount"],
    ...Object.entries(categoryRevenue),
    [],
    ["GST collected (paid bills)", "Amount"],
    ...Object.entries(gstCollected),
  ];

  const todaySheet = todayData.length
    ? [todayHeader, ...todayData, [], todayTotalRow]
    : [todayHeader, ["No bills generated today"]];

  downloadExcel(`medicare-report-${today}`, [
    { name: "Summary", rows: summary },
    { name: "Today", rows: todaySheet },
    ...buildBillSheets(bills, patientName, doctorName),
  ]);
};

const exportPdf = () => {
  const table = (data, format) => {
    const body = Object.entries(data).map(([key, value]) => [key, format(value)]);
    return body.length ? body : [["No data yet", "-"]];
  };

  downloadPdf(`medicare-report-${today}`, "MediCare Report", `Generated on ${today}`, [
    {
      heading: "Key figures",
      head: ["Metric", "Value"],
      body: [
        ["Paid revenue", pdfMoney(paidTotal)],
        ["Unpaid amount", pdfMoney(unpaidTotal)],
        ["Total bills", String(bills.length)],
        ["Average bill", pdfMoney(averageBill)],
      ],
    },
    { heading: "Appointments by status", head: ["Status", "Count"], body: table(statusCounts, String) },
    { heading: "Paid revenue by doctor", head: ["Doctor", "Amount"], body: table(doctorRevenue, pdfMoney) },
    {
      heading: "Paid revenue by category (before GST)",
      head: ["Category", "Amount"],
      body: table(categoryRevenue, pdfMoney),
    },
    { heading: "GST collected (paid bills)", head: ["Rate", "Amount"], body: table(gstCollected, pdfMoney) },
    {
      heading: `Today's patients (${today})`,
      head: todayHeader,
      body: todayData.length
        ? todayData.map((r) => [r[0], r[1], r[2], r[3], pdfMoney(r[4]), pdfMoney(r[5]), r[6]])
        : [["No bills generated today", "", "", "", "", "", ""]],
      foot: todayData.length
        ? ["", "Total", `${todayPatientCount} patient(s)`, "", pdfMoney(todayGst), pdfMoney(todayTotal), ""]
        : undefined,
    },
  ]);
};

$("exportExcel").addEventListener("click", exportExcel);
$("exportPdf").addEventListener("click", exportPdf);