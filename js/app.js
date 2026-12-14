import { store } from "./state.js";

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = t => new Date(t).toLocaleString([], {month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"});
const fmtDay = t => new Date(t).toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"});
let sessionFilter = "All";
let selectedStars = 0;

function toast(message, success=false) {
  const el=document.createElement("div");
  el.className="toast"; el.style.background=success?"#065f46":"#172554";
  el.textContent=(success?"✓  ":"⚠  ")+message;
  $("toastRoot").replaceChildren(el);
  setTimeout(()=>el.remove(),3500);
}
function showError(fn) {
  try { return fn(); } catch(error) { toast(error.message || "Something went wrong."); return null; }
}
function openModal(html) {
  $("modalRoot").innerHTML=`<div class="modal-backdrop" id="modalBackdrop"><div class="modal">${html}</div></div>`;
  $("modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
}
function closeModal(){ $("modalRoot").innerHTML=""; }

function renderHeader() {
  $("activeMember").innerHTML=store.state.members.map(m=>`<option value="${m.id}" ${m.id===store.activeId?"selected":""}>${esc(m.name)} · ${esc(m.bio)}</option>`).join("");
  $("topBalance").textContent=`◈ ${store.balance(store.activeId)} credits`;
  $("liveClock").textContent=`Live time · ${new Date().toLocaleTimeString()}`;
}
function renderMarketplace() {
  const query=$("searchInput").value.trim().toLowerCase();
  const category=$("categoryFilter").value, level=$("levelFilter").value;
  let offers=store.state.offers.filter(o=>
    (!query || `${o.title} ${store.member(o.mentorId).name}`.toLowerCase().includes(query)) &&
    (!category || o.category===category) && (!level || o.level===level)
  );
  const sort=$("sortFilter").value;
  if(sort==="low") offers.sort((a,b)=>a.cost-b.cost);
  if(sort==="high") offers.sort((a,b)=>b.cost-a.cost);
  if(sort==="rating") offers.sort((a,b)=>b.rating-a.rating);
  $("skillCount").textContent=offers.length;
  $("slotCount").textContent=store.state.offers.reduce((n,o)=>n+store.openSlots(o).length,0);
  $("offerGrid").innerHTML=offers.length?offers.map(o=>{
    const own=o.mentorId===store.activeId, slots=store.openSlots(o).length;
    return `<article class="offer-card">
      <div class="badge-row"><span class="badge indigo">${esc(o.category)}</span><span class="badge">${esc(o.level)}</span></div>
      <div><h3>${esc(o.title)}</h3><div class="mentor" style="margin-top:12px"><span class="avatar">${esc(store.member(o.mentorId).name[0])}</span><div><strong>${esc(store.member(o.mentorId).name)}</strong><small>Student mentor</small></div></div></div>
      <div class="divider"></div>
      <div class="meta-grid">
        <div><span>Duration</span><strong>${o.duration} min</strong></div>
        <div><span>Credit cost</span><strong class="credit">◈ ${o.cost} credits</strong></div>
        <div><span>Rating</span><strong><span class="star">★</span> ${Number(o.rating).toFixed(1)} <span class="muted">(${o.ratingCount})</span></strong></div>
        <div><span>Open slots</span><strong>${slots}</strong></div>
      </div>
      <div class="card-footer"><div>${slots===0?'<span class="badge red">Fully Booked</span>':`<span class="badge green">● ${slots} slots available</span>`} ${own?'<span class="badge amber">Your offer</span>':""}</div>
      <button class="btn btn-primary" data-book="${o.id}" ${own||!slots?"disabled":""}>${own?"Your offer":!slots?"Unavailable":"View slots →"}</button></div>
    </article>`;
  }).join(""):`<div class="empty"><strong>No skills found</strong>Try changing your search or filters.</div>`;
}
function showSlots(offerId) {
  const offer=store.offer(offerId);
  if(!offer)return;
  const slots=[...offer.slots].sort((a,b)=>a.start-b.start);
  openModal(`<div class="row-between"><h2>${esc(offer.title)}</h2><button class="btn" id="closeModal">✕</button></div>
    <p class="helper-text" style="margin:7px 0 15px">With ${esc(store.member(offer.mentorId).name)} · ${offer.duration} minutes</p>
    <div class="surface" style="padding:13px;margin-bottom:15px"><span class="muted">SESSION COST</span><h2 class="credit" style="margin:6px 0">◈ ${offer.cost} credits</h2><small class="muted">Your balance: ${store.balance(store.activeId)} credits</small></div>
    <strong>Choose an available slot</strong><div id="slotList">${slots.map(s=>`<div class="slot-row ${s.bookingId?"taken":""}"><div><strong>${fmtDay(s.start)}</strong><div class="muted">${new Date(s.start).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})} · ${offer.duration} min</div></div><button class="btn btn-primary" data-slot="${esc(s.id)}" ${s.bookingId||s.start<=Date.now()?"disabled":""}>${s.bookingId?"Taken":s.start<=Date.now()?"Past":"Select"}</button></div>`).join("")}</div>
    <p class="helper-text" style="margin-top:13px">One learner per slot. Booking deducts credits immediately.</p>`);
  $("closeModal").onclick=closeModal;
  $("slotList").addEventListener("click",e=>{
    const btn=e.target.closest("[data-slot]"); if(!btn)return;
    const bookingId=showError(()=>store.book(offerId,btn.dataset.slot));
    if(bookingId){closeModal();renderAll();toast(`Booking confirmed! Your booking ID is ${bookingId}`,true);}
  });
}
function renderSessions() {
  const bookings=store.myBookings().filter(b=>sessionFilter==="All"||b.status===sessionFilter).sort((a,b)=>b.start-a.start);
  $("activeSessionCount").textContent=`${store.myBookings().filter(b=>b.status==="Booked").length} active`;
  $("sessionFilters").querySelectorAll("button").forEach(b=>b.classList.toggle("btn-primary",b.dataset.status===sessionFilter));
  $("sessionList").innerHTML=bookings.length?bookings.map(b=>{
    const offer=store.offer(b.offerId);
    return `<article class="surface session-card">
      <div class="row-between"><strong>${esc(b.id)}</strong><span class="badge ${b.status==="Booked"?"indigo":b.status==="Completed"?"green":"amber"}">${b.status}</span></div>
      <h3>${esc(offer?.title||"Skill session")}</h3><div class="muted">Mentor: ${esc(store.member(b.mentorId).name)}</div>
      <div class="session-meta"><span>◷ ${fmt(b.start)}</span><span>${b.duration} min</span><strong class="credit">◈ ${b.cost} credits</strong></div>
      ${b.status==="Booked"?`<div class="divider" style="margin-bottom:12px"></div><div class="row-between"><span class="muted">${b.start>Date.now()?"Upcoming session":"Session has started"}</span><button class="btn" data-cancel="${b.id}">Cancel session</button></div>`:""}
      ${b.status==="Completed"?`<div class="divider" style="margin-bottom:12px"></div>${b.rating?`<span class="badge green">Rated ${"★".repeat(b.rating)}</span>`:`<div class="row-between"><span class="muted">How was your session?</span><button class="btn btn-primary" data-rate="${b.id}">Rate mentor ★</button></div>`}`:""}
    </article>`;
  }).join(""):`<div class="empty"><strong>No sessions here yet</strong>Your learning and booking history will appear here.</div>`;
}
function rateSession(id) {
  selectedStars=0;
  const b=store.booking(id),o=store.offer(b.offerId);
  openModal(`<div class="row-between"><h2>Rate your experience</h2><button class="btn" id="closeModal">✕</button></div><p class="helper-text" style="margin-top:8px">${esc(o.title)} · ${esc(store.member(b.mentorId).name)}</p><div class="stars" id="starPicker">${[1,2,3,4,5].map(n=>`<button data-star="${n}" aria-label="${n} stars">☆</button>`).join("")}</div><button class="btn btn-primary full-width" id="submitRating" disabled>Submit rating</button>`);
  $("closeModal").onclick=closeModal;
  $("starPicker").addEventListener("click",e=>{
    const button=e.target.closest("[data-star]");if(!button)return;
    selectedStars=Number(button.dataset.star);
    $("starPicker").querySelectorAll("button").forEach(x=>x.textContent=Number(x.dataset.star)<=selectedStars?"★":"☆");
    $("submitRating").disabled=false;
  });
  $("submitRating").onclick=()=>{
    if(showError(()=>store.rate(id,selectedStars))!==null){closeModal();renderAll();toast("Rating submitted successfully!",true);}
  };
}
function renderMentor() {
  const incoming=store.state.bookings.filter(b=>b.mentorId===store.activeId).sort((a,b)=>a.start-b.start);
  $("incomingCount").textContent=incoming.length;
  $("incomingBookings").innerHTML=incoming.length?incoming.map(b=>`<article class="surface session-card">
    <div class="row-between"><strong>${esc(b.id)}</strong><span class="badge ${b.status==="Booked"?"indigo":b.status==="Completed"?"green":"amber"}">${b.status}</span></div>
    <h3>${esc(store.offer(b.offerId)?.title||"Skill session")}</h3><div class="muted">Learner: ${esc(store.member(b.learnerId).name)}</div>
    <div class="session-meta"><span>◷ ${fmt(b.start)}</span><span>${b.duration} min</span><strong class="credit">◈ +${b.cost}</strong></div>
    ${b.status==="Booked"?`<div class="divider" style="margin-bottom:12px"></div><div class="row-between"><span class="muted">${b.start>Date.now()?"Available after start time":"Ready to complete"}</span><button class="btn btn-primary" data-complete="${b.id}" ${b.start>Date.now()?"disabled":""}>Mark Completed ✓</button></div>`:""}
  </article>`).join(""):`<div class="empty"><strong>No incoming bookings</strong>When someone books your offer, it will appear here.</div>`;
}
function renderWallet() {
  const id=store.activeId,ledger=store.state.ledger.filter(x=>x.memberId===id).sort((a,b)=>b.date-a.date);
  const net=store.ledgerNet(id),balance=store.balance(id);
  $("walletBalance").textContent=balance;$("netLedger").textContent=`${net>0?"+":""}${net} credits`;
  $("reconcileBadge").textContent=store.isReconciled(id)?"✓ Balanced":"⚠ Mismatch";
  $("reconcileBadge").style.background=store.isReconciled(id)?"#dcfce7":"#fee2e2";
  $("reconcileBadge").style.color=store.isReconciled(id)?"#166534":"#991b1b";
  $("totalEarned").textContent="+"+ledger.filter(x=>x.type==="Earning").reduce((s,x)=>s+x.amount,0);
  $("totalSpent").textContent=ledger.filter(x=>x.type==="Booking").reduce((s,x)=>s-x.amount,0);
  $("ledgerCount").textContent=`${ledger.length} transactions`;
  $("ledgerBody").innerHTML=ledger.length?ledger.map(x=>`<tr><td>${fmt(x.date)}</td><td><span class="badge ${x.type==="Booking"?"indigo":x.type==="Refund"?"amber":"green"}">${x.type}</span></td><td><strong>${esc(x.bookingId)}</strong><div class="muted">${esc(x.title)}</div></td><td style="font-weight:800;color:${x.amount>0?"#059669":"#dc2626"}">${x.amount>0?"+":""}${x.amount}</td></tr>`).join(""):`<tr><td colspan="4" class="muted" style="text-align:center;padding:35px">No transactions yet.</td></tr>`;
}
function renderAll(){renderHeader();renderMarketplace();renderSessions();renderMentor();renderWallet();}
function setTab(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("hidden",v.id!==`${name}View`));
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.tab===name));
}
document.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>setTab(btn.dataset.tab)));
$("activeMember").addEventListener("change",e=>{showError(()=>store.switchMember(e.target.value));renderAll();toast(`Active member switched to ${store.activeMember.name}.`,true);});
["searchInput","categoryFilter","levelFilter","sortFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderMarketplace));
$("offerGrid").addEventListener("click",e=>{const btn=e.target.closest("[data-book]");if(btn)showSlots(btn.dataset.book);});
$("sessionFilters").addEventListener("click",e=>{const btn=e.target.closest("[data-status]");if(btn){sessionFilter=btn.dataset.status;renderSessions();}});
$("sessionList").addEventListener("click",e=>{
  const cancel=e.target.closest("[data-cancel]");if(cancel){const refund=showError(()=>store.cancel(cancel.dataset.cancel));if(refund!==null){renderAll();toast(`Session cancelled. ${refund} credit${refund===1?"":"s"} refunded.`,true);}}
  const rate=e.target.closest("[data-rate]");if(rate)rateSession(rate.dataset.rate);
});
$("incomingBookings").addEventListener("click",e=>{
  const btn=e.target.closest("[data-complete]");if(!btn)return;
  const result=showError(()=>store.complete(btn.dataset.complete));
  if(result!==null){renderAll();toast("Session completed. Credits transferred to your wallet.",true);}
});
$("offerForm").addEventListener("submit",e=>{
  e.preventDefault();const form=new FormData(e.currentTarget);
  const parseLocal=value=>new Date(value).getTime();
  const first=parseLocal(form.get("firstSlot"));
  const extra=String(form.get("extraSlots")||"").split("\n").map(x=>x.trim()).filter(Boolean).map(parseLocal);
  const result=showError(()=>store.createOffer({title:form.get("title"),category:form.get("category"),level:form.get("level"),duration:Number(form.get("duration")),cost:Number(form.get("cost")),slots:[first,...extra]}));
  if(result){e.currentTarget.reset();$("offerCost").value=2;renderAll();toast("Your skill offer has been published!",true);}
});
$("resetBtn").addEventListener("click",()=>{
  openModal(`<h2>Reset demo data?</h2><p class="helper-text" style="margin:10px 0 20px">This restores the four demo members, their starting credits, offers, sessions and transaction history. All changes in this browser will be lost.</p><div class="row-between" style="justify-content:flex-end"><button class="btn" id="keepData">Keep my data</button><button class="btn btn-primary" id="confirmReset">Reset everything</button></div>`);
  $("keepData").onclick=closeModal;
  $("confirmReset").onclick=()=>{store.reset();sessionFilter="All";closeModal();renderAll();setTab("marketplace");toast("Demo data successfully reset.",true);};
});
store.subscribe(renderAll);
renderAll();
setTab("marketplace");
setInterval(()=>{$("liveClock").textContent=`Live time · ${new Date().toLocaleTimeString()}`;},1000);
