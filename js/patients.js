
import {
	KEYS,
	getData,
	saveData,
	generateId
} from "./storage.js";


// DOM elements

const $ = (id) => document.getElementById(id);

const dialog = $("patientDialog");
const form = $("patientForm");
const rows = $("patientRows");
const errorText = $("formError");

const viewDialog = $("viewDialog");
const patientDetails = $("patientDetails");

const formTitle = $("formTitle");


// Patient data

let patients = getData(KEYS.patients);

let editingPatientId = null;


// Search + Filter + Sort

const getVisiblePatients = () => {

	const text = $("searchInput").value.trim().toLowerCase();

	const gender = $("genderFilter").value;

	const blood = $("bloodFilter").value;

	const sortBy = $("sortBy").value;


	const sorters = {

		newest: (a, b) =>
			b.id.localeCompare(a.id, undefined, { numeric: true }),

		name: (a, b) =>
			a.name.localeCompare(b.name),

		age: (a, b) =>
			a.age - b.age

	};


	return patients

		.filter(({ name, id, phone }) =>
			[name, id, phone].some((value) =>
				String(value ?? "").toLowerCase().includes(text)
			)
		)

		.filter((p) => !gender || p.gender === gender)

		.filter((p) => !blood || p.bloodGroup === blood)

		.sort(sorters[sortBy]);

};


// Render Patients

const renderPatients = () => {

	rows.textContent = "";

	const visible = getVisiblePatients();


	if (visible.length === 0) {

		const message = patients.length
			? "No matching patients"
			: "No patients registered yet";

		rows.innerHTML = `<tr><td colspan="8">${message}</td></tr>`;

		return;

	}


	visible.forEach((p) => {

		const tr = document.createElement("tr");

		[
			p.id,
			p.name,
			p.age,
			p.gender,
			p.phone,
			p.bloodGroup,
			p.registrationDate
		].forEach((value) => {

			const td = document.createElement("td");

			td.textContent = value ?? "-";

			tr.appendChild(td);

		});


		// Action buttons

		const action = document.createElement("td");


		const viewBtn = document.createElement("button");

		viewBtn.textContent = "View";

		viewBtn.className = "btn";


		const editBtn = document.createElement("button");

		editBtn.textContent = "Edit";

		editBtn.className = "btn";


		const deleteBtn = document.createElement("button");

		deleteBtn.textContent = "Delete";

		deleteBtn.className = "btn btn-light";


		viewBtn.addEventListener("click", () => viewPatient(p.id));

		editBtn.addEventListener("click", () => editPatient(p.id));

		deleteBtn.addEventListener("click", () => deletePatient(p.id));


		action.append(viewBtn, editBtn, deleteBtn);

		tr.appendChild(action);

		rows.appendChild(tr);

	});

};


// Form Validation

const validate = ({
	name,
	age,
	gender,
	phone,
	email,
	address,
	bloodGroup
}) => {

	if (!/^[\p{L}\p{M} .]{3,}$/u.test(name)) {

		return "Enter a valid name (3+ letters)";

	}


	if (
		age === "" ||
		!Number.isInteger(Number(age)) ||
		Number(age) < 0 ||
		Number(age) > 120
	) {

		return "Age must be 0 to 120";

	}


	if (!gender) return "Select gender";


	if (!/^[6-9]\d{9}$/.test(phone)) {

		return "Enter a valid 10-digit phone number";

	}


	if (!/^\S+@\S+\.\S+$/.test(email)) {

		return "Enter a valid email";

	}


	if (!address) return "Enter address";


	if (!bloodGroup) return "Select blood group";


	return "";

};


// Open Add Patient Form

$("openForm").addEventListener("click", () => {

	form.reset();

	errorText.textContent = "";

	editingPatientId = null;

	formTitle.textContent = "New Patient";

	dialog.showModal();

});


// Close Form

$("closeForm").addEventListener("click", () => {

	dialog.close();

});


// Save / Update Patient

form.addEventListener("submit", (event) => {

	event.preventDefault();


	const data = Object.fromEntries(new FormData(form));


	Object.keys(data).forEach((key) => {

		data[key] = data[key].trim();

	});


	const error = validate(data);

	errorText.textContent = error;


	if (error) return;


	let updated;


	if (editingPatientId) {

		updated = patients.map((p) => {

			if (p.id === editingPatientId) {

				return {
					...p,
					...data,
					age: Number(data.age)
				};

			}

			return p;

		});

	} else {

		const newPatient = {

			id: generateId("PAT", patients),

			...data,

			age: Number(data.age),

			registrationDate: new Date().toLocaleDateString("en-CA")

		};


		updated = [...patients, newPatient];

	}


	if (!saveData(KEYS.patients, updated)) {

		errorText.textContent = "Could not save. Try again.";

		return;

	}


	patients = updated;

	renderPatients();

	dialog.close();

});


// Edit Patient

const editPatient = (id) => {

	const patient = patients.find((p) => p.id === id);

	if (!patient) return;


	editingPatientId = id;

	formTitle.textContent = "Edit Patient";


	Object.keys(patient).forEach((key) => {

		if (form.elements[key]) {

			form.elements[key].value = patient[key];

		}

	});


	errorText.textContent = "";

	dialog.showModal();

};


// View Patient

const viewPatient = (id) => {

	const patient = patients.find((p) => p.id === id);

	if (!patient) return;


	patientDetails.textContent = "";


	Object.entries(patient).forEach(([key, value]) => {

		const dt = document.createElement("dt");

		dt.textContent = key;


		const dd = document.createElement("dd");

		dd.textContent = value ?? "-";


		patientDetails.append(dt, dd);

	});


	viewDialog.showModal();

};


// Close View Dialog

$("closeView").addEventListener("click", () => {

	viewDialog.close();

});


// Delete Patient

const deletePatient = (id) => {

	const confirmDelete = confirm(
		"Are you sure you want to delete this patient?"
	);


	if (!confirmDelete) return;


	const updated = patients.filter((p) => p.id !== id);


	if (!saveData(KEYS.patients, updated)) {

		alert("Could not delete patient. Try again.");

		return;

	}


	patients = updated;

	renderPatients();

};


// Search Event

$("searchInput").addEventListener("input", renderPatients);


// Filter Events

["genderFilter", "bloodFilter", "sortBy"].forEach((id) => {

	$(id).addEventListener("change", renderPatients);

});


// Initial Render

renderPatients();
