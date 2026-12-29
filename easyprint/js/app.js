import { supabase } from "./supabase.js";
import { $, RATES, STATUSES, peso, safeText, makeId, localDateString, calculatePrice, fromDatabase, toDatabase } from "./utils.js";

let orders = [];
let currentUser = null;
let loadingOrders = false;

function showMessage(message, type = "error") {
  $("formMessage").innerHTML = '<div class="notice '+type+'" role="status">'+safeText(message)+'</div>';
}
function showTrackMessage(message, type = "error") {
  $("trackMessage").innerHTML = '<div class="notice '+type+'" role="status">'+safeText(message)+'</div>';
}
function showPage(page) {
  ["home","new","track","staff","orders"].forEach(name => $(name+"Page").classList.toggle("hidden", name !== page));
  document.querySelectorAll("[data-page]").forEach(button => button.classList.toggle("active", button.dataset.page === page));
  if (page === "staff") renderStaffDashboard();
  if (page === "orders") renderAllOrders();
  window.scrollTo({top:0,behavior:"smooth"});
}
function updatePrice() {
  const pages=Math.max(1,Number($("pages").value)||1), copies=Math.max(1,Number($("copies").value)||1);
  const paper=$("paperSize").value, type=$("printType").value, rate=RATES[paper][type];
  $("totalPrice").textContent=peso(calculatePrice(paper,type,pages,copies));
  $("priceBreakdown").textContent=pages+" page(s) × "+copies+" cop"+(copies===1?"y":"ies")+" × "+peso(rate)+" per page";
}
function renderAuth() {
  $("authPanel").innerHTML = currentUser
    ? '<div class="auth-row"><div><strong>Staff access active</strong><div class="help">'+safeText(currentUser.email || "Signed in")+'</div></div><button class="secondary" id="signOutBtn" type="button">Sign Out</button></div>'
    : '<form id="staffLoginForm" class="auth-row"><div class="field"><label for="staffEmail">Staff Email</label><input id="staffEmail" type="email" autocomplete="username" required placeholder="staff@example.com"></div><div class="field"><label for="staffPassword">Staff Password</label><input id="staffPassword" type="password" autocomplete="current-password" required placeholder="Enter staff password"></div><button class="primary" type="submit">Staff Sign In</button></form><p class="help">This area is for authorized printing staff only. Customers can place and track orders from the customer portal.</p>';
  if ($("signOutBtn")) $("signOutBtn").addEventListener("click", async () => { const {error}=await supabase.auth.signOut(); if(error) alert(error.message); });
  if ($("staffLoginForm")) $("staffLoginForm").addEventListener("submit", async event => {
    event.preventDefault(); const button=event.submitter; button.disabled=true; button.textContent="Signing in…";
    const {error}=await supabase.auth.signInWithPassword({email:$("staffEmail").value.trim(),password:$("staffPassword").value});
    button.disabled=false; button.textContent="Staff Sign In"; if(error) alert("Sign in failed: "+error.message);
  });
}
async function refreshOrders() {
  if (!currentUser) { orders=[]; renderStaffDashboard(); renderAllOrders(); return; }
  loadingOrders=true; renderAllOrders(); renderStaffDashboard();
  const {data,error}=await supabase.from("orders").select("*").order("created_at",{ascending:false});
  loadingOrders=false;
  if(error) { console.error(error); $("allOrders").innerHTML='<div class="notice error">Could not load orders: '+safeText(error.message)+'</div>'; return; }
  orders=(data||[]).map(fromDatabase); renderStaffDashboard(); renderAllOrders();
}
function orderCard(order) {
  const options=STATUSES.map(status=>'<option value="'+status+'" '+(order.status===status?"selected":"")+'>'+status+'</option>').join("");
  return '<article class="order-card"><div class="order-top"><div><h3>'+safeText(order.customer)+'</h3><div class="order-id">'+safeText(order.id)+' · '+safeText(order.fileName)+'</div></div><span class="status '+safeText(order.status)+'">'+safeText(order.status)+'</span></div><div class="order-details"><div class="detail"><small>Printing Details</small><strong>'+safeText(order.paperSize)+' · '+safeText(order.printType)+'</strong></div><div class="detail"><small>Pages × Copies</small><strong>'+order.pages+' × '+order.copies+'</strong></div><div class="detail"><small>Total Price</small><strong>'+peso(order.price)+'</strong></div><div class="detail"><small>Pickup Date</small><strong>'+safeText(order.pickupDate)+'</strong></div><div class="detail"><small>Pickup Time</small><strong>'+safeText(order.pickupTime)+'</strong></div><div class="detail"><small>Contact</small><strong>'+safeText(order.contact)+'</strong></div></div>'+(order.notes?'<p class="help"><strong>Instructions:</strong> '+safeText(order.notes)+'</p>':"")+'<hr><div class="card-actions"><label class="help" for="status-'+safeText(order.id)+'">Update status:</label><select id="status-'+safeText(order.id)+'" data-status-id="'+safeText(order.id)+'" aria-label="Update order status">'+options+'</select><button class="secondary" data-receipt-id="'+safeText(order.id)+'">View Receipt</button><button class="danger" data-delete-id="'+safeText(order.id)+'">Delete</button></div></article>';
}
function bindOrderActions(container) {
  container.querySelectorAll("[data-status-id]").forEach(select=>select.addEventListener("change",async()=>{
    const order=orders.find(item=>item.id===select.dataset.statusId); if(!order||!STATUSES.includes(select.value)) return;
    const previous=order.status, next=select.value; select.disabled=true;
    const {error}=await supabase.from("orders").update({status:next}).eq("id",order.id);
    if(error){alert("Could not update order: "+error.message); select.value=previous; select.disabled=false; return;}
    order.status=next; renderStaffDashboard(); renderAllOrders();
  }));
  container.querySelectorAll("[data-delete-id]").forEach(button=>button.addEventListener("click",async()=>{
    const order=orders.find(item=>item.id===button.dataset.deleteId); if(!order||!confirm("Delete order "+order.id+" for "+order.customer+"? This cannot be undone.")) return;
    button.disabled=true; const {error}=await supabase.from("orders").delete().eq("id",order.id);
    if(error){alert("Could not delete order: "+error.message); button.disabled=false; return;}
    orders=orders.filter(item=>item.id!==order.id); renderStaffDashboard(); renderAllOrders();
  }));
  container.querySelectorAll("[data-receipt-id]").forEach(button=>button.addEventListener("click",()=>{const order=orders.find(item=>item.id===button.dataset.receiptId);if(order)printReceipt(order);}));
}
function renderStaffDashboard() {
  $("staffDashboard").classList.toggle("hidden",!currentUser);
  if(!currentUser)return;
  $("totalStat").textContent=orders.length; $("pendingStat").textContent=orders.filter(o=>o.status==="Pending").length;
  $("printingStat").textContent=orders.filter(o=>o.status==="Printing").length; $("completedStat").textContent=orders.filter(o=>o.status==="Completed").length;
  const recent=$("recentOrders");
  recent.innerHTML=loadingOrders?'<div class="empty">Loading orders…</div>':(orders.slice(0,5).map(orderCard).join("")||'<div class="panel empty">No printing orders yet.</div>');
  bindOrderActions(recent);
}
function renderAllOrders() {
  const container=$("allOrders");
  if(!currentUser){container.innerHTML='<div class="empty">Staff sign-in is required to view customer orders.</div>';return;}
  if(loadingOrders){container.innerHTML='<div class="empty">Loading orders…</div>';return;}
  const query=$("searchInput").value.trim().toLowerCase(), filter=$("statusFilter").value;
  const filtered=orders.filter(order=>(filter==="All"||order.status===filter)&&[order.id,order.customer,order.fileName,order.contact].join(" ").toLowerCase().includes(query));
  container.innerHTML=filtered.length?filtered.map(orderCard).join(""):'<div class="empty">No matching orders found.</div>'; bindOrderActions(container);
}
function renderTrackResult(order) {
  $("trackResult").innerHTML='<article class="tracking-card"><div class="tracking-head"><div><small>ORDER NUMBER</small><h3>'+safeText(order.order_id)+'</h3></div><span class="status '+safeText(order.status)+'">'+safeText(order.status)+'</span></div><div class="order-details"><div class="detail"><small>Document</small><strong>'+safeText(order.file_name)+'</strong></div><div class="detail"><small>Printing</small><strong>'+safeText(order.paper_size)+' · '+safeText(order.print_type)+'</strong></div><div class="detail"><small>Pages × Copies</small><strong>'+order.pages+' × '+order.copies+'</strong></div><div class="detail"><small>Pickup Date</small><strong>'+safeText(order.pickup_date)+'</strong></div><div class="detail"><small>Pickup Time</small><strong>'+safeText(String(order.pickup_time).slice(0,5))+'</strong></div><div class="detail"><small>Estimated Total</small><strong>'+peso(order.price)+'</strong></div></div><p class="help">Last updated order status: '+safeText(order.status)+'. Contact the printing staff if you need to change your request.</p></article>';
}
async function trackOrder(event) {
  event.preventDefault(); const id=$("trackOrderId").value.trim(),contact=$("trackContact").value.trim();
  if(!id||!contact)return;
  const button=$("trackForm").querySelector('button[type="submit"]');button.disabled=true;button.textContent="Checking…";$("trackResult").innerHTML="";$("trackMessage").innerHTML="";
  const {data,error}=await supabase.rpc("track_printing_order",{p_order_id:id,p_contact:contact});
  button.disabled=false;button.textContent="Check Order Status";
  if(error){console.error(error);showTrackMessage("We couldn't check your order right now. Please try again.");return;}
  if(!data||!data.length){showTrackMessage("We couldn't find an order matching those details. Double-check your order number and contact information.");return;}
  renderTrackResult(data[0]);
}
function printReceipt(order) {
  const receipt='<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EasyPrint Receipt '+safeText(order.id)+'</title><style>body{font-family:Arial,sans-serif;max-width:650px;margin:40px auto;padding:20px;color:#202944}h1{color:#3157d5}table{width:100%;border-collapse:collapse;margin:20px 0}td{padding:12px;border-bottom:1px solid #ddd}.total{font-size:22px;font-weight:bold}button{padding:12px}@media print{button{display:none}}</style></head><body><h1>EasyPrint</h1><h2>Printing Order Receipt</h2><p><strong>Order Number:</strong> '+safeText(order.id)+'</p><p><strong>Customer:</strong> '+safeText(order.customer)+'</p><p><strong>Contact:</strong> '+safeText(order.contact)+'</p><table><tr><td>File</td><td>'+safeText(order.fileName)+'</td></tr><tr><td>Paper Size</td><td>'+safeText(order.paperSize)+'</td></tr><tr><td>Printing Type</td><td>'+safeText(order.printType)+'</td></tr><tr><td>Pages</td><td>'+order.pages+'</td></tr><tr><td>Copies</td><td>'+order.copies+'</td></tr><tr><td>Pickup</td><td>'+safeText(order.pickupDate)+' at '+safeText(order.pickupTime)+'</td></tr><tr><td>Status</td><td>'+safeText(order.status)+'</td></tr></table><p class="total">Total: '+peso(order.price)+'</p><p>Thank you for choosing EasyPrint!</p><button onclick="window.print()">Print Receipt</button></body></html>';
  const win=window.open("","_blank"); if(!win){alert("Allow pop-ups to view the receipt.");return;} win.document.open();win.document.write(receipt);win.document.close();
}
function exportOrdersCsv() {
  if(!currentUser){alert("Staff sign-in is required.");return;} if(!orders.length){alert("There are no orders to export.");return;}
  const columns=["id","customer","contact","fileName","paperSize","pages","copies","printType","pickupDate","pickupTime","price","status","notes","createdAt"];
  const csvCell=value=>{let v=String(value??"");if(/^[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
  const csv=[columns.map(csvCell).join(","),...orders.map(order=>columns.map(key=>csvCell(order[key])).join(","))].join("\r\n");
  const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="easyprint-orders.csv";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function submitOrder(event) {
  event.preventDefault(); const form=$("orderForm"); if(!form.reportValidity())return;
  const pages=Number($("pages").value),copies=Number($("copies").value),pickupDate=$("pickupDate").value,pickupTime=$("pickupTime").value;
  if(!Number.isInteger(pages)||pages<1||pages>10000||!Number.isInteger(copies)||copies<1||copies>10000){showMessage("Enter a valid number of pages and copies.");return;}
  if(pickupDate<localDateString()){showMessage("Please choose today or a future pickup date.");return;}
  const order={id:makeId(),customer:$("customer").value.trim(),contact:$("contact").value.trim(),fileName:$("fileName").value.trim(),paperSize:$("paperSize").value,pages,copies,printType:$("printType").value,pickupDate,pickupTime,notes:$("notes").value.trim(),price:calculatePrice($("paperSize").value,$("printType").value,pages,copies),status:"Pending",createdAt:new Date().toISOString()};
  if(!order.customer||!order.contact||!order.fileName){showMessage("Please complete all required fields.");return;}
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent="Submitting…";
  const {error}=await supabase.from("orders").insert(toDatabase(order));
  submit.disabled=false;submit.textContent="Submit Printing Order";
  if(error){console.error(error);showMessage("Your order could not be submitted. Please try again.");return;}
  form.reset();$("trackOrderId").value=order.id;$("trackContact").value=order.contact;
  $("trackResult").innerHTML="";$("trackMessage").innerHTML="";
  showTrackMessage("Your order was submitted! Save your order number to check its progress.","success");
  showPage("track");
}
function initialize() {
  document.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();showPage(button.dataset.page);}));
  $("heroOrder").addEventListener("click",()=>showPage("new"));$("homePlaceOrder").addEventListener("click",()=>showPage("new"));$("heroTrack").addEventListener("click",()=>showPage("track"));$("viewAll").addEventListener("click",()=>showPage("orders"));
  ["pages","copies","paperSize","printType"].forEach(id=>{ $(id).addEventListener("input",updatePrice);$(id).addEventListener("change",updatePrice); });
  $("orderForm").addEventListener("submit",submitOrder);$("orderForm").addEventListener("reset",()=>setTimeout(()=>{$("formMessage").innerHTML="";$("pickupDate").min=localDateString();updatePrice();},0));
  $("trackForm").addEventListener("submit",trackOrder);
  $("searchInput").addEventListener("input",renderAllOrders);$("statusFilter").addEventListener("change",renderAllOrders);
  $("clearSearch").addEventListener("click",()=>{$("searchInput").value="";$("statusFilter").value="All";renderAllOrders();});$("exportCsv").addEventListener("click",exportOrdersCsv);
  $("pickupDate").min=localDateString();updatePrice();renderAuth();renderStaffDashboard();renderAllOrders();
  supabase.auth.getSession().then(async({data,error})=>{if(error)console.error(error);currentUser=data.session?.user||null;renderAuth();await refreshOrders();});
  supabase.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;renderAuth();refreshOrders();});
}
initialize();
