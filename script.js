// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════
const API_BASE = 'http://localhost:4000/api'; // ← Change this for production

// ═══════════════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════════════
let STATE = {
  user: null,
  token: null,
  currentPage: 'dashboard',
  // Data caches
  rooms: [], products: [], bookings: [], orders: [], inventoryLogs: [], users: [],
  dashboardSummary: null, occupancy: [], topProducts: [], revenueData: {},
  // POS cart
  cart: [],
  // Filters
  roomFilter: 'All', bookingFilter: 'Active', posTab: 'order', posCategory: 'All',
  inventoryTab: 'products', inventoryCategory: 'All', reportDays: 30,
  // Polling
  pollTimer: null,
};

// ═══════════════════════════════════════════════════════════════
//  ROLE CONFIG
// ═══════════════════════════════════════════════════════════════
const ROLE_COLORS = {SuperAdmin:'#7c3aed',Receptionist:'#0891b2',Chef:'#d97706',Bartender:'#dc2626',Housekeeping:'#16a34a'};
const ROLE_ICONS  = {SuperAdmin:'👑',Receptionist:'🛎️',Chef:'👨‍🍳',Bartender:'🍸',Housekeeping:'🧹'};
const NAV_ITEMS = [
  {id:'dashboard',label:'Dashboard',icon:'⊞',roles:['SuperAdmin','Receptionist','Chef','Bartender','Housekeeping']},
  {id:'rooms',    label:'Rooms',    icon:'🏠',roles:['SuperAdmin','Receptionist','Housekeeping']},
  {id:'bookings', label:'Bookings', icon:'📋',roles:['SuperAdmin','Receptionist']},
  {id:'pos',      label:'POS',      icon:'🧾',roles:['SuperAdmin','Receptionist','Chef','Bartender']},
  {id:'inventory',label:'Inventory',icon:'📦',roles:['SuperAdmin']},
  {id:'reports',  label:'Reports',  icon:'📊',roles:['SuperAdmin']},
  {id:'users',    label:'Staff',    icon:'👥',roles:['SuperAdmin']},
];

// ═══════════════════════════════════════════════════════════════
//  API CLIENT
// ═══════════════════════════════════════════════════════════════
async function api(path, options = {}) {
  const token = STATE.token || localStorage.getItem('gp_token');
  const headers = {'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...(options.headers||{})};
  try {
    const res = await fetch(`${API_BASE}${path}`, {...options, headers});
    if (res.status === 401) { doLogout(); throw new Error('Session expired'); }
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || `Error ${res.status}`);
    return data;
  } catch(e) {
    if (e.message !== 'Session expired') showToast(e.message, 'error');
    throw e;
  }
}

// ═══════════════════════════════════════════════════════════════
//  DEMO DATA & MOCK AUTH
// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
//  DATA PERSISTENCE LAYER
// ═══════════════════════════════════════════════════════════════
class DataStore {
  constructor() {
    this.initData();
  }
  
  initData() {
    if (!localStorage.getItem('gp_db')) {
      const defaultData = {
        rooms: [
          {id:'r1',number:'101',type:'Standard',floor:1,price:25000,status:'Available',created_at:'2026-01-01'},
          {id:'r2',number:'102',type:'Standard',floor:1,price:25000,status:'Occupied',created_at:'2026-01-01'},
          {id:'r3',number:'201',type:'Deluxe',floor:2,price:45000,status:'Available',created_at:'2026-01-02'},
          {id:'r4',number:'202',type:'Deluxe',floor:2,price:45000,status:'Cleaning',created_at:'2026-01-02'},
          {id:'r5',number:'301',type:'Apartment',floor:3,price:65000,status:'Available',created_at:'2026-01-03'},
        ],
        bookings: [
          {id:'b1',guest_name:'John Doe',guest_phone:'08012345678',guest_email:'john@email.com',room_id:'r2',room_number:'102',room_type:'Standard',check_in:'2026-04-02',check_out:'2026-04-05',total_amount:75000,status:'Active',payment_status:'Pending',notes:'VIP guest',created_at:'2026-03-28',nights:3}
        ],
        products: [
          {id:'p1',name:'Jollof Rice',category:'Food',price:3500,stock:50,low_stock_threshold:10,created_at:'2026-01-01'},
          {id:'p2',name:'Fried Chicken',category:'Food',price:4200,stock:35,low_stock_threshold:10,created_at:'2026-01-01'},
          {id:'p3',name:'Fish & Chips',category:'Food',price:5000,stock:25,low_stock_threshold:10,created_at:'2026-01-01'},
          {id:'p4',name:'Coca Cola',category:'Drink',price:800,stock:100,low_stock_threshold:20,created_at:'2026-01-01'},
          {id:'p5',name:'Beer',category:'Drink',price:1500,stock:50,low_stock_threshold:20,created_at:'2026-01-01'},
        ],
        orders: [],
        inventoryLogs: [],
        users: [{id:'u1',name:'Admin',email:'admin@gp.ng',role:'SuperAdmin',phone:'08000000001',is_active:true,created_at:'2026-01-01'}],
      };
      localStorage.setItem('gp_db', JSON.stringify(defaultData));
    }
  }
  
  getData(key) { return JSON.parse(localStorage.getItem('gp_db') || '{}')[key] || []; }
  
  setData(key, data) {
    const db = JSON.parse(localStorage.getItem('gp_db') || '{}');
    db[key] = data;
    localStorage.setItem('gp_db', JSON.stringify(db));
  }
  
  getId(prefix) { return prefix + Date.now() + Math.random().toString(36).slice(2,6); }
  
  add(key, item) {
    const data = this.getData(key);
    item.id = item.id || this.getId(key[0]);
    item.created_at = item.created_at || new Date().toISOString().split('T')[0];
    data.push(item);
    this.setData(key, data);
    return item;
  }
  
  update(key, id, updates) {
    const data = this.getData(key);
    const item = data.find(i => i.id === id);
    if (!item) throw new Error('Item not found');
    Object.assign(item, updates);
    this.setData(key, data);
    return item;
  }
  
  delete(key, id) {
    const data = this.getData(key);
    this.setData(key, data.filter(i => i.id !== id));
  }
  
  find(key, id) { return this.getData(key).find(i => i.id === id); }
  
  filter(key, predicate) { return this.getData(key).filter(predicate); }
}

const DB = new DataStore();

// ═══════════════════════════════════════════════════════════════
//  DEMO CREDENTIALS
// ═══════════════════════════════════════════════════════════════

const DEMO_CREDENTIALS = {
  'admin@grandpalace.ng':      { password: 'admin123',   name: 'Admin User',      role: 'SuperAdmin' },
  'reception@grandpalace.ng':  { password: 'recep123',   name: 'Reception Team',  role: 'Receptionist' },
  'chef@grandpalace.ng':       { password: 'chef123',    name: 'Chef Kitchen',    role: 'Chef' },
  'bar@grandpalace.ng':        { password: 'bar123',     name: 'Bar Manager',     role: 'Bartender' },
  'house@grandpalace.ng':      { password: 'house123',   name: 'Housekeeper',     role: 'Housekeeping' },
};

async function mockLogin(email, password) {
  await new Promise(r => setTimeout(r, 300));
  const cred = DEMO_CREDENTIALS[email];
  if (!cred || cred.password !== password) throw new Error('Invalid credentials');
  return { data: { token: 'demo_token_'+Date.now(), user: { id: DB.getId('u'), email, name: cred.name, role: cred.role } } };
}

