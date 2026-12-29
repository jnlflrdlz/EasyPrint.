// EasyPrint application logic. Features are grouped here to keep the project simple.


// ===== Storage =====
// Browser-local order persistence.


function loadOrders() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data.filter(o =>
      o && typeof o.id === "string" &&
      typeof o.customer === "string" &&
      STATUSES.includes(o.status)
    ) : [];
  } catch (error) {
    console.error("Could not read saved orders:", error);
    return [];
  }
}
function initializeOrders() {
  setOrders(loadOrders());
}
function saveOrders() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch (error) {
    alert("Unable to save orders. Your browser storage may be full or disabled. Export your records or free some storage.");
    console.error(error);
    return false;
  }
}


// ===== Pricing =====
// Price calculation and live price preview.



function calculatePrice(paperSize, printType, pages, copies) {
  const rate = RATES[paperSize]?.[printType];
  if (typeof rate !== "number") return 0;
  return rate * pages * copies;
}
function updatePrice() {
  const pages = Math.max(1, Number($("pages").value) || 1);
  const copies = Math.max(1, Number($("copies").value) || 1);
  const paper = $("paperSize").value;
  const type = $("printType").value;
  const rate = RATES[paper][type];
  $("totalPrice").textContent = peso(calculatePrice(paper, type, pages, copies));
  $("priceBreakdown").textContent =
    `${pages} page(s) × ${copies} cop${copies === 1 ? "y" : "ies"} × ${peso(rate)} per page`;
}
function initializePricing() {
  ["pages", "copies", "paperSize", "printType"].forEach(id => {
    $(id).addEventListener("input", updatePrice);
    $(id).addEventListener("change", updatePrice);
  });
  updatePrice();
}


// ===== Navigation =====
// Page switching and navigation event bindings.



function showPage(page) {
  ["home", "new", "orders"].forEach(name => {
    $(name + "Page").classList.toggle("hidden", name !== page);
  });
  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });
  if (page === "home") renderHome();
  if (page === "orders") renderAllOrders();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function initializeNavigation() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
  });
  $("heroOrder").addEventListener("click", () => showPage("new"));
  $("heroTrack").addEventListener("click", () => showPage("orders"));
  $("viewAll").addEventListener("click", () => showPage("orders"));
}


// ===== Receipt =====
// Printable receipt window.

function printReceipt(order) {
  const receipt = `
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>EasyPrint Receipt ${safeText(order.id)}</title>
<style>body{font-family:Arial,sans-serif;max-width:650px;margin:40px auto;padding:20px;color:#202944}h1{color:#3157d5}table{width:100%;border-collapse:collapse;margin:20px 0}td{padding:12px;border-bottom:1px solid #ddd;text-align:left}.total{font-size:22px;font-weight:bold}button{padding:12px;cursor:pointer}@media print{button{display:none}}</style>
</head><body>
<h1>EasyPrint</h1><h2>Printing Order Receipt</h2>
<p><strong>Order Number:</strong> ${safeText(order.id)}</p>
<p><strong>Customer:</strong> ${safeText(order.customer)}</p>
<p><strong>Contact:</strong> ${safeText(order.contact)}</p>
<table>
<tr><td>File</td><td>${safeText(order.fileName)}</td></tr>
<tr><td>Paper Size</td><td>${safeText(order.paperSize)}</td></tr>
<tr><td>Printing Type</td><td>${safeText(order.printType)}</td></tr>
<tr><td>Pages</td><td>${order.pages}</td></tr>
<tr><td>Copies</td><td>${order.copies}</td></tr>
<tr><td>Pickup</td><td>${safeText(order.pickupDate)} at ${safeText(order.pickupTime)}</td></tr>
<tr><td>Status</td><td>${safeText(order.status)}</td></tr>
</table>
<p class="total">Total: ${peso(order.price)}</p>
<p>Thank you for choosing EasyPrint!</p>
<button onclick="window.print()">Print Receipt</button>
</body></html>`;
  const receiptWindow = window.open("", "_blank");
  if (!receiptWindow) {
    alert("Your browser blocked the receipt window. Allow pop-ups for this page and try again.");
    return;
  }
  receiptWindow.document.open();
  receiptWindow.document.write(receipt);
  receiptWindow.document.close();
}


