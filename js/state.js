const STORAGE_KEY = "skillswap_v1_state";
const DAY = 86400000;
const MINUTE = 60000;

const makeId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;

function createSeedState() {
  const members = [
    { id:"m1", name:"Aarav", bio:"Computer Science", starting:10 },
    { id:"m2", name:"Diya", bio:"Creative Design", starting:10 },
    { id:"m3", name:"Kabir", bio:"Music & Languages", starting:10 },
    { id:"m4", name:"Meera", bio:"Academics", starting:10 }
  ];
  const definitions = [
    ["Python Programming Basics","m1","Programming","Beginner",30,2,4.8,12],
    ["Java OOP & Problem Solving","m1","Programming","Intermediate",60,4,4.9,8],
    ["UI/UX Design Fundamentals","m2","Design","Beginner",60,3,4.7,9],
    ["Figma: From Zero to Pro","m2","Design","Advanced",30,2,4.9,15],
    ["Guitar for Beginners","m3","Music","Beginner",30,2,4.6,7],
    ["Music Theory Essentials","m3","Music","Intermediate",60,3,4.8,11],
    ["Conversational English","m4","Languages","Beginner",30,1,4.9,18],
    ["French Speaking Practice","m4","Languages","Intermediate",60,3,4.5,6],
    ["Mathematics: Calculus","m1","Academics","Advanced",60,5,4.8,14],
    ["Physics Problem Solving","m2","Academics","Intermediate",30,2,4.7,10],
    ["Productivity & Notion","m3","Productivity","Beginner",30,1,4.8,13],
    ["Public Speaking & Confidence","m4","Productivity","Advanced",60,4,4.9,16]
  ];
  const offers = definitions.map((d,i) => {
    const slots = [];
    for (let j=0;j<4;j++) {
      const date = new Date();
      date.setDate(date.getDate() + 1 + ((i+j)%6));
      date.setHours([10,13,16,18][j], [0,30,0,30][j],0,0);
      slots.push({id:`SL-${i}-${j}`,start:date.getTime(),duration:d[4],bookingId:null});
    }
    if (i===0) slots.push({id:"SL-past",start:Date.now()-30*MINUTE,duration:d[4],bookingId:null});
    if (i===1) slots.push({id:"SL-soon",start:Date.now()+90*MINUTE,duration:d[4],bookingId:null});
    return {id:`OF-${i+1}`,title:d[0],mentorId:d[1],category:d[2],level:d[3],duration:d[4],cost:d[5],rating:d[6],ratingCount:d[7],ratings:[],slots};
  });

  // A completed booking makes the rating workflow immediately testable.
  const completedStart = Date.now()-2*DAY;
  const bookings = [{
    id:"BK-1001",offerId:"OF-1",slotId:"SL-0-0",learnerId:"m2",mentorId:"m1",
    start:completedStart,duration:30,cost:2,status:"Completed",created:completedStart- DAY,rating:null
  }];
  const ledger = [
    {id:"TX-1",memberId:"m2",type:"Booking",bookingId:"BK-1001",title:offers[0].title,amount:-2,date:completedStart-DAY},
    {id:"TX-2",memberId:"m1",type:"Earning",bookingId:"BK-1001",title:offers[0].title,amount:2,date:completedStart}
  ];
  return {members,offers,bookings,ledger,active:"m1",nextId:2000};
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createSeedState();
    const parsed = JSON.parse(saved);
    if (!parsed.members || !parsed.offers || !parsed.bookings || !parsed.ledger) return createSeedState();
    return parsed;
  } catch { return createSeedState(); }
}