const API = {
  auth: { 
    login:(e,p) => mockLogin(e,p), 
    logout:() => Promise.resolve({data:{success:true}}) 
  },
  rooms: { 
    list:(p={}) => Promise.resolve({data:DB.getData('rooms')}), 
    available:(ci,co) => Promise.resolve({data:DB.filter('rooms',r=>r.status==='Available')}), 
    create:(b) => Promise.resolve({data:DB.add('rooms',{...b,status:'Available'})}), 
    updateStatus:(id,s) => Promise.resolve({data:DB.update('rooms',id,{status:s})}), 
    delete:(id) => { DB.delete('rooms',id); return Promise.resolve({data:{success:true}}); }
  },
  bookings: { 
    list:(p={}) => {
      let bookings = DB.getData('bookings');
      if(p.status) bookings = bookings.filter(b=>b.status===p.status);
      return Promise.resolve({data:bookings});
    },
    create:(b) => {
      const room = DB.find('rooms',b.room_id);
      if(!room) throw new Error('Room not found');
      const nights = Math.max(1,Math.ceil((new Date(b.check_out)-new Date(b.check_in))/86400000));
      const total_amount = room.price * nights;
      return Promise.resolve({data:DB.add('bookings',{...b,room_number:room.number,room_type:room.type,total_amount,nights,status:'Active',payment_status:'Pending'})});
    }, 
    update:(id,b) => Promise.resolve({data:DB.update('bookings',id,b)}), 
    checkout:(id,pm) => {
      const booking = DB.find('bookings',id);
      const room_id = booking.room_id;
      DB.update('bookings',id,{status:'Completed',payment_status:'Paid'});
      DB.update('rooms',room_id,{status:'Cleaning'});
      return Promise.resolve({data:{success:true}});
    },
    byPhone:(ph) => Promise.resolve({data:DB.filter('bookings',b=>b.guest_phone===ph)})
  },
  orders: { 
    list:(p={}) => Promise.resolve({data:DB.getData('orders')}), 
    create:(b) => {
      let total = 0;
      const items = b.items.map(item => {
        const product = DB.find('products',item.product_id);
        if(!product) throw new Error('Product not found');
        const itemTotal = product.price * item.quantity;
        total += itemTotal;
        DB.update('products',item.product_id,{stock:Math.max(0,product.stock-item.quantity)});
        return {product_id:item.product_id,product_name:product.name,category:product.category,price:product.price,quantity:item.quantity};
      });
      const order = DB.add('orders',{...b,items,total,status:'Pending',payment_status:b.payment_method==='Cash'?'Pending':'Paid',created_at:new Date().toISOString().split('T')[0]});
      return Promise.resolve({data:order});
    }, 
    updateStatus:(id,s) => Promise.resolve({data:DB.update('orders',id,{status:s})}), 
    updatePayment:(id,ps) => Promise.resolve({data:DB.update('orders',id,{payment_status:ps})})
  },
  products: { 
    list:(p={}) => Promise.resolve({data:DB.getData('products')}), 
    create:(b) => Promise.resolve({data:DB.add('products',{...b})}), 
    update:(id,b) => Promise.resolve({data:DB.update('products',id,b)}), 
    stockIn:(id,b) => {
      const p = DB.find('products',id);
      DB.update('products',id,{stock:p.stock+b.quantity});
      DB.add('inventoryLogs',{product_id:id,product_name:p.name,operation:'In',quantity:b.quantity,stock_after:p.stock+b.quantity,reference:b.reference||'Stock In',created_at:new Date().toISOString()});
      return Promise.resolve({data:{success:true}});
    }, 
    stockOut:(id,b) => {
      const p = DB.find('products',id);
      DB.update('products',id,{stock:Math.max(0,p.stock-b.quantity)});
      DB.add('inventoryLogs',{product_id:id,product_name:p.name,operation:'Out',quantity:b.quantity,stock_after:Math.max(0,p.stock-b.quantity),reference:b.reference||'Stock Out',created_at:new Date().toISOString()});
      return Promise.resolve({data:{success:true}});
    }, 
    allLogs:() => Promise.resolve({data:DB.getData('inventoryLogs')})
  },
  users: { 
    list:() => Promise.resolve({data:DB.getData('users')}), 
    create:(b) => Promise.resolve({data:DB.add('users',{...b,is_active:true})}), 
    update:(id,b) => Promise.resolve({data:DB.update('users',id,b)}), 
    changePassword:(id,b) => { DB.update('users',id,{password:b.newPassword}); return Promise.resolve({data:{success:true}}); }
  },
  dashboard:{ 
    summary:() => {
      const rooms = DB.getData('rooms');
      const bookings = DB.getData('bookings');
      const products = DB.getData('products');
      const orders = DB.getData('orders');
      const total = rooms.length;
      const occupied = rooms.filter(r=>r.status==='Occupied').length;
      const available = rooms.filter(r=>r.status==='Available').length;
      const cleaning = rooms.filter(r=>r.status==='Cleaning').length;
      const active = bookings.filter(b=>b.status==='Active').length;
      const unpaid = bookings.filter(b=>b.payment_status==='Pending').length;
      const low_stock = products.filter(p=>p.stock<=p.low_stock_threshold);
      const room_revenue = bookings.filter(b=>b.status==='Completed').reduce((s,b)=>s+b.total_amount,0);
      const fb_revenue = orders.filter(o=>o.payment_status==='Paid').reduce((s,o)=>s+o.total,0);
      return Promise.resolve({data:{total_rooms:total,occupied_rooms:occupied,available_rooms:available,cleaning_rooms:cleaning,maintenance_rooms:0,active_bookings:active,room_revenue,fb_revenue,unpaid_bookings:unpaid,low_stock_products:low_stock,low_stock_count:low_stock.length,maintenance_rooms:0}});
    }, 
    revenue:(d=30) => {
      const orders = DB.getData('orders');
      const bookings = DB.getData('bookings');
      const now = new Date();
      const past = new Date(now.getTime() - d*86400000);
      const room_revenue = bookings.filter(b=>new Date(b.created_at)>=past&&b.status==='Completed').map(b=>({date:b.created_at,room_revenue:b.total_amount}));
      const fb_revenue = orders.filter(o=>new Date(o.created_at)>=past&&o.payment_status==='Paid').map(o=>({date:o.created_at,fb_revenue:o.total}));
      return Promise.resolve({data:{room_revenue,fb_revenue}});
    }, 
    occupancy:() => {
      const rooms = DB.getData('rooms');
      const types = ['Standard','Deluxe','Apartment'];
      const occupancy = types.map(type=>{
        const roomsOfType = rooms.filter(r=>r.type===type);
        const total = roomsOfType.length;
        const occupied = roomsOfType.filter(r=>r.status==='Occupied').length;
        const available = roomsOfType.filter(r=>r.status==='Available').length;
        const cleaning = roomsOfType.filter(r=>r.status==='Cleaning').length;
        const maintenance = roomsOfType.filter(r=>r.status==='Maintenance').length;
        return {type,total,occupied,available,cleaning,maintenance,occupancy_rate:total>0?Math.round((occupied/total)*100):0};
      });
      return Promise.resolve({data:occupancy});
    }, 
    topProducts:(l=8) => {
      const orders = DB.getData('orders');
      const products = DB.getData('products');
      const productSales = {};
      orders.forEach(o=>{
        (o.items||[]).forEach(i=>{
          if(!productSales[i.product_id]) productSales[i.product_id] = {sales:0,revenue:0};
          productSales[i.product_id].sales += i.quantity;
          productSales[i.product_id].revenue += i.quantity * i.price;
        });
      });
      const top = Object.keys(productSales).map(pid=>{
        const p = DB.find('products',pid);
        return {...p, total_sold:productSales[pid].sales, total_revenue:productSales[pid].revenue};
      }).sort((a,b)=>b.total_sold-a.total_sold).slice(0,l);
      return Promise.resolve({data:top});
    }
  },
};

// ═══════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════
const fmt   = n => `₦${Number(n||0).toLocaleString('en-NG')}`;
const today = ()  => new Date().toISOString().split('T')[0];
const uid   = ()  => Math.random().toString(36).slice(2,8).toUpperCase();
const escHtml = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function badge(status) {
  const key = (status||'').toLowerCase().replace(/\s/g,'').replace(/&/g,'');
  return `<span class="badge badge-${key}">${escHtml(status)}</span>`;
}

let toastTimer;
function showToast(msg, type='success') {
  const t = document.getElementById('toast');
  t.textContent = (type==='success'?'✓ ':'✗ ') + msg;
  t.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.className='', 3500);
}

function showModal(html, maxW=560) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-box').style.maxWidth = maxW+'px';
  document.getElementById('modal-overlay').classList.add('open');
}
function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }
function closeModalOnBg(e) { if (e.target === document.getElementById('modal-overlay')) closeModal(); }

function setLoading(id, on, text='Save') {
  const el = document.getElementById(id);
  if (!el) return;
  el.disabled = on;
  el.textContent = on ? 'Saving…' : text;
}

// ═══════════════════════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════════════════════
function fillDemo(email, password) {
  document.getElementById('login-email').value    = email;
  document.getElementById('login-password').value = password;
}

async function doLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');
  const btn      = document.getElementById('login-btn');
  if (!email || !password) { errEl.textContent='Please enter email and password'; errEl.classList.remove('hidden'); return; }
  btn.disabled = true; btn.textContent = 'Signing in…'; errEl.classList.add('hidden');
  try {
    const res = await API.auth.login(email, password);
    STATE.token = res.data.token;
    STATE.user  = res.data.user;
    localStorage.setItem('gp_token', res.data.token);
    localStorage.setItem('gp_user',  JSON.stringify(res.data.user));
    initApp();
  } catch(e) {
    errEl.textContent = e.message || 'Login failed. Check your credentials.';
    errEl.classList.remove('hidden');
    btn.disabled = false; btn.textContent = 'Sign In';
  }
}

function doLogout() {
  clearInterval(STATE.pollTimer);
  STATE = {...STATE, user:null, token:null};
  localStorage.removeItem('gp_token');
  localStorage.removeItem('gp_user');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('login-password').value = '';
  document.getElementById('login-email').value = '';
}

// ═══════════════════════════════════════════════════════════════
//  APP INIT
// ═══════════════════════════════════════════════════════════════
function initApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').classList.remove('hidden');

  const u = STATE.user;
  const rc = ROLE_COLORS[u.role] || '#4f46e5';

  // Sidebar user info
  const av = document.getElementById('user-avatar');
  av.textContent = ROLE_ICONS[u.role];
  av.style.background = rc+'1a';
  av.style.border = `1px solid ${rc}44`;
  document.getElementById('user-display-name').textContent = u.name;
  document.getElementById('user-display-role').style.color = rc;
  document.getElementById('user-display-role').textContent = u.role;

  // Topbar badge
  const tb = document.getElementById('topbar-badge');
  tb.textContent = `${ROLE_ICONS[u.role]} ${u.role}`;
  tb.style.background = rc+'18'; tb.style.color = rc; tb.style.borderColor = rc+'30';

  // Date
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('en-NG',{weekday:'short',day:'numeric',month:'short',year:'numeric'});

  // Build nav
  buildNav();

  // Navigate
  navigateTo('dashboard');

  // Start polling (every 20s)
  clearInterval(STATE.pollTimer);
  STATE.pollTimer = setInterval(refreshCurrentPage, 20000);

  // Initialize mobile sidebar state
  if (window.innerWidth <= 768) {
    const overlay = document.getElementById('sidebar-overlay');
    if (overlay) overlay.classList.add('hidden');
  }
}

function buildNav() {
  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = '';
  NAV_ITEMS.filter(n => n.roles.includes(STATE.user.role)).forEach(n => {
    const btn = document.createElement('button');
    btn.className = 'nav-item';
    btn.dataset.page = n.id;
    btn.innerHTML = `<span style="font-size:15px;width:20px;text-align:center">${n.icon}</span>${n.label}`;
    btn.onclick = () => { navigateTo(n.id); closeSidebarMobile(); };
    nav.appendChild(btn);
  });
}

function toggleSidebar() {
  const app = document.getElementById('app');
  const overlay = document.getElementById('sidebar-overlay');
  app.classList.toggle('sidebar-open');
  if (overlay) overlay.classList.toggle('hidden');
}

function closeSidebarMobile() {
  if (window.innerWidth <= 768) {
    const app = document.getElementById('app');
    const overlay = document.getElementById('sidebar-overlay');
    app.classList.remove('sidebar-open');
    if (overlay) overlay.classList.add('hidden');
  }
}

window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    const app = document.getElementById('app');
    const overlay = document.getElementById('sidebar-overlay');
    app.classList.remove('sidebar-open');
    if (overlay) overlay.classList.add('hidden');
  }
});

function navigateTo(page) {
  STATE.currentPage = page;
  // Update active nav
  document.querySelectorAll('.nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.page === page);
  });
  const item = NAV_ITEMS.find(n=>n.id===page);
  document.getElementById('page-title').textContent = item ? item.label : 'Dashboard';
  renderPage(page);
}

async function refreshCurrentPage() {
  await renderPage(STATE.currentPage, true);
}