// ===== Order Card =====
// Order card markup and its action handlers.








function orderCard(order) {
  const statusOptions = STATUSES.map(status =>
    `<option value="${status}" ${order.status === status ? "selected" : ""}>${status}</option>`
  ).join("");
  return `
<article class="order-card">
  <div class="order-top">
    <div>
      <h3>${safeText(order.customer)}</h3>
      <div class="order-id">${safeText(order.id)} · ${safeText(order.fileName)}</div>
    </div>
    <span class="status ${safeText(order.status)}">${safeText(order.status)}</span>
  </div>
  <div class="order-details">
    <div class="detail"><small>Printing Details</small><strong>${safeText(order.paperSize)} · ${safeText(order.printType)}</strong></div>
    <div class="detail"><small>Pages × Copies</small><strong>${order.pages} × ${order.copies}</strong></div>
    <div class="detail"><small>Total Price</small><strong>${peso(order.price)}</strong></div>
    <div class="detail"><small>Pickup Date</small><strong>${safeText(order.pickupDate)}</strong></div>
    <div class="detail"><small>Pickup Time</small><strong>${safeText(order.pickupTime)}</strong></div>
    <div class="detail"><small>Contact</small><strong>${safeText(order.contact)}</strong></div>
  </div>
  ${order.notes ? `<p class="help"><strong>Instructions:</strong> ${safeText(order.notes)}</p>` : ""}
  <hr>
  <div class="card-actions">
    <label class="help" for="status-${safeText(order.id)}">Update status:</label>
    <select id="status-${safeText(order.id)}" data-status-id="${safeText(order.id)}" aria-label="Update order status">${statusOptions}</select>
    <button class="secondary" data-receipt-id="${safeText(order.id)}">View Receipt</button>
    <button class="danger" data-delete-id="${safeText(order.id)}">Delete</button>
  </div>
</article>`;
}
function bindOrderActions(container) {
  container.querySelectorAll("[data-status-id]").forEach(select => {
    select.addEventListener("change", () => {
      const order = orders.find(o => o.id === select.dataset.statusId);
      if (!order || !STATUSES.includes(select.value)) return;
      const previousStatus = order.status;
      order.status = select.value;
      if (!saveOrders()) {
        order.status = previousStatus;
        renderAllOrders();
        return;
      }
      renderHome();
      renderAllOrders();
    });
  });
  container.querySelectorAll("[data-delete-id]").forEach(button => {
    button.addEventListener("click", () => {
      const order = orders.find(o => o.id === button.dataset.deleteId);
      if (!order) return;
      if (!confirm(`Delete order ${order.id} for ${order.customer}? This cannot be undone.`)) return;
      const previousOrders = [...orders];
      // State is updated through the shared setter imported below.
      setOrdersSafe(orders.filter(o => o.id !== order.id));
      if (!saveOrders()) {
        setOrdersSafe(previousOrders);
        return;
      }
      renderHome();
      renderAllOrders();
    });
  });
  container.querySelectorAll("[data-receipt-id]").forEach(button => {
    button.addEventListener("click", () => {
      const order = orders.find(o => o.id === button.dataset.receiptId);
      if (order) printReceipt(order);
    });
  });
}


// ===== Home =====
// Dashboard statistics and recent orders.



function renderHome() {
  $("totalStat").textContent = orders.length;
  $("pendingStat").textContent = orders.filter(o => o.status === "Pending").length;
  $("printingStat").textContent = orders.filter(o => o.status === "Printing").length;
  $("completedStat").textContent = orders.filter(o => o.status === "Completed").length;
  const recent = $("recentOrders");
  const items = orders.slice(0, 5);
  recent.innerHTML = items.length
    ? items.map(orderCard).join("")
    : `<div class="panel empty">No printing orders yet. Place your first order to get started.</div>`;
  bindOrderActions(recent);
}


