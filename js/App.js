import { KEYS, getData } from "./storage.js";

const patients = getData(KEYS.patients);
const doctors = getData(KEYS.doctors);
const appointments = getData(KEYS.appointments);
const bills = getData(KEYS.bills);

const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

const setText = (id, value) => {
  document.getElementById(id).textContent = value;
};

const countStatus = (status) =>
  appointments.filter((a) => a.status === status).length;

const revenue = bills
  .filter((bill) => bill.paymentStatus === "Paid")
  .reduce((sum, bill) => sum + Number(bill.total), 0);

setText("totalPatients", patients.length);
setText("totalDoctors", doctors.length);
setText("todayAppointments", appointments.filter((a) => a.date === today).length);
setText("completedAppointments", countStatus("Completed"));
setText("pendingAppointments", countStatus("Pending"));
setText("totalRevenue", `₹${revenue.toLocaleString("en-IN")}`);

const renderRows = (tbodyId, rows) => {
  if (rows.length === 0) return;

  const tbody = document.getElementById(tbodyId);
  tbody.textContent = "";

  rows.forEach((cells) => {
    const tr = document.createElement("tr");
    cells.forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
};

renderRows(
  "recentPatients",
  patients
    .slice(-5)
    .reverse()
    .map(({ id, name, registrationDate }) => [id, name, registrationDate])
);

const findName = (list, id) => list.find((item) => item.id === id)?.name ?? "Unknown";

renderRows(
  "upcomingAppointments",
  appointments
    .filter((a) => a.date >= today && ["Pending", "Approved"].includes(a.status))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5)
    .map((a) => [
      findName(patients, a.patientId),
      findName(doctors, a.doctorId),
      `${a.date}, ${a.time}`,
    ])
);