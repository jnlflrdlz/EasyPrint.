export const RATES = {
  "A4": { "Black & White": 2, "Color": 5 },
  "Letter": { "Black & White": 2, "Color": 5 },
  "Legal": { "Black & White": 3, "Color": 7 },
  "A3": { "Black & White": 5, "Color": 10 }
};
export const STATUSES = ["Pending", "Printing", "Ready for Pickup"];
export const $ = id => document.getElementById(id);
export const peso = amount => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount) || 0);
export const safeText = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
export function makeId() { return "EP-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomUUID().slice(0, 4).toUpperCase(); }
export function localDateString(date = new Date()) { const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,"0"), d=String(date.getDate()).padStart(2,"0"); return y+"-"+m+"-"+d; }
export function calculatePrice(paperSize, printType, pages, copies) { const rate=RATES[paperSize]?.[printType]; return typeof rate === "number" ? rate * pages * copies : 0; }
export function fromDatabase(row) { return { id:row.id, customer:row.customer, contact:row.contact, fileName:row.file_name, paperSize:row.paper_size, pages:row.pages, copies:row.copies, printType:row.print_type, pickupDate:row.pickup_date, pickupTime:String(row.pickup_time).slice(0,5), notes:row.notes || "", price:Number(row.price), status:row.status, createdAt:row.created_at, documentPath:row.document_path || null, email:row.email || "" }; }
export function toDatabase(order) { return { id:order.id, user_id:order.userId, customer:order.customer, contact:order.contact, file_name:order.fileName, paper_size:order.paperSize, pages:order.pages, copies:order.copies, print_type:order.printType, pickup_date:order.pickupDate, pickup_time:order.pickupTime, notes:order.notes, price:order.price, status:order.status, created_at:order.createdAt, document_path:order.documentPath || null, email:order.email || null }; }