// ===== Orders =====
// Full order list, search, status filter, and CSV export.



function renderAllOrders() {
  const query = $("searchInput").value.trim().toLowerCase();
  const filter = $("statusFilter").value;
  const filtered = orders.filter(order => {
    const matchesStatus = filter === "All" || order.status === filter;
    const searchable = [order.id, order.customer, order.fileName, order.contact].join(" ").toLowerCase();
    return matchesStatus && searchable.includes(query);
  });
  const container = $("allOrders");
  container.innerHTML = filtered.length
    ? filtered.map(orderCard).join("")
    : `<div class="empty">No matching orders found.</div>`;
  bindOrderActions(container);
}
function exportOrdersCsv() {
  if (!orders.length) {
    alert("There are no orders to export.");
    return;
  }
  const columns = ["id", "customer", "contact", "fileName", "paperSize", "pages", "copies",
    "printType", "pickupDate", "pickupTime", "price", "status", "notes", "createdAt"];
  const csvCell = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [
    columns.map(csvCell).join(","),
    ...orders.map(order => columns.map(key => csvCell(order[key])).join(","))
  ].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "easyprint-orders.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
function initializeOrderFilters() {
  $("searchInput").addEventListener("input", renderAllOrders);
  $("statusFilter").addEventListener("change", renderAllOrders);
  $("clearSearch").addEventListener("click", () => {
    $("searchInput").value = "";
    $("statusFilter").value = "All";
    renderAllOrders();
  });
  $("exportCsv").addEventListener("click", exportOrdersCsv);
}


// ===== Order Form =====
// New printing order form, validation, and submission.







function setMinimumPickupDate() {
  $("pickupDate").min = localDateString();
}
function showMessage(message, type) {
  $("formMessage").innerHTML = `<div class="notice ${type}" role="status">${safeText(message)}</div>`;
}
function initializeOrderForm() {
  setMinimumPickupDate();
  $("orderForm").addEventListener("reset", () => {
    setTimeout(() => {
      $("formMessage").innerHTML = "";
      setMinimumPickupDate();
    }, 0);
  });
  $("orderForm").addEventListener("submit", event => {
    event.preventDefault();
    const form = $("orderForm");
    if (!form.reportValidity()) return;
    const pages = Number($("pages").value);
    const copies = Number($("copies").value);
    const pickupDate = $("pickupDate").value;
    const pickupTime = $("pickupTime").value;
    if (!Number.isInteger(pages) || pages < 1 || pages > 10000 ||
        !Number.isInteger(copies) || copies < 1 || copies > 10000) {
      showMessage("Enter a valid number of pages and copies.", "error");
      return;
    }
    if (pickupDate < localDateString()) {
      showMessage("Please choose today or a future pickup date.", "error");
      return;
    }
    const order = {
      id: makeId(),
      customer: $("customer").value.trim(),
      contact: $("contact").value.trim(),
      fileName: $("fileName").value.trim(),
      paperSize: $("paperSize").value,
      pages, copies,
      printType: $("printType").value,
      pickupDate, pickupTime,
      notes: $("notes").value.trim(),
      price: calculatePrice($("paperSize").value, $("printType").value, pages, copies),
      status: "Pending",
      createdAt: new Date().toISOString()
    };
    if (!order.customer || !order.contact || !order.fileName) {
      showMessage("Please complete all required fields.", "error");
      return;
    }
    setOrders([order, ...orders]);
    if (!saveOrders()) {
      setOrders(orders.filter(item => item.id !== order.id));
      return;
    }
    $("orderForm").reset();
    showMessage(`Order submitted successfully! Your order number is ${order.id}. Please save this number to track your order.`, "success");
    renderHome();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}


// ===== App startup =====
function initializeApp() {
  initializeOrders();
  initializeNavigation();
  initializePricing();
  initializeOrderForm();
  initializeOrderFilters();
  renderHome();
  renderAllOrders();
}
document.addEventListener("DOMContentLoaded", initializeApp);
