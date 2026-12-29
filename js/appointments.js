import { KEYS, getData, saveData, generateId } from "./storage.js";
import { hashCode } from "./doctor-code.js";

const $ = (id) => document.getElementById(id);
const form = $("appointmentForm");
const rows = $("appointmentRows");

const patients = getData(KEYS.patients);
const doctors = getData(KEYS.doctors);
let appointments = getData(KEYS.appointments);

const MAX_ATTEMPTS = 3;
let completing = null; // { id, notes, attempts }

const today = () => new Date().toLocaleDateString("en-CA");
const findName = (list, id) => list.find((item) => item.id === id)?.name ?? "Unknown";

const fillSelect = (select, list) => {
  select.textContent = "";
  select.add(new Option("Select", ""));
  list.forEach(({ id, name }) => select.add(new Option(`${name} (${id})`, id)));
};

const render = () => {
  const status = $("statusFilter").value;
  const visible = appointments
    .filter((a) => !status || a.status === status)
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  rows.textContent = "";
  if (visible.length === 0) {
    rows.innerHTML = '<tr><td colspan="7">No appointments found</td></tr>';
    return;
  }

  visible.forEach((a) => {
    const tr = document.createElement("tr");
    [a.id, findName(patients, a.patientId), findName(doctors, a.doctorId),
      a.date, a.time, a.status].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    const labels = {
      Pending: ["Approve", "Cancel"],
      Approved: ["Complete", "Cancel"],
    }[a.status] ?? [];

    const actions = document.createElement("td");
    labels.forEach((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action";
      button.textContent = label;
      button.dataset.action = label;
      button.dataset.id = a.id;
      actions.appendChild(button);
    });
    tr.appendChild(actions);
    rows.appendChild(tr);
  });
};

const validate = ({ patientId, doctorId, date, time }) => {
  if (!patientId || !doctorId || !date || !time) return "Fill all fields";
  if (date < today()) return "Select today or a future date";

  const doctor = doctors.find((d) => d.id === doctorId);
  if (doctor.status !== "Available") return "Doctor is on leave";

  const day = new Date(`${date}T00:00`).toLocaleDateString("en-US", { weekday: "short" });
  if (!doctor.days.includes(day)) return `Doctor is not available on ${day}`;

  const active = appointments.filter(
    (a) => a.status !== "Cancelled" && a.date === date && a.time === time
  );
  if (active.some((a) => a.doctorId === doctorId)) return "Doctor already booked for this slot";
  if (active.some((a) => a.patientId === patientId)) return "Patient already has this slot";
  return "";
};

const update = (list) => {
  if (!saveData(KEYS.appointments, list)) return false;
  appointments = list;
  render();
  return true;
};

// ===== Complete flow: notes → doctor code → Completed =====
const currentAppointment = () => appointments.find((a) => a.id === completing?.id);
const currentDoctor = () => doctors.find((d) => d.id === currentAppointment()?.doctorId);

const startComplete = (appointment) => {
  if (appointment.date > today()) {
    return alert("A future appointment cannot be completed.");
  }

  const doctor = doctors.find((d) => d.id === appointment.doctorId);
  if (!doctor) return alert("Doctor record not found.");
  if (!doctor.codeHash) {
    return alert(`${doctor.name} has no code yet. Open Doctors, edit this doctor and create a code.`);
  }

  completing = { id: appointment.id, notes: "", attempts: 0 };
  $("notesForm").reset();
  $("notesCount").textContent = "0";
  $("notesInfo").textContent =
    `${appointment.id} | ${findName(patients, appointment.patientId)} with ${doctor.name}`;
  $("notesDialog").showModal();
};

const cancelComplete = () => {
  completing = null;
  $("notesDialog").close();
  $("codeDialog").close();
};

$("doctorNotes").addEventListener("input", (event) => {
  $("notesCount").textContent = event.target.value.length;
});

// Step 1: notes submit → code dialog
$("notesForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!completing) return;

  completing.notes = $("doctorNotes").value.trim();
  $("notesDialog").close();

  $("codeForm").reset();
  $("codeError").textContent = "";
  $("codeInfo").textContent = `${currentDoctor().name}, enter your code to confirm.`;
  $("codeDialog").showModal();
});

// Step 2: code verify → Completed
$("codeForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!completing) return;

  const doctor = currentDoctor();
  const entered = $("doctorCode").value.trim();

  let isCorrect = false;
  try {
    isCorrect = (await hashCode(doctor.id, entered)) === doctor.codeHash;
  } catch {
    $("codeError").textContent = "Code check needs localhost or https. Open the site via Live Server.";
    return;
  }

  if (!isCorrect) {
    completing.attempts += 1;
    $("doctorCode").value = "";

    if (completing.attempts >= MAX_ATTEMPTS) {
      cancelComplete();
      return alert("Too many wrong attempts. Please start again.");
    }
    $("codeError").textContent = `Wrong code. ${MAX_ATTEMPTS - completing.attempts} attempt(s) left.`;
    return;
  }

  const saved = update(
    appointments.map((a) =>
      a.id === completing.id
        ? { ...a, status: "Completed", doctorNotes: completing.notes, completedBy: doctor.id, completedOn: today() }
        : a
    )
  );

  if (!saved) {
    $("codeError").textContent = "Could not save. Try again.";
    return;
  }
  completing = null;
  $("codeDialog").close();
});

$("closeNotes").addEventListener("click", cancelComplete);
$("closeCode").addEventListener("click", cancelComplete);

// ===== Booking form =====
$("openForm").addEventListener("click", () => {
  form.reset();
  fillSelect($("patientSelect"), patients);
  fillSelect($("doctorSelect"), doctors);
  $("dateInput").min = today();
  $("formError").textContent = "";
  $("appointmentDialog").showModal();
});

$("closeForm").addEventListener("click", () => $("appointmentDialog").close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));

  const error = validate(data);
  $("formError").textContent = error;
  if (error) return;

  const appointment = { id: generateId("APT", appointments), ...data, status: "Pending" };

  if (!update([...appointments, appointment])) {
    $("formError").textContent = "Could not save. Try again.";
    return;
  }
  $("appointmentDialog").close();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  const appointment = appointments.find((a) => a.id === id);
  if (!appointment) return;

  if (action === "Complete") return startComplete(appointment);
  if (action === "Cancel" && !confirm("Cancel this appointment?")) return;

  const status = { Approve: "Approved", Cancel: "Cancelled" }[action];
  update(appointments.map((a) => (a.id === id ? { ...a, status } : a)));
});

$("statusFilter").addEventListener("change", render);

render();