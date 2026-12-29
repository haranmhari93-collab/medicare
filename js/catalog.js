import { KEYS, getData, saveData } from "./storage.js";

export const CATEGORIES = ["Test", "Treatment", "Medicine", "Bed stay"];
export const GST_SLABS = [0, 5, 18, 40];
export const CONSULTATION_GST = 0;

// Non-ICU room: daily rent idha vida adhigam na, muzhu rent mela 5% GST
export const ROOM_GST_LIMIT = 5000;
export const ROOM_GST_RATE = 5;

// [category, name, price, gstRate, isIcu]
const DEFAULT_ROWS = [
  ["Test", "Blood test (CBC)", 350, 0],
  ["Test", "Blood sugar test", 120, 0],
  ["Test", "Urine test", 150, 0],
  ["Test", "ECG", 400, 0],
  ["Test", "X-ray", 600, 0],
  ["Test", "Ultrasound scan", 1200, 0],
  ["Treatment", "Injection / IV drip", 300, 0],
  ["Treatment", "Wound dressing", 250, 0],
  ["Treatment", "Nebulization", 200, 0],
  ["Treatment", "Physiotherapy session", 500, 0],
  ["Treatment", "Minor procedure", 2500, 0],
  ["Medicine", "Paracetamol strip", 30, 5],
  ["Medicine", "Antibiotic course", 180, 5],
  ["Medicine", "Cough syrup", 95, 5],
  ["Medicine", "Pain relief gel", 110, 5],
  ["Medicine", "IV fluids", 85, 5],
  ["Medicine", "Vitamin tablets", 140, 5],
  ["Bed stay", "General ward bed (per day)", 1500, 0],
  ["Bed stay", "Semi-private room (per day)", 3000, 0],
  ["Bed stay", "Private room (per day)", 5000, 0],
  ["Bed stay", "Deluxe suite (per day)", 7500, 0],
  ["Bed stay", "ICU bed (per day)", 9000, 0, true],
];

const makeDefaults = () =>
  DEFAULT_ROWS.map(([category, name, price, gstRate, icu = false], index) => ({
    id: `ITM-${String(index + 1).padStart(3, "0")}`,
    category,
    name,
    price,
    gstRate,
    icu,
  }));

// Bed stay-ku GST rule automatic, matha items-ku save panna rate
export const resolveGstRate = (item) => {
  if (item.category === "Bed stay") {
    return item.icu || item.price <= ROOM_GST_LIMIT ? 0 : ROOM_GST_RATE;
  }
  return Number(item.gstRate) || 0;
};

// Price list LocalStorage-la irukkum. Mudhal thadava default prices save aagum
export const loadCatalog = () => {
  const saved = getData(KEYS.catalog);
  if (saved.length > 0) return saved;

  const defaults = makeDefaults();
  saveData(KEYS.catalog, defaults);
  return defaults;
};

export const saveCatalog = (items) => saveData(KEYS.catalog, items);

export const resetCatalog = () => {
  const defaults = makeDefaults();
  return saveData(KEYS.catalog, defaults) ? defaults : null;
};