export class SkillSwapStore {
  constructor() { this.state = loadState(); this.listeners = new Set(); this.save(); }
  save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); }
  emit() { this.save(); this.listeners.forEach(fn=>fn()); }
  subscribe(fn) { this.listeners.add(fn); return ()=>this.listeners.delete(fn); }
  get activeId() { return this.state.active; }
  get activeMember() { return this.member(this.activeId); }
  member(id) { return this.state.members.find(m=>m.id===id); }
  offer(id) { return this.state.offers.find(o=>o.id===id); }
  booking(id) { return this.state.bookings.find(b=>b.id===id); }
  balance(id) {
    const member=this.member(id);
    if (!member) return 0;
    return member.starting + this.state.ledger.filter(x=>x.memberId===id).reduce((sum,x)=>sum+x.amount,0);
  }
  ledgerNet(id) { return this.state.ledger.filter(x=>x.memberId===id).reduce((sum,x)=>sum+x.amount,0); }
  openSlots(offer) { return offer.slots.filter(s=>!s.bookingId && s.start>Date.now()); }
  myBookings(id=this.activeId) { return this.state.bookings.filter(b=>b.learnerId===id); }
  transaction(memberId,type,bookingId,title,amount) {
    this.state.ledger.push({id:`TX-${++this.state.nextId}`,memberId,type,bookingId,title,amount,date:Date.now()});
  }
  switchMember(id) {
    if (!this.member(id)) throw new Error("Unknown member.");
    this.state.active=id; this.emit();
  }
  reset() { this.state=createSeedState(); this.emit(); }
  book(offerId,slotId) {
    const learnerId=this.activeId, offer=this.offer(offerId), slot=offer?.slots.find(s=>s.id===slotId);
    if (!offer || !slot) throw new Error("Offer or time slot not found.");
    if (offer.mentorId===learnerId) throw new Error("You cannot book your own offer.");
    if (this.balance(learnerId)<offer.cost) throw new Error(`Insufficient credits. You need ${offer.cost} but have ${this.balance(learnerId)}.`);
    if (slot.bookingId || slot.start<=Date.now()) throw new Error("This slot is already booked or its start time is in the past.");
    if (this.myBookings(learnerId).filter(b=>b.status==="Booked").length>=3) throw new Error("Booking limit reached: maximum 3 active sessions.");
    const end=slot.start+offer.duration*MINUTE;
    const overlaps=this.myBookings(learnerId).some(b=>b.status==="Booked" && slot.start<b.start+b.duration*MINUTE && end>b.start);
    if (overlaps) throw new Error("Time conflict: you already have another booked session during this time.");
    const id=`BK-${++this.state.nextId}`;
    slot.bookingId=id;
    this.state.bookings.push({id,offerId,slotId,learnerId,mentorId:offer.mentorId,start:slot.start,duration:offer.duration,cost:offer.cost,status:"Booked",created:Date.now(),rating:null});
    this.transaction(learnerId,"Booking",id,offer.title,-offer.cost);
    this.emit();
    return id;
  }
  cancel(bookingId) {
    const b=this.booking(bookingId);
    if (!b || b.learnerId!==this.activeId || b.status!=="Booked") throw new Error("Only your booked sessions can be cancelled.");
    const refund=b.start-Date.now()>=2*60*MINUTE ? b.cost : Math.floor(b.cost*0.5);
    b.status="Cancelled";
    const slot=this.offer(b.offerId)?.slots.find(s=>s.id===b.slotId);
    if (slot) slot.bookingId=null;
    if (refund) this.transaction(b.learnerId,"Refund",b.id,this.offer(b.offerId)?.title||"Session",refund);
    this.emit();
    return refund;
  }
  rate(bookingId,stars) {
    const b=this.booking(bookingId);
    if (!b || b.learnerId!==this.activeId || b.status!=="Completed") throw new Error("Only your completed sessions can be rated.");
    if (b.rating) throw new Error("You have already rated this session.");
    if (!Number.isInteger(stars)||stars<1||stars>5) throw new Error("Choose a rating from 1 to 5 stars.");
    b.rating=stars;
    const o=this.offer(b.offerId);
    o.ratings.push({bookingId:b.id,learnerId:b.learnerId,stars});
    o.ratingCount=o.ratings.length;
    o.rating=o.ratings.reduce((sum,r)=>sum+r.stars,0)/o.ratingCount;
    this.emit();
  }
  createOffer(data) {
    const {title,category,level,duration,cost,slots}=data;
    if (!title?.trim() || !["Programming","Design","Music","Languages","Academics","Productivity"].includes(category) ||
      !["Beginner","Intermediate","Advanced"].includes(level) || ![30,60].includes(Number(duration)) ||
      !Number.isInteger(Number(cost)) || Number(cost)<1 || Number(cost)>5) throw new Error("Please provide valid offer details and a cost between 1 and 5.");
    if (!Array.isArray(slots)||slots.length<1||slots.some(t=>!Number.isFinite(t)||t<=Date.now()||t>Date.now()+7*DAY)) throw new Error("Provide at least one valid future slot within the next 7 days.");
    if (new Set(slots).size!==slots.length) throw new Error("Duplicate time slots are not allowed.");
    const id=`OF-${++this.state.nextId}`;
    this.state.offers.push({id,title:title.trim(),mentorId:this.activeId,category,level,duration:Number(duration),cost:Number(cost),rating:0,ratingCount:0,ratings:[],slots:slots.map((start,i)=>({id:`${id}-SL-${i}`,start,duration:Number(duration),bookingId:null}))});
    this.emit();
    return id;
  }
  complete(bookingId) {
    const b=this.booking(bookingId);
    if (!b || b.mentorId!==this.activeId || b.status!=="Booked") throw new Error("Only incoming booked sessions can be completed.");
    if (Date.now()<b.start) throw new Error("You cannot complete this session before its scheduled start time.");
    b.status="Completed";
    this.transaction(b.mentorId,"Earning",b.id,this.offer(b.offerId)?.title||"Session",b.cost);
    this.emit();
  }
  isReconciled(id) { return this.balance(id)===this.member(id).starting+this.ledgerNet(id); }
}
export const store = new SkillSwapStore();
