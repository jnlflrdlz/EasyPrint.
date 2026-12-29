// Shared configuration, state, and helper functions for EasyPrint.
const RATES = {
  "A4": { "Black & White": 2, "Color": 5 },
  "Letter": { "Black & White": 2, "Color": 5 },
  "Legal": { "Black & White": 3, "Color": 7 },
  "A3": { "Black & White": 5, "Color": 10 }
};
const STORAGE_KEY = "easyprint_orders_v1";
const STATUSES = ["Pending", "Printing", "Completed"];
let orders = [];
const $ = id => document.getElementById(id);
function setOrders(nextOrders) { orders = nextOrders; }
function peso(amount) { return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(amount); }
function safeText(value) { return String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]); }
function makeId() { return "EP-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(); }
function localDateString(date = new Date()) { const year=date.getFullYear(); const month=String(date.getMonth()+1).padStart(2,"0"); const day=String(date.getDate()).padStart(2,"0"); return `${year}-${month}-${day}`; }