// ═══════════════════════════════════════════════════════════════
//  ROUTER
// ═══════════════════════════════════════════════════════════════
async function renderPage(page, silent=false) {
  const role = STATE.user.role;
  if (!silent) document.getElementById('content').innerHTML = `<div class="page-loader"><div class="spinner spinner-lg"></div> Loading…</div>`;

  try {
    if (page==='dashboard')  await renderDashboard();
    if (page==='rooms')      await renderRooms();
    if (page==='bookings')   await renderBookings();
    if (page==='pos')        await renderPOS();
    if (page==='inventory')  await renderInventory();
    if (page==='reports')    await renderReports();
    if (page==='users')      await renderUsers();
  } catch(e) {
    if (!silent) document.getElementById('content').innerHTML = `<div class="alert-danger">Failed to load page: ${escHtml(e.message)}</div>`;
  }
}

// ═══════════════════════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════════════════════
async function renderDashboard() {
  const role = STATE.user.role;
  const el = document.getElementById('content');

  if (role==='Chef') { await loadOrders(); return renderKitchen(); }
  if (role==='Bartender') { await loadOrders(); return renderBar(); }
  if (role==='Housekeeping') { await loadRooms(); return renderHousekeeping(); }

  // Load data
  const [sumRes, occRes, tpRes] = await Promise.allSettled([
    API.dashboard.summary(), API.dashboard.occupancy(), API.dashboard.topProducts()
  ]);
  if (sumRes.status==='fulfilled') STATE.dashboardSummary = sumRes.value.data;
  if (occRes.status==='fulfilled') STATE.occupancy = occRes.value.data;
  if (tpRes.status==='fulfilled')  STATE.topProducts = tpRes.value.data;

  const s = STATE.dashboardSummary || {};
  const total = (parseFloat(s.room_revenue)||0)+(parseFloat(s.fb_revenue)||0);
  const lowStock = s.low_stock_products || [];

  if (role==='Receptionist') {
    await loadRooms(); await loadBookings({status:'Active'});
    const av = STATE.rooms.filter(r=>r.status==='Available').length;
    const oc = STATE.rooms.filter(r=>r.status==='Occupied').length;
    const cl = STATE.rooms.filter(r=>r.status==='Cleaning').length;
    el.innerHTML = `
      <div class="stat-grid">
        ${statCard('Available Rooms',av,'#16a34a','🟢')}
        ${statCard('Occupied',oc,'#4f46e5','🔴')}
        ${statCard('Cleaning',cl,'#d97706','🧹')}
        ${statCard('Active Bookings',STATE.bookings.length,'#0891b2','📋')}
      </div>
      <div class="two-col">
        ${recentBookingsCard()}
        ${roomStatusCard()}
      </div>`;
    return;
  }

  // Super Admin
  el.innerHTML = `
    ${lowStock.length?`<div class="alert-danger">⚠️ Low Stock: ${lowStock.map(p=>`${escHtml(p.name)} (${p.stock})`).join(', ')}</div>`:''}
    <div class="stat-grid">
      ${statCard('Total Rooms',s.total_rooms||0,'#7c3aed','🏠')}
      ${statCard('Occupied',s.occupied_rooms||0,'#dc2626','🔴')}
      ${statCard('Available',s.available_rooms||0,'#16a34a','🟢')}
      ${statCard('Cleaning',s.cleaning_rooms||0,'#d97706','🧹')}
      ${statCard('Active Bookings',s.active_bookings||0,'#0891b2','📋')}
      ${statCard('Total Revenue',fmt(total),'#16a34a','💰',true)}
    </div>
    <div class="three-col" style="margin-bottom:20px">
      ${statCard('Room Revenue',fmt(s.room_revenue||0),'#4f46e5','🏨',true)}
      ${statCard('F&B Revenue',fmt(s.fb_revenue||0),'#d97706','🍽️',true)}
      ${statCard('Unpaid Bookings',s.unpaid_bookings||0,'#dc2626','⚠️')}
    </div>
    <div class="two-col">
      <div class="card">
        <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Room Occupancy</h3>
        ${STATE.occupancy.map(row=>`
          <div style="margin-bottom:14px">
            <div class="flex justify-between" style="margin-bottom:5px">
              <span style="color:#e2e8f0;font-size:13px;font-weight:500">${escHtml(row.type)}</span>
              <span class="text-muted" style="font-size:12px">${row.occupied}/${row.total} (${row.occupancy_rate}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${row.occupancy_rate}%;background:${row.occupancy_rate>70?'#16a34a':row.occupancy_rate>30?'#d97706':'#4f46e5'}"></div></div>
          </div>`).join('')}
      </div>
      <div class="card">
        <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Top Products</h3>
        ${STATE.topProducts.length===0?'<p class="text-muted" style="font-size:13px">No sales yet</p>':
          STATE.topProducts.map((p,i)=>`
            <div class="flex items-center" style="gap:10px;padding:7px 0;border-bottom:1px solid #0f172a">
              <span style="font-size:12px;font-weight:700;color:#475569;min-width:18px">#${i+1}</span>
              <div style="flex:1;min-width:0">
                <div class="flex justify-between" style="margin-bottom:3px">
                  <p style="color:#e2e8f0;font-size:12px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(p.name)}</p>
                  <span class="text-muted" style="font-size:10px;flex-shrink:0;margin-left:6px">${p.total_sold} sold</span>
                </div>
                <div style="height:3px;background:#0f172a;border-radius:2px">
                  <div style="width:${Math.min(100,(p.total_sold/(STATE.topProducts[0]?.total_sold||1))*100)}%;height:100%;background:linear-gradient(90deg,#4f46e5,#7c3aed);border-radius:2px"></div>
                </div>
              </div>
              <span class="text-accent" style="font-size:11px;font-weight:600;min-width:70px;text-align:right">${fmt(p.total_revenue)}</span>
            </div>`).join('')}
      </div>
    </div>`;
}

function statCard(label,value,color,icon,small=false) {
  return `<div class="stat-card">
    <div class="flex justify-between items-center">
      <div>
        <p class="stat-label">${escHtml(label)}</p>
        <p class="stat-value${small?' sm':''}">${escHtml(String(value))}</p>
      </div>
      <span style="font-size:20px;opacity:.7">${icon}</span>
    </div>
    <div class="stat-bar" style="background:${color}44"><div style="width:60%;height:100%;background:${color};border-radius:2px"></div></div>
  </div>`;
}

function recentBookingsCard() {
  return `<div class="card">
    <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Recent Bookings</h3>
    ${STATE.bookings.slice(0,6).map(b=>`
      <div class="flex justify-between items-center" style="padding:10px 0;border-bottom:1px solid #1e293b">
        <div>
          <p style="color:#e2e8f0;font-size:13px;font-weight:500">${escHtml(b.guest_name)}</p>
          <p class="text-muted" style="font-size:11px">${escHtml(b.guest_phone)} • Room ${escHtml(b.room_number||'')}</p>
        </div>
        <div style="text-align:right">${badge(b.status)}<p class="text-muted" style="font-size:11px;margin-top:3px">${escHtml(b.payment_status||'')}</p></div>
      </div>`).join('')}
    ${STATE.bookings.length===0?'<p class="text-muted" style="font-size:13px">No active bookings</p>':''}
  </div>`;
}

function roomStatusCard() {
  const types = ['Standard','Deluxe','Apartment'];
  const statusColors = {Available:'#14532d',Occupied:'#1e3a8a',Cleaning:'#78350f',Maintenance:'#1f2937'};
  const statusTextColors = {Available:'#86efac',Occupied:'#93c5fd',Cleaning:'#fcd34d',Maintenance:'#9ca3af'};
  return `<div class="card">
    <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Room Status</h3>
    ${types.map(type=>{
      const rooms = STATE.rooms.filter(r=>r.type===type);
      return `<div style="margin-bottom:12px">
        <p style="color:#94a3b8;font-size:12px;font-weight:600;margin-bottom:6px">${type}</p>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          ${rooms.map(r=>`<div title="${escHtml(r.status)}" style="width:34px;height:34px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;background:${statusColors[r.status]||'#1f2937'};color:${statusTextColors[r.status]||'#9ca3af'}">${escHtml(r.number.slice(-2))}</div>`).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

// Kitchen / Bar / Housekeeping dashboards
function renderKitchen() {
  const el = document.getElementById('content');
  const foodOrders = STATE.orders.filter(o=>o.items?.some(i=>i.category==='Food'||!i.category) && ['Pending','Preparing','Ready'].includes(o.status));
  el.innerHTML = `
    <div class="stat-grid" style="margin-bottom:20px">
      ${statCard('Pending',foodOrders.filter(o=>o.status==='Pending').length,'#d97706','⏳')}
      ${statCard('Preparing',foodOrders.filter(o=>o.status==='Preparing').length,'#0891b2','🍳')}
      ${statCard('Ready',foodOrders.filter(o=>o.status==='Ready').length,'#16a34a','✅')}
    </div>
    <h3 style="color:#f1f5f9;font-size:15px;font-weight:600;margin-bottom:14px">Kitchen Orders</h3>
    ${foodOrders.length===0?'<p class="text-muted" style="font-size:13px">No active food orders</p>':''}
    <div class="room-grid">
      ${foodOrders.map(o=>`
        <div style="background:#1e293b;border-radius:12px;padding:16px;border:1px solid ${o.status==='Pending'?'#78350f':o.status==='Preparing'?'#1e3a8a':'#14532d'}">
          <div class="flex justify-between" style="margin-bottom:10px">
            <span style="color:#a78bfa;font-weight:700;font-size:13px">#${escHtml(o.id.slice(-6))}</span>
            ${badge(o.status)}
          </div>
          ${(o.items||[]).map(i=>`<p style="color:#cbd5e1;font-size:13px;margin-bottom:4px">• ${escHtml(i.product_name)} ×${i.quantity}</p>`).join('')}
          ${o.status!=='Ready'?`<button class="btn btn-primary w-full" style="margin-top:12px;font-size:12px;justify-content:center" onclick="advanceKitchenOrder('${o.id}','${o.status}')">${o.status==='Pending'?'Start Preparing':'Mark Ready'}</button>`:''}
        </div>`).join('')}
    </div>`;
}

function renderBar() {
  const el = document.getElementById('content');
  const drinkOrders = STATE.orders.filter(o=>o.items?.some(i=>i.category==='Drink'||!i.category) && ['Pending','Preparing','Ready'].includes(o.status));
  el.innerHTML = `
    <div class="stat-grid" style="margin-bottom:20px">
      ${statCard('Active Drink Orders',drinkOrders.length,'#dc2626','🍸')}
      ${statCard('Served Today',STATE.orders.filter(o=>o.status==='Served').length,'#16a34a','✓')}
    </div>
    <h3 style="color:#f1f5f9;font-size:15px;font-weight:600;margin-bottom:14px">Bar Orders</h3>
    ${drinkOrders.length===0?'<p class="text-muted" style="font-size:13px">No active drink orders</p>':''}
    <div class="room-grid">
      ${drinkOrders.map(o=>`
        <div style="background:#1e293b;border-radius:12px;padding:16px;border:1px solid #1e3a8a">
          <div class="flex justify-between" style="margin-bottom:10px">
            <span style="color:#93c5fd;font-weight:700;font-size:13px">#${escHtml(o.id.slice(-6))}</span>
            ${badge(o.status)}
          </div>
          ${(o.items||[]).map(i=>`<p style="color:#cbd5e1;font-size:13px;margin-bottom:4px">• ${escHtml(i.product_name)} ×${i.quantity}</p>`).join('')}
          <button class="btn btn-success w-full" style="margin-top:12px;font-size:12px;justify-content:center" onclick="serveOrder('${o.id}')">Mark as Served</button>
        </div>`).join('')}
    </div>`;
}

function renderHousekeeping() {
  const el = document.getElementById('content');
  const cleaningRooms = STATE.rooms.filter(r=>r.status==='Cleaning');
  el.innerHTML = `
    <div class="stat-grid" style="margin-bottom:20px">
      ${statCard('Need Cleaning',cleaningRooms.length,'#d97706','🧹')}
      ${statCard('Available',STATE.rooms.filter(r=>r.status==='Available').length,'#16a34a','✅')}
    </div>
    <h3 style="color:#f1f5f9;font-size:15px;font-weight:600;margin-bottom:14px">Rooms Needing Cleaning</h3>
    ${cleaningRooms.length===0?'<p class="text-muted" style="font-size:13px">✓ No rooms need cleaning right now</p>':''}
    <div class="room-grid">
      ${cleaningRooms.map(r=>`
        <div style="background:#1e293b;border-radius:12px;padding:16px;border:1px solid #78350f;text-align:center">
          <div style="font-size:28px;margin-bottom:8px">🧹</div>
          <p style="font-size:20px;font-weight:700;color:#f1f5f9">Room ${escHtml(r.number)}</p>
          <p class="text-muted" style="font-size:12px;margin-bottom:12px">${escHtml(r.type)} • Floor ${r.floor}</p>
          <button class="btn btn-success w-full" style="font-size:12px;justify-content:center" onclick="markRoomAvailable('${r.id}')">Mark Available</button>
        </div>`).join('')}
    </div>`;
}

// ═══════════════════════════════════════════════════════════════
//  ROOMS PAGE
// ═══════════════════════════════════════════════════════════════
async function loadRooms(params={}) { const r=await API.rooms.list(params); STATE.rooms=r.data||[]; }

async function renderRooms() {
  await loadRooms();
  const role = STATE.user.role;
  const statuses = ['All','Available','Occupied','Cleaning','Maintenance'];
  const statusEmoji = {Available:'🟢',Occupied:'🔴',Cleaning:'🟡',Maintenance:'⚫'};
  const rooms = STATE.roomFilter==='All' ? STATE.rooms : STATE.rooms.filter(r=>r.status===STATE.roomFilter);
  const canEdit = ['SuperAdmin','Receptionist','Housekeeping'].includes(role);

  document.getElementById('content').innerHTML = `
    <div class="section-header">
      <div class="filter-tabs">
        ${statuses.map(s=>`<button class="filter-tab${STATE.roomFilter===s?' active':''}" onclick="setRoomFilter('${s}')">${s}</button>`).join('')}
      </div>
      <div class="flex items-center gap-10">
        <span class="text-muted" style="font-size:12px">${rooms.length} rooms</span>
        ${role==='SuperAdmin'?`<button class="btn btn-primary btn-sm" onclick="openAddRoomModal()">+ Add Room</button>`:''}
      </div>
    </div>
    <div style="display:flex;gap:16px;margin-bottom:14px;flex-wrap:wrap">
      ${Object.entries(statusEmoji).map(([s,e])=>`<span class="text-muted" style="font-size:12px">${e} ${s}</span>`).join('')}
    </div>
    <div class="room-grid">
      ${rooms.map(r=>`
        <div class="room-card" style="border-color:${r.status==='Available'?'#334155':r.status==='Occupied'?'#1e3a8a':r.status==='Cleaning'?'#78350f':'#374151'}">
          <div style="font-size:26px;margin-bottom:8px">${statusEmoji[r.status]||'⚫'}</div>
          <p style="font-size:22px;font-weight:700;color:#f1f5f9">Room ${escHtml(r.number)}</p>
          <p class="text-muted" style="font-size:11px;margin-bottom:6px">${escHtml(r.type)} • Floor ${r.floor}</p>
          <p style="font-size:14px;font-weight:600;color:#a78bfa;margin-bottom:10px">${fmt(r.price)}/night</p>
          ${badge(r.status)}
          ${canEdit?`<select class="input" style="margin-top:10px;font-size:11px;padding:6px 8px" onchange="updateRoomStatus('${r.id}',this.value)">
            <option${r.status==='Available'?' selected':''}>Available</option>
            <option${r.status==='Occupied'?' selected':''}>Occupied</option>
            <option${r.status==='Cleaning'?' selected':''}>Cleaning</option>
            <option${r.status==='Maintenance'?' selected':''}>Maintenance</option>
          </select>`:''}
        </div>`).join('')}
      ${rooms.length===0?'<p class="text-muted" style="font-size:13px">No rooms found</p>':''}
    </div>`;
}

function setRoomFilter(f) { STATE.roomFilter=f; renderRooms(); }

async function updateRoomStatus(id, status) {
  try { await API.rooms.updateStatus(id, status); showToast(`Room updated to ${status}`); await renderRooms(); }
  catch(e) {}
}

async function markRoomAvailable(id) { await updateRoomStatus(id,'Available'); await renderDashboard(); }

function openAddRoomModal() {
  showModal(`
    <h2 class="modal-title">Add New Room</h2>
    <div class="form-group"><label class="label">Room Number</label><input class="input" id="m-room-number" placeholder="e.g. 401"></div>
    <div class="form-group"><label class="label">Type</label>
      <select class="input" id="m-room-type"><option>Standard</option><option>Deluxe</option><option>Apartment</option></select></div>
    <div class="form-row">
      <div class="form-group"><label class="label">Floor</label><input class="input" type="number" id="m-room-floor" value="1" min="1"></div>
      <div class="form-group"><label class="label">Price / Night (₦)</label><input class="input" type="number" id="m-room-price" placeholder="25000"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="save-room-btn" onclick="saveRoom()">Add Room</button>
    </div>`);
}

async function saveRoom() {
  const number = document.getElementById('m-room-number').value.trim();
  const type   = document.getElementById('m-room-type').value;
  const floor  = parseInt(document.getElementById('m-room-floor').value)||1;
  const price  = parseFloat(document.getElementById('m-room-price').value)||0;
  if (!number||!price) return showToast('Number and price required','error');
  setLoading('save-room-btn',true,'Add Room');
  try { await API.rooms.create({number,type,floor,price}); showToast('Room added'); closeModal(); await renderRooms(); }
  catch(e) {} finally { setLoading('save-room-btn',false,'Add Room'); }
}

// ═══════════════════════════════════════════════════════════════
//  BOOKINGS PAGE
// ═══════════════════════════════════════════════════════════════
async function loadBookings(params={}) { const r=await API.bookings.list(params); STATE.bookings=r.data||[]; }

async function renderBookings() {
  const params = STATE.bookingFilter!=='All'?{status:STATE.bookingFilter}:{};
  await loadBookings(params);
  const filters = ['Active','Completed','All'];

  document.getElementById('content').innerHTML = `
    <div class="section-header">
      <div class="filter-tabs">
        ${filters.map(f=>`<button class="filter-tab${STATE.bookingFilter===f?' active':''}" onclick="setBookingFilter('${f}')">${f}</button>`).join('')}
      </div>
      <button class="btn btn-primary" onclick="openCreateBookingModal()">+ New Booking</button>
    </div>
    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:1.5fr 1fr 1fr 1fr 1fr 1fr auto">
        <span>Guest</span><span>Phone</span><span>Room</span><span>Check-in</span><span>Check-out</span><span>Amount</span><span>Action</span>
      </div>
      ${STATE.bookings.map(b=>`
        <div class="table-row" style="grid-template-columns:1.5fr 1fr 1fr 1fr 1fr 1fr auto">
          <div>${escHtml(b.guest_name||'')} ${badge(b.status)}</div>
          <span>${escHtml(b.guest_phone||'')}</span>
          <span style="color:#a78bfa">${escHtml(b.room_number||'')} <span class="text-muted" style="font-size:11px">(${escHtml(b.room_type||'')})</span></span>
          <span>${escHtml(b.check_in||'')}</span>
          <span>${escHtml(b.check_out||'')}</span>
          <div>
            <p style="color:#f1f5f9;font-weight:600">${fmt(b.total_amount||0)}</p>
            <span class="badge badge-${(b.payment_status||'').toLowerCase()}" style="cursor:pointer" onclick="toggleBookingPaid('${b.id}','${b.payment_status}')">${escHtml(b.payment_status||'')}</span>
          </div>
          <div>${b.status==='Active'?`<button class="btn btn-danger btn-sm" onclick="openCheckoutModal(${escHtml(JSON.stringify(b)).replace(/'/g,'&#39;')})">Check Out</button>`:''}</div>
        </div>`).join('')}
      ${STATE.bookings.length===0?'<div class="table-empty">No bookings found</div>':''}
    </div>`;
}

function setBookingFilter(f) { STATE.bookingFilter=f; renderBookings(); }

async function toggleBookingPaid(id, current) {
  try { await API.bookings.update(id,{payment_status:current==='Paid'?'Pending':'Paid'}); showToast('Payment status updated'); await renderBookings(); }
  catch(e) {}
}

function openCreateBookingModal() {
  showModal(`
    <h2 class="modal-title">New Booking</h2>
    <div class="form-group"><label class="label">Guest Name *</label><input class="input" id="m-guest-name" placeholder="Full name"></div>
    <div class="form-row">
      <div class="form-group"><label class="label">Phone * (Guest ID)</label><input class="input" id="m-guest-phone" placeholder="08XXXXXXXXX"></div>
      <div class="form-group"><label class="label">Email</label><input class="input" type="email" id="m-guest-email" placeholder="optional"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="label">Check-in *</label><input class="input" type="date" id="m-checkin" value="${today()}" onchange="loadAvailableRooms()"></div>
      <div class="form-group"><label class="label">Check-out *</label><input class="input" type="date" id="m-checkout" onchange="loadAvailableRooms()"></div>
    </div>
    <div class="form-group"><label class="label">Select Room *</label>
      <select class="input" id="m-room-id" onchange="calcBookingTotal()"><option value="">-- Set dates first --</option></select>
    </div>
    <div class="form-group"><label class="label">Notes</label><input class="input" id="m-booking-notes" placeholder="Special requests…"></div>
    <div id="m-booking-total" class="hidden" style="background:#0f172a;border-radius:8px;padding:10px 14px;border:1px solid #334155;margin-bottom:14px"></div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="save-booking-btn" onclick="saveBooking()">Create Booking</button>
    </div>`);
}

let _availableRooms = [];
async function loadAvailableRooms() {
  const ci = document.getElementById('m-checkin')?.value;
  const co = document.getElementById('m-checkout')?.value;
  if (!ci||!co||co<=ci) return;
  try {
    const res = await API.rooms.available(ci,co);
    _availableRooms = res.data||[];
    const sel = document.getElementById('m-room-id');
    if (!sel) return;
    sel.innerHTML = `<option value="">-- ${_availableRooms.length} available rooms --</option>` +
      _availableRooms.map(r=>`<option value="${r.id}">${escHtml(`Room ${r.number} — ${r.type} (${fmt(r.price)}/night)`)}</option>`).join('');
  } catch(e) {}
}

function calcBookingTotal() {
  const ci  = document.getElementById('m-checkin')?.value;
  const co  = document.getElementById('m-checkout')?.value;
  const rid = document.getElementById('m-room-id')?.value;
  const div = document.getElementById('m-booking-total');
  if (!ci||!co||!rid||!div) return;
  const room = _availableRooms.find(r=>r.id===rid);
  if (!room) return;
  const nights = Math.max(1,Math.ceil((new Date(co)-new Date(ci))/86400000));
  const total  = room.price*nights;
  div.innerHTML = `<p style="color:#a78bfa;font-weight:700;font-size:16px">Estimated Total: ${fmt(total)} (${nights} night${nights>1?'s':''})</p>`;
  div.classList.remove('hidden');
}

async function saveBooking() {
  const data = {
    guest_name:  document.getElementById('m-guest-name').value.trim(),
    guest_phone: document.getElementById('m-guest-phone').value.trim(),
    guest_email: document.getElementById('m-guest-email').value.trim()||undefined,
    room_id:     document.getElementById('m-room-id').value,
    check_in:    document.getElementById('m-checkin').value,
    check_out:   document.getElementById('m-checkout').value,
    notes:       document.getElementById('m-booking-notes').value.trim()||undefined,
  };
  if (!data.guest_name||!data.guest_phone||!data.room_id||!data.check_in||!data.check_out)
    return showToast('Please fill all required fields','error');
  setLoading('save-booking-btn',true,'Create Booking');
  try { await API.bookings.create(data); showToast('Booking created!'); closeModal(); await renderBookings(); }
  catch(e) {} finally { setLoading('save-booking-btn',false,'Create Booking'); }
}

function openCheckoutModal(b) {
  showModal(`
    <h2 class="modal-title">Guest Check-Out</h2>
    <div style="background:#0f172a;border-radius:10px;padding:16px;margin-bottom:20px">
      <p style="color:#94a3b8;font-size:13px;margin-bottom:6px"><span style="color:#e2e8f0;font-weight:600">Guest:</span> ${escHtml(b.guest_name)}</p>
      <p style="color:#94a3b8;font-size:13px;margin-bottom:6px"><span style="color:#e2e8f0;font-weight:600">Room:</span> ${escHtml(b.room_number||'')} (${escHtml(b.room_type||'')})</p>
      <p style="color:#94a3b8;font-size:13px;margin-bottom:6px"><span style="color:#e2e8f0;font-weight:600">Stay:</span> ${escHtml(b.check_in)} → ${escHtml(b.check_out)} (${b.nights||0} nights)</p>
      <div class="divider">
        <p style="color:#94a3b8;font-size:13px">Room charges: <span style="color:#f1f5f9">${fmt(b.room_charges||0)}</span></p>
        <p style="color:#94a3b8;font-size:13px">F&B charged to room: <span style="color:#f1f5f9">${fmt(b.extra_charges||0)}</span></p>
        <p style="color:#a78bfa;font-size:18px;font-weight:700;margin-top:8px">Total: ${fmt(b.total_amount||0)}</p>
      </div>
    </div>
    <div class="form-group"><label class="label">Payment Method</label>
      <select class="input" id="m-checkout-pm"><option>Cash</option><option>Bank Transfer</option><option>POS</option></select>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-success" id="checkout-btn" onclick="doCheckout('${b.id}')">Confirm Check-Out</button>
    </div>`);
}

async function doCheckout(id) {
  const pm = document.getElementById('m-checkout-pm').value;
  setLoading('checkout-btn',true,'Confirm Check-Out');
  try { await API.bookings.checkout(id,pm); showToast('Checkout complete! Room set to Cleaning.'); closeModal(); await renderBookings(); }
  catch(e) {} finally { setLoading('checkout-btn',false,'Confirm Check-Out'); }
}

// ═══════════════════════════════════════════════════════════════
//  POS PAGE
// ═══════════════════════════════════════════════════════════════
async function loadOrders(params={}) { const r=await API.orders.list(params); STATE.orders=r.data||[]; }

async function renderPOS() {
  await Promise.all([
    API.products.list().then(r=>STATE.products=r.data||[]),
    loadOrders(),
    loadBookings({status:'Active'})
  ]);

  document.getElementById('content').innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:20px">
      <button class="filter-tab${STATE.posTab==='order'?' active':''}" onclick="setPosTab('order')">New Order</button>
      <button class="filter-tab${STATE.posTab==='history'?' active':''}" onclick="setPosTab('history')">Order History</button>
    </div>
    <div id="pos-inner"></div>`;
  renderPOSInner();
}

function setPosTab(t) { STATE.posTab=t; renderPOSInner(); }

function renderPOSInner() {
  const el = document.getElementById('pos-inner');
  if (!el) return;
  if (STATE.posTab==='order') renderPOSOrder(el);
  else renderPOSHistory(el);
}

function renderPOSOrder(el) {
  const products = STATE.posCategory==='All' ? STATE.products : STATE.products.filter(p=>p.category===STATE.posCategory);
  const cart = STATE.cart;
  const total = cart.reduce((s,i)=>s+(i.price*i.qty),0);

  el.innerHTML = `
    <div class="pos-layout">
      <div>
        <div style="display:flex;gap:8px;margin-bottom:14px">
          ${['All','Food','Drink'].map(c=>`<button class="filter-tab${STATE.posCategory===c?' active':''}" style="${c==='Food'?"background:${STATE.posCategory===c?'linear-gradient(135deg,#d97706,#b45309)':'#1e293b'};color:${STATE.posCategory===c?'#fff':'#94a3b8'}":''}" onclick="setPosCategory('${c}')">${c}</button>`).join('')}
        </div>
        <div class="product-grid">
          ${products.map(p=>`
            <div class="product-card${p.stock<=0?' out-of-stock':''}" onclick="${p.stock>0?`addToCart('${p.id}')`:''}" >
              <div style="font-size:22px;margin-bottom:6px">${p.category==='Food'?'🍽️':'🍹'}</div>
              <p style="font-size:13px;font-weight:600;color:#e2e8f0;line-height:1.3">${escHtml(p.name)}</p>
              <p style="font-size:12px;color:#a78bfa;font-weight:700;margin-top:4px">${fmt(p.price)}</p>
              <p style="font-size:10px;color:${p.stock<10?'#fca5a5':'#64748b'};margin-top:2px">Stock: ${p.stock}</p>
            </div>`).join('')}
        </div>
      </div>
      <div class="cart-box">
        <h3 style="color:#f1f5f9;font-size:15px;font-weight:700;margin-bottom:14px">🧾 Order</h3>
        ${cart.length===0?`<p class="text-muted" style="font-size:13px;text-align:center;padding:20px 0">Add items to order</p>`:`
          <div class="cart-items">
            ${cart.map(item=>`
              <div class="cart-item">
                <div style="flex:1;min-width:0">
                  <p style="font-size:12px;color:#e2e8f0;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(item.name)}</p>
                  <p class="text-muted" style="font-size:11px">${fmt(item.price)}</p>
                </div>
                <div style="display:flex;align-items:center;gap:5px">
                  <button class="qty-btn" onclick="updateCartQty('${item.id}',${item.qty-1})">−</button>
                  <span style="color:#f1f5f9;font-weight:600;font-size:12px;min-width:16px;text-align:center">${item.qty}</span>
                  <button class="qty-btn" onclick="updateCartQty('${item.id}',${item.qty+1})">+</button>
                </div>
                <p style="font-size:12px;color:#a78bfa;font-weight:600;min-width:60px;text-align:right">${fmt(item.price*item.qty)}</p>
              </div>`).join('')}
          </div>`}
        <div class="divider">
          <div class="flex justify-between" style="margin-bottom:14px">
            <span class="text-muted" style="font-size:13px">Total</span>
            <span style="color:#a78bfa;font-size:18px;font-weight:700">${fmt(total)}</span>
          </div>
          <div class="form-group">
            <label class="label">Table Ref</label>
            <input class="input" style="font-size:12px" id="pos-table-ref" placeholder="Table 3 / Room service">
          </div>
          <div class="form-group">
            <label class="label">Payment Method</label>
            <select class="input" style="font-size:12px" id="pos-pay-method" onchange="toggleChargeToRoom()">
              <option>Cash</option><option>Bank Transfer</option><option>POS</option><option>Charge to Room</option>
            </select>
          </div>
          <div id="pos-booking-wrap" class="form-group hidden">
            <label class="label">Booking</label>
            <select class="input" style="font-size:12px" id="pos-booking-id">
              <option value="">-- Select active booking --</option>
              ${STATE.bookings.map(b=>`<option value="${b.id}">${escHtml(b.guest_name)} — Room ${escHtml(b.room_number||'')}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="label">Notes</label>
            <input class="input" style="font-size:12px" id="pos-notes" placeholder="Special instructions…">
          </div>
          <button class="btn btn-primary w-full" style="padding:12px;justify-content:center" id="place-order-btn" onclick="placeOrder()" ${cart.length===0?'disabled':''}>Place Order</button>
          ${cart.length>0?`<button class="btn btn-ghost w-full" style="margin-top:8px;font-size:12px;justify-content:center" onclick="clearCart()">Clear Cart</button>`:''}
        </div>
      </div>
    </div>`;
}

function renderPOSHistory(el) {
  el.innerHTML = `
    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:1fr 2fr 1fr 1.2fr 0.8fr 1.2fr auto">
        <span>Order ID</span><span>Items</span><span>Total</span><span>Payment</span><span>Status</span><span>Payment Status</span><span>Action</span>
      </div>
      ${STATE.orders.map(o=>`
        <div class="table-row" style="grid-template-columns:1fr 2fr 1fr 1.2fr 0.8fr 1.2fr auto">
          <span style="color:#a78bfa;font-weight:600">#${escHtml(o.id.slice(-6))}</span>
          <span class="text-muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(o.items||[]).slice(0,3).map(i=>`${escHtml(i.product_name)}×${i.quantity}`).join(', ')}${(o.items||[]).length>3?` +${o.items.length-3} more`:''}</span>
          <span style="color:#f1f5f9;font-weight:600">${fmt(o.total||0)}</span>
          <span style="font-size:11px;color:#cbd5e1">${escHtml(o.payment_method||'')}</span>
          <select class="input" style="font-size:10px;padding:4px 8px;width:80px" onchange="updateOrderStatus('${o.id}',this.value)">
            ${['Pending','Preparing','Ready','Served'].map(s=>`<option${o.status===s?' selected':''}>${s}</option>`).join('')}
          </select>
          <select class="input" style="font-size:10px;padding:4px 8px;width:100px" onchange="updateOrderPayment('${o.id}',this.value)">
            <option${o.payment_status==='Pending'?' selected':''}'>Pending</option>
            <option${o.payment_status==='Paid'?' selected':''}>Paid</option>
            <option${o.payment_status==='Cancelled'?' selected':''}>Cancelled</option>
          </select>
          <div style="display:flex;gap:4px"><button class="btn btn-sm btn-ghost" onclick="alert('Order #${o.id.slice(-6)}\n\nItems:\n${(o.items||[]).map(i=>i.product_name+' ×'+i.quantity).join('\n')}\n\nTotal: ${fmt(o.total||0)}')" style="padding:4px 8px;font-size:10px">Details</button></div>
        </div>`).join('')}
      ${STATE.orders.length===0?'<div class="table-empty">No orders yet</div>':''}
    </div>`;
}

function setPosCategory(c) { STATE.posCategory=c; renderPOSInner(); }
function toggleChargeToRoom() {
  const pm = document.getElementById('pos-pay-method')?.value;
  document.getElementById('pos-booking-wrap')?.classList.toggle('hidden', pm!=='Charge to Room');
}

function addToCart(productId) {
  const p = STATE.products.find(p=>p.id===productId);
  if (!p||p.stock<=0) { showToast('Out of stock!','error'); return; }
  const existing = STATE.cart.find(i=>i.id===productId);
  if (existing) {
    if (existing.qty>=p.stock) { showToast('Not enough stock','error'); return; }
    STATE.cart = STATE.cart.map(i=>i.id===productId?{...i,qty:i.qty+1}:i);
  } else {
    STATE.cart = [...STATE.cart, {id:p.id,name:p.name,price:p.price,category:p.category,qty:1,maxStock:p.stock}];
  }
  renderPOSInner();
}

function updateCartQty(id, qty) {
  if (qty<=0) STATE.cart = STATE.cart.filter(i=>i.id!==id);
  else STATE.cart = STATE.cart.map(i=>i.id===id?{...i,qty:Math.min(qty,i.maxStock)}:i);
  renderPOSInner();
}
function clearCart() { STATE.cart=[]; renderPOSInner(); }

async function placeOrder() {
  const pm = document.getElementById('pos-pay-method')?.value||'Cash';
  const bid = document.getElementById('pos-booking-id')?.value;
  if (pm==='Charge to Room'&&!bid) { showToast('Select a booking','error'); return; }
  if (STATE.cart.length===0) { showToast('Cart is empty','error'); return; }
  const payload = {
    items: STATE.cart.map(i=>({product_id:i.id,quantity:i.qty})),
    payment_method: pm,
    booking_id: pm==='Charge to Room'?bid:undefined,
    table_ref: document.getElementById('pos-table-ref')?.value||undefined,
    notes: document.getElementById('pos-notes')?.value||undefined,
  };
  setLoading('place-order-btn',true,'Place Order');
  try {
    await API.orders.create(payload);
    STATE.cart=[];
    showToast('Order placed successfully!');
    await renderPOS();
  } catch(e) {} finally { setLoading('place-order-btn',false,'Place Order'); }
}

async function updateOrderStatus(id, status) {
  try { await API.orders.updateStatus(id, status); showToast(`Order marked as ${status}`); await loadOrders(); renderPOSHistory(document.getElementById('pos-inner')); }
  catch(e) { showToast('Error updating order','error'); }
}

async function updateOrderPayment(id, paymentStatus) {
  try { await API.orders.updatePayment(id, paymentStatus); showToast(`Payment marked as ${paymentStatus}`); await loadOrders(); renderPOSHistory(document.getElementById('pos-inner')); }
  catch(e) { showToast('Error updating payment','error'); }
}

async function advanceKitchenOrder(id, current) {
  const next = {Pending:'Preparing',Preparing:'Ready'}[current];
  if (!next) return;
  try { await API.orders.updateStatus(id,next); showToast(`Order marked as ${next}`); await loadOrders(); renderKitchen(); }
  catch(e) {}
}

async function serveOrder(id) {
  try { await API.orders.updateStatus(id,'Served'); showToast('Order marked as Served'); await loadOrders(); renderBar(); }
  catch(e) {}
}

// ═══════════════════════════════════════════════════════════════
//  INVENTORY PAGE
// ═══════════════════════════════════════════════════════════════
async function renderInventory() {
  await API.products.list().then(r=>STATE.products=r.data||[]);
  if (STATE.inventoryTab==='logs') await API.products.allLogs().then(r=>STATE.inventoryLogs=r.data||[]);

  document.getElementById('content').innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:20px;flex-wrap:wrap;align-items:center">
      <button class="filter-tab${STATE.inventoryTab==='products'?' active':''}" onclick="setInvTab('products')">Products</button>
      <button class="filter-tab${STATE.inventoryTab==='logs'?' active':''}" onclick="setInvTab('logs')">Inventory Logs</button>
      <div style="margin-left:auto">
        <button class="btn btn-primary btn-sm" onclick="openAddProductModal()">+ Add Product</button>
      </div>
    </div>
    <div id="inv-inner"></div>`;
  renderInventoryInner();
}

function setInvTab(t) { STATE.inventoryTab=t; renderInventory(); }

function renderInventoryInner() {
  const el = document.getElementById('inv-inner');
  if (!el) return;
  if (STATE.inventoryTab==='products') renderInventoryProducts(el);
  else renderInventoryLogs(el);
}

function renderInventoryProducts(el) {
  const products = STATE.inventoryCategory==='All' ? STATE.products : STATE.products.filter(p=>p.category===STATE.inventoryCategory);
  el.innerHTML = `
    <div style="margin-bottom:14px;display:flex;gap:8px">
      ${['All','Food','Drink'].map(c=>`<button class="filter-tab${STATE.inventoryCategory===c?' active':''}" onclick="setInvCategory('${c}')">${c}</button>`).join('')}
    </div>
    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:2fr 1fr 1fr 1fr auto">
        <span>Product</span><span>Category</span><span>Price</span><span>Stock</span><span>Actions</span>
      </div>
      ${products.map(p=>`
        <div class="table-row" style="grid-template-columns:2fr 1fr 1fr 1fr auto">
          <span style="color:#e2e8f0;font-weight:500">${escHtml(p.name)}</span>
          ${badge(p.category)}
          <span style="color:#a78bfa;font-weight:600">${fmt(p.price)}</span>
          <span style="color:${p.stock<p.low_stock_threshold?'#fca5a5':p.stock<p.low_stock_threshold*2?'#fcd34d':'#86efac'};font-weight:600">
            ${p.stock}${p.stock<p.low_stock_threshold?` <span style="font-size:10px">⚠️</span>`:''}
          </span>
          <div style="display:flex;gap:6px">
            <button class="btn btn-success btn-sm" onclick="openStockModal('${p.id}','in')">+ In</button>
            <button class="btn btn-danger btn-sm" onclick="openStockModal('${p.id}','out')">− Out</button>
          </div>
        </div>`).join('')}
      ${products.length===0?'<div class="table-empty">No products found</div>':''}
    </div>`;
}

function renderInventoryLogs(el) {
  el.innerHTML = `
    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:2fr 1fr 1fr 1fr 2fr 2fr">
        <span>Product</span><span>Type</span><span>Qty</span><span>After</span><span>Reference</span><span>Date</span>
      </div>
      ${STATE.inventoryLogs.map(l=>`
        <div class="table-row" style="grid-template-columns:2fr 1fr 1fr 1fr 2fr 2fr">
          <span style="color:#e2e8f0">${escHtml(l.product_name||'')}</span>
          <span class="badge ${l.operation==='In'?'badge-active':'badge-cancelled'}">${l.operation}</span>
          <span style="color:#f1f5f9;font-weight:600">${l.quantity}</span>
          <span class="text-muted">${l.stock_after}</span>
          <span class="text-muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis">${escHtml(l.reference||'—')}</span>
          <span class="text-muted" style="font-size:11px">${new Date(l.created_at).toLocaleString('en-NG',{dateStyle:'short',timeStyle:'short'})}</span>
        </div>`).join('')}
      ${STATE.inventoryLogs.length===0?'<div class="table-empty">No inventory logs yet</div>':''}
    </div>`;
}

function setInvCategory(c) { STATE.inventoryCategory=c; renderInventoryInner(); }

function openStockModal(productId, type) {
  const p = STATE.products.find(p=>p.id===productId);
  if (!p) return;
  showModal(`
    <h2 class="modal-title">${type==='in'?'Stock In':'Stock Out'}</h2>
    <p class="modal-subtitle">${escHtml(p.name)} • Current stock: <strong style="color:#e2e8f0">${p.stock}</strong></p>
    <div class="form-group"><label class="label">Quantity *</label><input class="input" type="number" id="m-stock-qty" value="1" min="1"></div>
    <div class="form-group"><label class="label">Reference</label><input class="input" id="m-stock-ref" placeholder="PO number / Supplier"></div>
    <div class="form-group"><label class="label">Notes</label><input class="input" id="m-stock-notes" placeholder="Additional notes…"></div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn ${type==='in'?'btn-success':'btn-danger'}" id="save-stock-btn" onclick="saveStock('${productId}','${type}')">Confirm</button>
    </div>`, 480);
}

async function saveStock(productId, type) {
  const qty = parseInt(document.getElementById('m-stock-qty').value)||1;
  const ref = document.getElementById('m-stock-ref').value.trim();
  const notes = document.getElementById('m-stock-notes').value.trim();
  setLoading('save-stock-btn',true,'Confirm');
  try {
    if (type==='in') await API.products.stockIn(productId,{quantity:qty,reference:ref||undefined,notes:notes||undefined});
    else             await API.products.stockOut(productId,{quantity:qty,reference:ref||undefined,notes:notes||undefined});
    showToast(`Stock ${type==='in'?'added':'removed'} successfully`);
    closeModal();
    await renderInventory();
  } catch(e) {} finally { setLoading('save-stock-btn',false,'Confirm'); }
}

function openAddProductModal() {
  showModal(`
    <h2 class="modal-title">Add Product</h2>
    <div class="form-group"><label class="label">Product Name *</label><input class="input" id="m-prod-name" placeholder="e.g. Jollof Rice"></div>
    <div class="form-group"><label class="label">Category</label>
      <select class="input" id="m-prod-cat"><option>Food</option><option>Drink</option></select></div>
    <div class="form-row">
      <div class="form-group"><label class="label">Price (₦) *</label><input class="input" type="number" id="m-prod-price" placeholder="2500"></div>
      <div class="form-group"><label class="label">Initial Stock</label><input class="input" type="number" id="m-prod-stock" placeholder="50" value="0"></div>
    </div>
    <div class="form-group"><label class="label">Low Stock Threshold</label><input class="input" type="number" id="m-prod-threshold" value="10"></div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="save-prod-btn" onclick="saveProduct()">Add Product</button>
    </div>`);
}

async function saveProduct() {
  const name     = document.getElementById('m-prod-name').value.trim();
  const category = document.getElementById('m-prod-cat').value;
  const price    = parseFloat(document.getElementById('m-prod-price').value)||0;
  const stock    = parseInt(document.getElementById('m-prod-stock').value)||0;
  const threshold= parseInt(document.getElementById('m-prod-threshold').value)||10;
  if (!name||!price) { showToast('Name and price required','error'); return; }
  setLoading('save-prod-btn',true,'Add Product');
  try { await API.products.create({name,category,price,stock,low_stock_threshold:threshold}); showToast('Product added'); closeModal(); await renderInventory(); }
  catch(e) {} finally { setLoading('save-prod-btn',false,'Add Product'); }
}

// ═══════════════════════════════════════════════════════════════
//  REPORTS PAGE
// ═══════════════════════════════════════════════════════════════
async function renderReports() {
  const [sumRes, occRes, tpRes, revRes] = await Promise.allSettled([
    API.dashboard.summary(), API.dashboard.occupancy(), API.dashboard.topProducts(8), API.dashboard.revenue(STATE.reportDays)
  ]);
  if (sumRes.status==='fulfilled') STATE.dashboardSummary = sumRes.value.data;
  if (occRes.status==='fulfilled') STATE.occupancy = occRes.value.data;
  if (tpRes.status==='fulfilled')  STATE.topProducts = tpRes.value.data;
  if (revRes.status==='fulfilled') STATE.revenueData = revRes.value.data||{};

  const s = STATE.dashboardSummary||{};
  const roomRev = STATE.revenueData.room_revenue||[];
  const fbRev   = STATE.revenueData.fb_revenue||[];
  const totalRoom = roomRev.reduce((a,r)=>a+parseFloat(r.room_revenue||0),0);
  const totalFB   = fbRev.reduce((a,r)=>a+parseFloat(r.fb_revenue||0),0);
  const totalRev  = totalRoom+totalFB;

  const allDates = [...new Set([...roomRev.map(r=>r.date),...fbRev.map(r=>r.date)])].sort();
  const chartData = allDates.slice(-14).map(date=>({
    date, room:parseFloat(roomRev.find(r=>r.date===date)?.room_revenue||0),
    fb:parseFloat(fbRev.find(r=>r.date===date)?.fb_revenue||0)
  }));
  const maxVal = Math.max(...chartData.map(d=>d.room+d.fb),1);

  const occTotal = STATE.occupancy.reduce((a,r)=>a+parseInt(r.total),0);
  const occOcc   = STATE.occupancy.reduce((a,r)=>a+parseInt(r.occupied),0);
  const overallRate = occTotal>0?Math.round((occOcc/occTotal)*100):0;

  document.getElementById('content').innerHTML = `
    <div class="stat-grid" style="margin-bottom:20px">
      ${statCard('Total Revenue',fmt(totalRev),'#16a34a','💰',true)}
      ${statCard('Room Revenue',fmt(totalRoom),'#4f46e5','🏨',true)}
      ${statCard('F&B Revenue',fmt(totalFB),'#d97706','🍽️',true)}
      ${statCard('Occupancy Rate',overallRate+'%','#0891b2','📊')}
      ${statCard('Total Rooms',s.total_rooms||0,'#7c3aed','🏠')}
      ${statCard('Unpaid Bookings',s.unpaid_bookings||0,'#dc2626','⚠️')}
    </div>

    <!-- Revenue Chart -->
    <div class="card" style="margin-bottom:20px">
      <div class="flex justify-between items-center" style="margin-bottom:20px">
        <h3 style="color:#f1f5f9;font-size:15px;font-weight:600">Revenue Trend</h3>
        <div style="display:flex;gap:6px">
          ${[7,14,30].map(d=>`<button class="filter-tab${STATE.reportDays===d?' active':''}" style="font-size:11px;padding:4px 12px" onclick="setReportDays(${d})">${d}d</button>`).join('')}
        </div>
      </div>
      ${chartData.length===0?`<p class="text-muted" style="text-align:center;padding:40px 0;font-size:14px">No revenue data for this period</p>`:`
        <div class="bar-chart" id="revenue-chart">
          ${chartData.map(d=>{
            const fbH  = Math.round((d.fb  /maxVal)*150);
            const roomH= Math.round((d.room/maxVal)*150);
            return `<div class="bar-col" title="${d.date}&#10;Room: ${fmt(d.room)}&#10;F&B: ${fmt(d.fb)}">
              ${fbH>0?`<div class="bar-fb" style="height:${fbH}px;width:100%"></div>`:''}
              ${roomH>0?`<div class="bar-room" style="height:${roomH}px;width:100%;border-radius:${fbH>0?'0':'2px 2px 0 0'}"></div>`:''}
              <span class="bar-label">${d.date.slice(5)}</span>
            </div>`;}).join('')}
        </div>
        <div style="display:flex;gap:16px;justify-content:center;margin-top:8px">
          <span style="font-size:12px;color:#94a3b8;display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:linear-gradient(135deg,#4f46e5,#7c3aed);display:inline-block;border-radius:2px"></span>Room Revenue</span>
          <span style="font-size:12px;color:#94a3b8;display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:#d97706;display:inline-block;border-radius:2px"></span>F&B Revenue</span>
        </div>`}
    </div>

    <div class="two-col" style="margin-bottom:16px">
      <!-- Occupancy -->
      <div class="card">
        <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:16px">Occupancy by Room Type</h3>
        ${STATE.occupancy.map(row=>`
          <div style="margin-bottom:16px">
            <div class="flex justify-between" style="margin-bottom:5px">
              <span style="color:#e2e8f0;font-size:13px;font-weight:500">${escHtml(row.type)}</span>
              <span class="text-muted" style="font-size:12px">${row.occupied}/${row.total} rooms</span>
            </div>
            <div class="progress-track" style="height:8px">
              <div class="progress-fill" style="width:${row.occupancy_rate}%;background:${row.occupancy_rate>70?'#16a34a':row.occupancy_rate>30?'#d97706':'#4f46e5'}"></div>
            </div>
            <div style="display:flex;gap:10px;margin-top:5px;flex-wrap:wrap">
              ${[['Available','#16a34a',row.available],['Occupied','#4f46e5',row.occupied],['Cleaning','#d97706',row.cleaning],['Maintenance','#64748b',row.maintenance]].map(([l,c,v])=>`<span style="font-size:10px;color:#64748b"><span style="color:${c};font-weight:700">${v}</span> ${l}</span>`).join('')}
            </div>
          </div>`).join('')}
        ${STATE.occupancy.length===0?'<p class="text-muted" style="font-size:13px">No data</p>':''}
      </div>

      <!-- Top Products -->
      <div class="card">
        <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Top Selling Products</h3>
        ${STATE.topProducts.length===0?'<p class="text-muted" style="font-size:13px">No sales data yet</p>':''}
        ${STATE.topProducts.map((p,i)=>`
          <div class="flex items-center" style="gap:10px;padding:7px 0;border-bottom:1px solid #0f172a">
            <span style="font-size:12px;font-weight:700;color:#475569;min-width:18px">#${i+1}</span>
            <div style="flex:1;min-width:0">
              <div class="flex justify-between" style="margin-bottom:3px">
                <p style="color:#e2e8f0;font-size:12px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(p.name)}</p>
                <span class="text-muted" style="font-size:10px;flex-shrink:0;margin-left:4px">${p.total_sold} sold</span>
              </div>
              <div style="height:3px;background:#0f172a;border-radius:2px">
                <div style="width:${Math.min(100,(p.total_sold/(STATE.topProducts[0]?.total_sold||1))*100)}%;height:100%;background:${p.category==='Food'?'#d97706':'#4f46e5'};border-radius:2px"></div>
              </div>
            </div>
            <span style="color:#a78bfa;font-size:11px;font-weight:600;min-width:72px;text-align:right">${fmt(p.total_revenue)}</span>
          </div>`).join('')}
      </div>
    </div>

    <!-- Hotel Status Summary -->
    <div class="card">
      <h3 style="color:#f1f5f9;font-size:14px;font-weight:600;margin-bottom:14px">Current Hotel Status</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
        ${[
          ['Total Rooms',s.total_rooms||0,'#7c3aed'],['Available',s.available_rooms||0,'#16a34a'],
          ['Occupied',s.occupied_rooms||0,'#dc2626'],['Cleaning',s.cleaning_rooms||0,'#d97706'],
          ['Maintenance',s.maintenance_rooms||0,'#64748b'],['Unpaid Bookings',s.unpaid_bookings||0,'#dc2626'],
          ['Low Stock Items',s.low_stock_count||0,'#d97706'],
        ].map(([l,v,c])=>`
          <div class="flex justify-between items-center" style="padding:10px 14px;background:#0f172a;border-radius:8px">
            <span class="text-muted" style="font-size:12px">${l}</span>
            <span style="color:${v>0?c:'#475569'};font-size:18px;font-weight:700">${v}</span>
          </div>`).join('')}
      </div>
    </div>`;
}

function setReportDays(d) { STATE.reportDays=d; renderReports(); }

// ═══════════════════════════════════════════════════════════════
//  STAFF / USERS PAGE
// ═══════════════════════════════════════════════════════════════
async function renderUsers() {
  const res = await API.users.list();
  STATE.users = res.data||[];

  document.getElementById('content').innerHTML = `
    <div class="section-header">
      <span class="text-muted" style="font-size:12px">${STATE.users.length} staff members</span>
      <button class="btn btn-primary" onclick="openAddStaffModal()">+ Add Staff</button>
    </div>

    <!-- Role overview -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:20px">
      ${['SuperAdmin','Receptionist','Chef','Bartender','Housekeeping'].map(role=>{
        const count = STATE.users.filter(u=>u.role===role).length;
        const rc    = ROLE_COLORS[role];
        return `<div style="background:#1e293b;border:1px solid ${rc}33;border-radius:12px;padding:14px;text-align:center">
          <div style="font-size:22px;margin-bottom:4px">${ROLE_ICONS[role]}</div>
          <p style="font-size:11px;color:#64748b;margin-bottom:4px">${role}</p>
          <p style="font-size:20px;font-weight:700;color:${rc}">${count}</p>
        </div>`;}).join('')}
    </div>

    <div class="table-wrap">
      <div class="table-head" style="grid-template-columns:2fr 1fr 1fr 1fr 1fr auto">
        <span>Staff Member</span><span>Role</span><span>Phone</span><span>Status</span><span>Joined</span><span>Actions</span>
      </div>
      ${STATE.users.map(u=>{
        const rc = ROLE_COLORS[u.role]||'#4f46e5';
        return `<div class="table-row" style="grid-template-columns:2fr 1fr 1fr 1fr 1fr auto">
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:32px;height:32px;border-radius:50%;background:${rc}22;border:1px solid ${rc}44;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0">${ROLE_ICONS[u.role]}</div>
            <div>
              <p style="color:#e2e8f0;font-weight:500;font-size:13px">${escHtml(u.name)}</p>
              <p class="text-muted" style="font-size:11px">${escHtml(u.email)}</p>
            </div>
          </div>
          <span style="color:${rc};font-weight:600;font-size:12px">${u.role}</span>
          <span class="text-muted" style="font-size:12px">${escHtml(u.phone||'—')}</span>
          <span><span class="badge ${u.is_active?'badge-active':'badge-cancelled'}">${u.is_active?'Active':'Inactive'}</span></span>
          <span class="text-muted" style="font-size:11px">${new Date(u.created_at).toLocaleDateString('en-NG',{day:'numeric',month:'short',year:'numeric'})}</span>
          <div style="display:flex;gap:5px">
            <button class="btn btn-ghost btn-sm" onclick='openEditStaffModal(${JSON.stringify(u).replace(/'/g,"&#39;")})'>Edit</button>
            <button class="btn btn-ghost btn-sm" title="Change Password" onclick="openChangePwModal('${u.id}','${escHtml(u.name)}')">🔑</button>
            <button class="btn ${u.is_active?'btn-danger':'btn-success'} btn-sm" onclick="toggleUserActive('${u.id}',${u.is_active})">${u.is_active?'Disable':'Enable'}</button>
          </div>
        </div>`;}).join('')}
      ${STATE.users.length===0?'<div class="table-empty">No staff found</div>':''}
    </div>`;
}

function openAddStaffModal() {
  showModal(`
    <h2 class="modal-title">Add Staff Member</h2>
    <div class="form-group"><label class="label">Full Name *</label><input class="input" id="m-staff-name" placeholder="e.g. Amaka Nwosu"></div>
    <div class="form-group"><label class="label">Email Address *</label><input class="input" type="email" id="m-staff-email" placeholder="staff@grandpalace.ng"></div>
    <div class="form-row">
      <div class="form-group"><label class="label">Phone</label><input class="input" id="m-staff-phone" placeholder="08XXXXXXXXX"></div>
      <div class="form-group"><label class="label">Role *</label>
        <select class="input" id="m-staff-role">
          ${['SuperAdmin','Receptionist','Chef','Bartender','Housekeeping'].map(r=>`<option>${r}</option>`).join('')}
        </select></div>
    </div>
    <div class="form-group"><label class="label">Password * (min 6 chars)</label><input class="input" type="password" id="m-staff-pass" placeholder="Set initial password"></div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="save-staff-btn" onclick="saveStaff()">Add Staff</button>
    </div>`);
}

async function saveStaff() {
  const name     = document.getElementById('m-staff-name').value.trim();
  const email    = document.getElementById('m-staff-email').value.trim();
  const phone    = document.getElementById('m-staff-phone').value.trim();
  const role     = document.getElementById('m-staff-role').value;
  const password = document.getElementById('m-staff-pass').value;
  if (!name||!email||!password) { showToast('Name, email and password required','error'); return; }
  if (password.length<6) { showToast('Password must be at least 6 characters','error'); return; }
  setLoading('save-staff-btn',true,'Add Staff');
  try { await API.users.create({name,email,phone:phone||undefined,role,password}); showToast('Staff member added'); closeModal(); await renderUsers(); }
  catch(e) {} finally { setLoading('save-staff-btn',false,'Add Staff'); }
}

function openEditStaffModal(u) {
  showModal(`
    <h2 class="modal-title">Edit Staff Member</h2>
    <div class="form-group"><label class="label">Full Name *</label><input class="input" id="m-edit-name" value="${escHtml(u.name)}"></div>
    <div class="form-group"><label class="label">Email Address *</label><input class="input" type="email" id="m-edit-email" value="${escHtml(u.email)}"></div>
    <div class="form-row">
      <div class="form-group"><label class="label">Phone</label><input class="input" id="m-edit-phone" value="${escHtml(u.phone||'')}"></div>
      <div class="form-group"><label class="label">Role *</label>
        <select class="input" id="m-edit-role">
          ${['SuperAdmin','Receptionist','Chef','Bartender','Housekeeping'].map(r=>`<option${r===u.role?' selected':''}>${r}</option>`).join('')}
        </select></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="update-staff-btn" onclick="updateStaff('${u.id}')">Update</button>
    </div>`);
}

async function updateStaff(id) {
  const name  = document.getElementById('m-edit-name').value.trim();
  const email = document.getElementById('m-edit-email').value.trim();
  const phone = document.getElementById('m-edit-phone').value.trim();
  const role  = document.getElementById('m-edit-role').value;
  if (!name||!email) { showToast('Name and email required','error'); return; }
  setLoading('update-staff-btn',true,'Update');
  try { await API.users.update(id,{name,email,phone:phone||undefined,role}); showToast('Staff updated'); closeModal(); await renderUsers(); }
  catch(e) {} finally { setLoading('update-staff-btn',false,'Update'); }
}

async function toggleUserActive(id, isActive) {
  const u = STATE.users.find(u=>u.id===id);
  if (!u) return;
  try { await API.users.update(id,{name:u.name,email:u.email,role:u.role,is_active:!isActive}); showToast(`${u.name} ${isActive?'deactivated':'activated'}`); await renderUsers(); }
  catch(e) {}
}

function openChangePwModal(userId, userName) {
  showModal(`
    <h2 class="modal-title">Change Password</h2>
    <p class="modal-subtitle">${escHtml(userName)}</p>
    <div class="form-group"><label class="label">Current Password</label><input class="input" type="password" id="m-cur-pw"></div>
    <div class="form-group"><label class="label">New Password (min 6 chars)</label><input class="input" type="password" id="m-new-pw"></div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="save-pw-btn" onclick="savePassword('${userId}')">Update Password</button>
    </div>`, 460);
}

async function savePassword(userId) {
  const cur = document.getElementById('m-cur-pw').value;
  const nw  = document.getElementById('m-new-pw').value;
  if (!cur||!nw) { showToast('Both fields required','error'); return; }
  if (nw.length<6) { showToast('Min 6 characters','error'); return; }
  setLoading('save-pw-btn',true,'Update Password');
  try { await API.users.changePassword(userId,{currentPassword:cur,newPassword:nw}); showToast('Password updated'); closeModal(); }
  catch(e) {} finally { setLoading('save-pw-btn',false,'Update Password'); }
}

// ═══════════════════════════════════════════════════════════════
//  KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════════════════
document.addEventListener('keydown', e => {
  if (e.key==='Escape') closeModal();
  if (e.key==='Enter' && document.getElementById('login-screen').style.display!=='none') doLogin();
});

// ═══════════════════════════════════════════════════════════════
//  BOOT — Restore session from localStorage
// ═══════════════════════════════════════════════════════════════
(function boot() {
  const token = localStorage.getItem('gp_token');
  const user  = (() => { try { return JSON.parse(localStorage.getItem('gp_user')||'null'); } catch { return null; } })();
  if (token && user) {
    STATE.token = token;
    STATE.user  = user;
    initApp();
  }
})();
