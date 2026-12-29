// LocalStorage keys
export const KEYS = {
  patients: "medicare_patients",
  doctors: "medicare_doctors",
  appointments: "medicare_appointments",
  bills: "medicare_bills",
  catalog: "medicare_catalog",
};

// Data read
export const getData = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Read error:", error);
    return [];
  }
};

// Data save
export const saveData = (key, items) => {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch (error) {
    console.error("Save error:", error);
    return false;
  }
};

// ID create: delete panna ID thirumba varaadhu
export const generateId = (prefix, items) => {
  const counterKey = `medicare_last_${prefix}`;
  const numbers = items.map((item) => Number(item.id.split("-")[1]));
  const last = Number(localStorage.getItem(counterKey)) || 0;
  const next = Math.max(last, ...numbers) + 1;
  localStorage.setItem(counterKey, next);
  return `${prefix}-${String(next).padStart(3, "0")}`;
};