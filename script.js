/* ==========================================================================
   Hydro-Alert 2.0 - script.js
   One file, organized in clearly labeled sections (search for the banner titles):
     1  config.js ....... settings and constants          8  login and sign-up screens
     2  store ........... helpers, saved data, CRUD        9  Home page and announcements feed
     3  alerts .......... siren, toasts, rain level       10  Weather page (live weather)
     4  auth ............ log in / out, who is online      11  Flood Monitor page
     5  weather ......... live weather APIs               12  Alert Center, Notifications, History, Profile
     6  flood ........... flood risk engine               13  Admin pages (Announcements, Reports, Users)
     7  screen layout ... router, menu, forms, pop-ups    14  startup
   ========================================================================== */

/* ==========================================================================
   config.js - settings and constants for Hydro-Alert 2.0
   Everything that is a fixed setting (roles, barangays, thresholds, pages)
   lives here, so it is easy to change in one place.
   ========================================================================== */

const APP = { name: 'Hydro-Alert', version: '2.0' };

// ---- Roles and school levels ----
const ADMIN = 'School Administrator';
const SELF_ROLES = ['Student', 'Parent/Guardian', 'Teacher'];   // roles people can pick when they sign up
const ALL_ROLES = [ADMIN, ...SELF_ROLES];                        // roles the administrator can assign
const LEVELS = ['Elementary', 'Junior High', 'Senior High', 'College'];
const SEXES = ['Male', 'Female', 'Prefer not to say'];

// ---- Default location and barangays ----
const DEFAULT_BARANGAYS = [
  'Poblacion 1', 'Poblacion 2', 'Poblacion 3', 'Poblacion 4',
  'Poblacion 5', 'Poblacion 6', 'Poblacion 7', 'Poblacion 8',
  'Balansay', 'Fatima', 'Payompon', 'San Luis (Ligang)',
  'Talabaan', 'Tangkalan', 'Tayamaan'
];
const OUTSIDE = 'Outside this municipality';

// ---- Rainfall alert levels (mm per hour) ----
const RAIN_ORANGE = 15;
const RAIN_RED = 30;
const LBL = { green: 'Normal', orange: 'Orange - Warning', red: 'Red - Critical Warning' };
const COL = { green: 'var(--g)', orange: 'var(--o)', red: 'var(--r)' };

// ---- Flood (baha) settings ----
const SUSC = { Low: 0.8, Moderate: 1, High: 1.25 };   // flood susceptibility multiplier
// Starting values from public reports: Balansay and Tayamaan sit at the Mamburao River mouth,
// Talabaan is in the Pagbahan River floodplain. Replace with the official MDRRMO hazard-map ratings.
const SUSC_DEFAULT = { Balansay: 'High', Tayamaan: 'High', Talabaan: 'High' };
const DEFAULT_LOCATION = {
  id: 'mamburao', name: 'Mamburao', province: 'Occidental Mindoro', lat: 13.2233, lon: 120.596,
  barangays: DEFAULT_BARANGAYS.map(name => ({ name, susceptibility: SUSC_DEFAULT[name] || 'Moderate' }))
};
const DEPTHS = [
  ['No flood', 0], ['Ankle-deep (~10 cm)', 10], ['Gutter-deep (~20 cm)', 20],
  ['Knee-deep (~50 cm)', 50], ['Waist-deep (~100 cm)', 100], ['Chest-deep (~130 cm)', 130]
];
const FLBL = { green: 'Low', orange: 'Warning', red: 'Danger' };

// ---- Reactions on announcements ----
const REACTS = [['like', '👍', 'Like'], ['love', '❤️', 'Love'], ['wow', '😮', 'Wow'], ['thanks', '🙏', 'Thanks']];

// ---- Thermistor defaults: 10k NTC, 10k series resistor, 10-bit ADC (Arduino) ----

// ---- Menu pages (admin: true = only the School Administrator can open it) ----
const PAGES = {
  home:          { icon: 'home', label: 'Home' },
  weather:       { icon: 'weather', label: 'Weather' },
  flood:         { icon: 'flood', label: 'Flood Monitor' },
  alerts:        { icon: 'alert', label: 'Alert Center' },
  notifications: { icon: 'bell', label: 'Notifications' },
  history:       { icon: 'history', label: 'History' },
  profile:       { icon: 'user', label: 'My Profile' },
  announcements: { icon: 'announcement', label: 'Announcements', admin: true },
  reports:       { icon: 'report', label: 'Flood Reports', admin: true },
  locations:     { icon: 'location', label: 'Locations', admin: true },
  users:         { icon: 'users', label: 'Users', admin: true }
};

// ---- Demo accounts (sample information only) ----
const DEMO_USERS = [
  { key: 'admin', email: 'admin@hydroalert.ph', pw: 'admin123', name: 'Maria Santos', role: ADMIN, level: 'All', section: '', org: 'Central College', age: 42, sex: 'Female', contact: '09170000001', barangay: 'Poblacion 1', street: '', idno: 'ADM-0001', emName: 'Jose Santos', emContact: '09170000011', status: 'verified' },
  { key: 'teacher', email: 'teacher@hydroalert.ph', pw: 'teacher123', name: 'Ana Lopez', role: 'Teacher', level: 'College', section: 'BSIT 1-E', org: 'Central College', age: 35, sex: 'Female', contact: '09170000002', barangay: 'Poblacion 3', street: '', idno: 'EMP-0123', emName: 'Ben Lopez', emContact: '09170000012', status: 'verified' },
  { key: 'student', email: 'student@hydroalert.ph', pw: 'student123', name: 'Pedro Reyes', role: 'Student', level: 'College', section: 'BSIT 1-E', org: 'Central College', age: 18, sex: 'Male', contact: '09170000003', barangay: 'Talabaan', street: '', idno: '2026-0001', emName: 'Rosa Reyes', emContact: '09170000004', status: 'verified' },
  { key: 'parent', email: 'parent@hydroalert.ph', pw: 'parent123', name: 'Rosa Reyes', role: 'Parent/Guardian', level: 'College', section: 'BSIT 1-E', org: 'Parent of Pedro Reyes', age: 45, sex: 'Female', contact: '09170000004', barangay: 'Talabaan', street: '', idno: '2026-0001', emName: 'Pedro Reyes', emContact: '09170000003', status: 'verified' }
];


/* ==========================================================================
   store.js - helpers, saved data and the CRUD layer
   All data is saved in the browser (localStorage). Every list below has the
   four CRUD operations:  create / read (all, get) / update / remove.
   Each operation returns { ok: true, ... } or { ok: false, error: '...' }.
   ========================================================================== */

// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const str = v => String(v ?? '').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = ts => ts ? new Date(ts).toLocaleString() : '';
const val = id => { const el = $(id); return el ? String(el.value ?? '') : ''; };

function ld(key, fallback) {
  try { const v = localStorage.getItem('ha_' + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function sv(key, value) {
  try { localStorage.setItem('ha_' + key, JSON.stringify(value)); } catch (e) {}
}

// ---------- text matching and validation ----------
const normName = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
const validPhone = s => /^\+?\d{10,13}$/.test(String(s ?? '').replace(/[\s-]/g, ''));
const validEmail = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(s));
function normEmail(e) {   // Gmail ignores dots and +tags, so treat them as the same address
  const v = str(e).toLowerCase(), [local, domain] = v.split('@');
  if (!domain) return v;
  return (domain === 'gmail.com' || domain === 'googlemail.com') ? local.split('+')[0].replace(/\./g, '') + '@gmail.com' : v;
}
const cloneDefaultLocation = () => JSON.parse(JSON.stringify(DEFAULT_LOCATION));
const allLocations = () => {
  const saved = ld('locations', null);
  return Array.isArray(saved) && saved.length ? saved : [cloneDefaultLocation()];
};
const locationById = id => allLocations().find(location => location.id === id) || null;
const activeLocation = () => locationById(ld('activeLocationId', DEFAULT_LOCATION.id)) || allLocations()[0] || cloneDefaultLocation();
const barangayNames = (location = activeLocation()) => (location.barangays || []).map(barangay => barangay.name);
const floodKey = (locationId, barangay) => `${locationId}::${barangay}`;
const fullAddr = (street, barangay, locationId) => {
  const location = locationById(locationId) || activeLocation();
  return [str(street), barangay === OUTSIDE ? '' : barangay, barangay === OUTSIDE ? '' : location.name, barangay === OUTSIDE ? '' : location.province].filter(Boolean).join(', ');
};
const depthLabel = cm => (DEPTHS.find(d => d[1] === +cm) || DEPTHS[0])[0];

function ensureLocationData() {
  let locations = ld('locations', null);
  if (!Array.isArray(locations) || !locations.length) locations = [cloneDefaultLocation()];
  locations = locations.map((location, index) => {
    if (!location || typeof location !== 'object') return null;
    const barangays = Array.isArray(location.barangays) ? location.barangays : [];
    return {
      ...location,
      id: str(location.id) || `location-${index + 1}`,
      name: str(location.name),
      province: str(location.province),
      lat: Number(location.lat),
      lon: Number(location.lon),
      barangays: barangays.map(item => {
        const name = str(typeof item === 'string' ? item : item && item.name);
        const susceptibility = typeof item === 'string' ? (SUSC_DEFAULT[name] || 'Moderate') : item && item.susceptibility;
        return name ? { name, susceptibility: SUSC[susceptibility] ? susceptibility : 'Moderate' } : null;
      }).filter(Boolean)
    };
  }).filter(location => location && location.name && location.province
    && Number.isFinite(location.lat) && location.lat >= -90 && location.lat <= 90
    && Number.isFinite(location.lon) && location.lon >= -180 && location.lon <= 180);
  if (!locations.length) locations = [cloneDefaultLocation()];

  const ids = new Set();
  locations.forEach(location => {
    if (ids.has(location.id)) location.id = uid('loc');
    ids.add(location.id);
  });

  if (!ld('locationMigrationV1', false)) {
    const legacy = ld('brgy', {}), defaultLocation = locations.find(location => location.id === DEFAULT_LOCATION.id);
    if (defaultLocation) {
      defaultLocation.barangays.forEach(barangay => {
        const old = legacy[barangay.name];
        if (old && SUSC[old.susc]) barangay.susceptibility = old.susc;
      });
    }
    sv('locationMigrationV1', true);
  }
  sv('locations', locations);
  const activeId = ld('activeLocationId', DEFAULT_LOCATION.id);
  if (!locations.some(location => location.id === activeId)) sv('activeLocationId', locations[0].id);

  const accounts = ld('accounts', {}); let accountsChanged = false;
  Object.keys(accounts).forEach(email => {
    const user = accounts[email];
    let location = locationById(user.locationId) || locationById(DEFAULT_LOCATION.id) || locations[0];
    if (user.locationId !== location.id) { user.locationId = location.id; accountsChanged = true; }
    if (!user.barangay) { user.barangay = OUTSIDE; accountsChanged = true; }
    if (user.barangay !== OUTSIDE && !barangayNames(location).includes(user.barangay)) {
      const defaultLocation = locationById(DEFAULT_LOCATION.id);
      if (defaultLocation && barangayNames(defaultLocation).includes(user.barangay)) {
        location = defaultLocation; user.locationId = location.id;
      } else user.barangay = OUTSIDE;
      accountsChanged = true;
    }
    const address = fullAddr(user.street, user.barangay, user.locationId);
    if (user.address !== address) { user.address = address; accountsChanged = true; }
  });
  if (accountsChanged) sv('accounts', accounts);

  const reports = ld('reports', []); let reportsChanged = false;
  reports.forEach(report => {
    if (!locationById(report.locationId)) {
      report.locationId = locationById(DEFAULT_LOCATION.id) ? DEFAULT_LOCATION.id : locations[0].id;
      reportsChanged = true;
    }
  });
  if (reportsChanged) sv('reports', reports);

  const levels = ld('flvl', {}), defaultLocation = locationById(DEFAULT_LOCATION.id); let levelsChanged = false;
  if (defaultLocation) defaultLocation.barangays.forEach(barangay => {
    const key = floodKey(defaultLocation.id, barangay.name);
    if (levels[barangay.name] && !levels[key]) { levels[key] = levels[barangay.name]; levelsChanged = true; }
  });
  if (levelsChanged) sv('flvl', levels);
}

const LocationStore = {
  all: allLocations,
  get: locationById,
  active: activeLocation,
  validate(d, id) {
    const name = str(d.name), province = str(d.province), lat = Number(d.lat), lon = Number(d.lon);
    if (!name) return 'Enter a municipality or city name.';
    if (!province) return 'Enter the province or region.';
    if (!str(d.lat) || !Number.isFinite(lat) || lat < -90 || lat > 90) return 'Enter a valid latitude (-90 to 90).';
    if (!str(d.lon) || !Number.isFinite(lon) || lon < -180 || lon > 180) return 'Enter a valid longitude (-180 to 180).';
    if (allLocations().some(location => location.id !== id && normName(location.name) === normName(name) && normName(location.province) === normName(province))) {
      return 'That municipality or city already exists.';
    }
    return '';
  },
  create(d) {
    const error = LocationStore.validate(d);
    if (error) return { ok: false, error };
    const item = { id: uid('loc'), name: str(d.name), province: str(d.province), lat: Number(d.lat), lon: Number(d.lon), barangays: [] };
    sv('locations', [...allLocations(), item]);
    return { ok: true, item };
  },
  update(id, d) {
    const error = LocationStore.validate(d, id);
    if (error) return { ok: false, error };
    const locations = allLocations(), item = locations.find(location => location.id === id);
    if (!item) return { ok: false, error: 'That location no longer exists.' };
    Object.assign(item, { name: str(d.name), province: str(d.province), lat: Number(d.lat), lon: Number(d.lon) });
    sv('locations', locations);
    const accounts = ld('accounts', {});
    Object.keys(accounts).forEach(email => {
      if (accounts[email].locationId === id) accounts[email].address = fullAddr(accounts[email].street, accounts[email].barangay, id);
    });
    sv('accounts', accounts);
    return { ok: true, item };
  },
  setActive(id) {
    if (!locationById(id)) return { ok: false, error: 'That location no longer exists.' };
    sv('activeLocationId', id);
    return { ok: true };
  },
  remove(id) {
    const locations = allLocations();
    if (!locations.some(location => location.id === id)) return { ok: false, error: 'That location no longer exists.' };
    if (locations.length <= 1) return { ok: false, error: 'Keep at least one location.' };
    if (activeLocation().id === id) return { ok: false, error: 'Choose a different active location before deleting this one.' };
    if (Object.values(ld('accounts', {})).some(user => user.locationId === id)
        || ld('reports', []).some(report => report.locationId === id)) {
      return { ok: false, error: 'Move its users and delete its flood reports before removing this location.' };
    }
    sv('locations', locations.filter(location => location.id !== id));
    return { ok: true };
  },
  createBarangay(locationId, name, susceptibility) {
    const location = locationById(locationId), cleanName = str(name);
    if (!location) return { ok: false, error: 'That location no longer exists.' };
    if (!cleanName) return { ok: false, error: 'Enter a barangay name.' };
    if (!SUSC[susceptibility]) return { ok: false, error: 'Choose a flood susceptibility.' };
    if (location.barangays.some(item => normName(item.name) === normName(cleanName))) return { ok: false, error: 'That barangay already exists in this location.' };
    const locations = allLocations(), item = { name: cleanName, susceptibility };
    locations.find(entry => entry.id === locationId).barangays.push(item);
    sv('locations', locations);
    return { ok: true, item };
  },
  updateBarangay(locationId, oldName, name, susceptibility) {
    const location = locationById(locationId), cleanName = str(name);
    if (!location) return { ok: false, error: 'That location no longer exists.' };
    if (!cleanName) return { ok: false, error: 'Enter a barangay name.' };
    if (!SUSC[susceptibility]) return { ok: false, error: 'Choose a flood susceptibility.' };
    if (location.barangays.some(item => item.name !== oldName && normName(item.name) === normName(cleanName))) return { ok: false, error: 'That barangay already exists in this location.' };
    const locations = allLocations(), item = locations.find(entry => entry.id === locationId).barangays.find(entry => entry.name === oldName);
    if (!item) return { ok: false, error: 'That barangay no longer exists.' };
    Object.assign(item, { name: cleanName, susceptibility });
    sv('locations', locations);
    const accounts = ld('accounts', {});
    Object.keys(accounts).forEach(email => {
      const user = accounts[email];
      if (user.locationId === locationId && user.barangay === oldName) {
        user.barangay = cleanName; user.address = fullAddr(user.street, cleanName, locationId);
      }
    });
    sv('accounts', accounts);
    const reports = ld('reports', []);
    reports.forEach(report => { if (report.locationId === locationId && report.barangay === oldName) report.barangay = cleanName; });
    sv('reports', reports);
    const levels = ld('flvl', {}), oldKey = floodKey(locationId, oldName), newKey = floodKey(locationId, cleanName);
    if (levels[oldKey] && !levels[newKey]) levels[newKey] = levels[oldKey];
    delete levels[oldKey]; sv('flvl', levels);
    return { ok: true, item };
  },
  removeBarangay(locationId, name) {
    const location = locationById(locationId);
    if (!location || !location.barangays.some(item => item.name === name)) return { ok: false, error: 'That barangay no longer exists.' };
    if (Object.values(ld('accounts', {})).some(user => user.locationId === locationId && user.barangay === name)
        || ld('reports', []).some(report => report.locationId === locationId && report.barangay === name)) {
      return { ok: false, error: 'Move its users and delete its flood reports before removing this barangay.' };
    }
    const locations = allLocations();
    const item = locations.find(entry => entry.id === locationId);
    item.barangays = item.barangays.filter(barangay => barangay.name !== name);
    sv('locations', locations);
    const levels = ld('flvl', {}); delete levels[floodKey(locationId, name)]; sv('flvl', levels);
    return { ok: true };
  }
};

function validateUser(r, opts = {}) {   // returns an error message, or '' when everything is fine
  if (!str(r.name)) return 'Please enter the full name.';
  if (!(+r.age >= 5 && +r.age <= 99)) return 'Please enter a valid age (5 to 99).';
  if (!SEXES.includes(r.sex)) return 'Please choose the sex.';
  if (!validPhone(r.contact)) return 'Please enter a valid contact number (10 to 13 digits).';
  if (opts.creating && !validEmail(r.email)) return 'Please enter a valid email or Gmail address.';
  const location = LocationStore.get(r.locationId || activeLocation().id);
  if (!location) return 'Please choose a municipality or city.';
  if (![...barangayNames(location), OUTSIDE].includes(r.barangay)) return 'Please choose a barangay.';
  if (!ALL_ROLES.includes(r.role)) return 'Please choose a role.';
  if (r.role !== ADMIN && !LEVELS.includes(r.level)) return 'Please choose an education level.';
  if (!str(r.org)) return 'Please enter the school or organization.';
  if (!str(r.idno)) return 'Please enter the ID number.';
  if (!str(r.emName) || !validPhone(r.emContact)) return 'Please enter an emergency contact name and a valid number.';
  if ((opts.creating || r.pw) && String(r.pw || '').length < 6) return 'Password must be at least 6 characters.';
  return '';
}

// ---------- first run and upgrade from version 1 ----------
function bootstrapData() {
  ensureLocationData();
  if (!ld('v2', false)) {
    const accounts = ld('accounts', {}), profiles = ld('profiles', {});          // data saved by version 1
    DEMO_USERS.forEach(u => {
      const { key, email, ...rec } = u;
      if (!accounts[email]) accounts[email] = { ...rec, locationId: DEFAULT_LOCATION.id, address: fullAddr(rec.street, rec.barangay, DEFAULT_LOCATION.id), registeredAt: Date.now() };
    });
    Object.keys(profiles).forEach(e => { if (accounts[e]) Object.assign(accounts[e], profiles[e]); });
    sv('accounts', accounts); sv('v2', true);
  }
  const accounts = ld('accounts', {}); let accountsChanged = false;
  Object.keys(accounts).forEach(email => {
    const user = accounts[email];
    let location = locationById(user.locationId) || locationById(DEFAULT_LOCATION.id) || activeLocation();
    if (user.locationId !== location.id) { user.locationId = location.id; accountsChanged = true; }
    if (!user.barangay) { user.barangay = OUTSIDE; accountsChanged = true; }
    if (user.barangay !== OUTSIDE && !barangayNames(location).includes(user.barangay)) {
      const defaultLocation = locationById(DEFAULT_LOCATION.id);
      if (defaultLocation && barangayNames(defaultLocation).includes(user.barangay)) {
        location = defaultLocation; user.locationId = location.id;
      } else user.barangay = OUTSIDE;
      accountsChanged = true;
    }
    const address = fullAddr(user.street, user.barangay, user.locationId);
    if (user.address !== address) { user.address = address; accountsChanged = true; }
  });
  if (accountsChanged) sv('accounts', accounts);
  const reports = ld('reports', []); let reportsChanged = false;
  reports.forEach(report => {
    if (!locationById(report.locationId)) {
      report.locationId = locationById(DEFAULT_LOCATION.id) ? DEFAULT_LOCATION.id : activeLocation().id;
      reportsChanged = true;
    }
  });
  if (reportsChanged) sv('reports', reports);
  ['anns', 'notifs', 'hist'].forEach(k => {   // older records had no id
    const list = ld(k, []); let changed = false;
    list.forEach(x => { if (!x.id) { x.id = uid(k[0]); changed = true; } });
    if (changed) sv(k, list);
  });
}
bootstrapData();

// ---------- app state ----------
const S = {
  user: ld('user', null),
  sound: ld('sound', true),
  sim: ld('sim', null),          // administrator's test rainfall (null = use live weather)
  manual: ld('manual', null),    // administrator's manual weather (null = automatic)
  stationApi: { status: 'idle', stations: [], rainfall: {}, authenticated: false, csrf: '', username: '', error: '' },
  w: { rain: 0, temp: 0, feels: 0, hum: 0, wind: 0, cloud: 0, level: 'green', cond: '', icon: '🌡️', place: '', liveRain: 0, hourly: [], src: 'none', updated: 0, ...ld('w', {}) },
  fx: ld('fx', { src: 'none', rain: { now: 0, past24: 0, next24: 0, max6: 0 }, river: null, updated: 0 }),
  fl: {}, hz: {}                 // flood result per barangay + hazard parts
};
if (S.w.src === 'live') S.w.src = 'cached';   // saved data from the last visit until fresh data arrives
if (!Array.isArray(S.w.hourly)) S.w.hourly = [];
if (S.w.locationId !== activeLocation().id) {
  S.w.src = 'none';
  S.w.place = activeLocation().name;
  S.w.tempError = '';
}
if (S.fx.locationId !== activeLocation().id) {
  S.fx = { src: 'none', rain: { now: 0, past24: 0, next24: 0, max6: 0 }, river: null, updated: 0 };
}

// ---------- CRUD: users ----------
const Users = {
  all: () => ld('accounts', {}),
  get: email => Users.all()[email] || null,
  list: () => Object.entries(Users.all()).map(([email, u]) => ({ email, ...u })),
  find: typed => { const n = normEmail(typed); return Object.keys(Users.all()).find(k => normEmail(k) === n) || null; },
  admins: () => Users.list().filter(u => u.role === ADMIN),

  create(rec) {
    const email = str(rec.email).toLowerCase();
    const err = validateUser({ ...rec, email }, { creating: true });
    if (err) return { ok: false, error: err };
    if (Users.find(email)) return { ok: false, error: 'That email is already registered.' };
    const all = Users.all();
    const { email: _skip, pw2, ...data } = rec;
    const locationId = rec.locationId || activeLocation().id;
    all[email] = { ...data, locationId, level: rec.role === ADMIN ? 'All' : rec.level, address: fullAddr(rec.street, rec.barangay, locationId), status: rec.status || 'pending', registeredAt: Date.now() };
    sv('accounts', all);
    return { ok: true, email };
  },
  update(email, patch, actor) {
    const all = Users.all(), old = all[email];
    if (!old) return { ok: false, error: 'That account no longer exists.' };
    const next = { ...old, ...patch };
    if (patch.role === ADMIN) next.level = 'All';
    if (!patch.pw) next.pw = old.pw;                                   // empty password box = keep the old password
    const err = validateUser({ ...next, email }, {});
    if (err) return { ok: false, error: err };
    if (old.role === ADMIN && next.role !== ADMIN && Users.admins().length <= 1) return { ok: false, error: 'There must always be at least one School Administrator.' };
    if (patch.status && patch.status !== old.status) { next.verifiedAt = Date.now(); next.verifiedBy = actor || ''; }
    next.address = fullAddr(next.street, next.barangay, next.locationId);
    all[email] = next; sv('accounts', all);
    return { ok: true };
  },
  updateAvatar(email, avatar) {
    if (email !== S.user) return { ok: false, error: 'You can only change your own profile picture.' };
    const all = Users.all(), user = all[email];
    if (!user) return { ok: false, error: 'That account no longer exists.' };
    if (typeof avatar !== 'string' || avatar.length > 1000000
        || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(avatar)) {
      return { ok: false, error: 'Choose a valid image that can be saved as a profile picture.' };
    }
    user.avatar = avatar;
    try { localStorage.setItem('ha_accounts', JSON.stringify(all)); }
    catch (e) { return { ok: false, error: 'The photo could not be saved. Try a smaller image.' }; }
    return { ok: true };
  },
  remove(email) {
    const all = Users.all(), old = all[email];
    if (!old) return { ok: false, error: 'That account no longer exists.' };
    if (old.role === ADMIN && Users.admins().length <= 1) return { ok: false, error: 'You cannot delete the only School Administrator.' };
    delete all[email]; sv('accounts', all);
    // remove their reactions and comments, and their login records
    const anns = Anns.all();
    anns.forEach(a => { delete (a.reacts || {})[email]; a.comments = (a.comments || []).filter(c => c.email !== email); });
    sv('anns', anns);
    ['act', 'stats'].forEach(k => { const o = ld(k, {}); delete o[email]; sv(k, o); });
    return { ok: true };
  }
};
const me = () => S.user ? (Users.get(S.user) ? { email: S.user, ...Users.get(S.user) } : null) : null;
const isAdmin = () => !!me() && me().role === ADMIN;
const isVerified = () => !!me() && me().status === 'verified';
const canPostAnnouncements = () => isAdmin() || (!!me() && me().role === 'Teacher' && isVerified());
const canManageAnnouncement = a => {
  const u = me();
  return isAdmin() || (!!a && a.type === 'notice' && !!u && u.role === 'Teacher' && u.status === 'verified'
    && (a.authorEmail === S.user || (!a.authorEmail && a.by === `${u.name}, ${u.role}`)));
};
if (S.user && (!Users.get(S.user) || Users.get(S.user).status === 'rejected')) { S.user = null; sv('user', null); }

// ---------- CRUD: announcements, reactions and comments ----------
const Anns = {
  all: () => ld('anns', []),
  get: id => Anns.all().find(a => a.id === id) || null,
  scopeText: (levels, details) => (levels.includes('All') ? 'All levels' : levels.join(', ')) + (str(details) ? ' - ' + str(details) : ''),
  validate(d) {
    if (!str(d.title)) return 'Please enter a title.';
    if (!str(d.reason)) return 'Please enter the announcement message or suspension reason.';
    if (!d.levels || !d.levels.length) return 'Choose at least one affected level.';
    return '';
  },
  create(d, by, type = 'suspension', authorEmail = '') {
    if (!isAdmin() && !(type === 'notice' && canPostAnnouncements())) return { ok: false, error: 'You are not allowed to post this announcement.' };
    const err = Anns.validate(d); if (err) return { ok: false, error: err };
    if (!['suspension', 'notice'].includes(type)) return { ok: false, error: 'Choose a valid announcement type.' };
    const list = Anns.all();
    if (type === 'suspension') list.forEach(a => { if (a.type !== 'notice') a.active = false; }); // only one suspension is active at a time
    const item = { id: uid('a'), type, title: str(d.title), reason: str(d.reason), levels: d.levels, details: str(d.details), scope: Anns.scopeText(d.levels, d.details), by, authorEmail, at: Date.now(), active: type === 'suspension', reacts: {}, comments: [] };
    list.unshift(item); sv('anns', list);
    return { ok: true, item };
  },
  update(id, d) {
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    if (!canManageAnnouncement(a)) return { ok: false, error: 'You can only manage your own general announcements.' };
    const err = Anns.validate(d); if (err) return { ok: false, error: err };
    Object.assign(a, { title: str(d.title), reason: str(d.reason), levels: d.levels, details: str(d.details), scope: Anns.scopeText(d.levels, d.details), editedAt: Date.now() });
    sv('anns', list); return { ok: true, item: a };
  },
  setActive(id, on) {
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    if (a.type === 'notice') return { ok: false, error: 'General teacher announcements cannot be activated as suspensions.' };
    if (on) list.forEach(x => { x.active = false; });
    a.active = !!on; sv('anns', list); return { ok: true, item: a };
  },
  remove(id) {
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    if (!canManageAnnouncement(a)) return { ok: false, error: 'You can only manage your own general announcements.' };
    sv('anns', list.filter(a => a.id !== id)); return { ok: true };
  },
  react(id, email, kind) {   // same reaction again = remove it
    if (!REACTS.some(r => r[0] === kind)) return { ok: false, error: 'Unknown reaction.' };
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    a.reacts = a.reacts || {};
    if (a.reacts[email] === kind) delete a.reacts[email]; else a.reacts[email] = kind;
    sv('anns', list); return { ok: true, item: a };
  },
  addComment(id, user, text, parentId = null) {
    const t = str(text).slice(0, 300); if (!t) return { ok: false, error: 'Please write a comment first.' };
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    const comments = a.comments = a.comments || [];
    if (parentId && !comments.some(comment => comment.id === parentId)) return { ok: false, error: 'That comment no longer exists.' };
    const c = { id: uid('c'), email: user.email, name: user.name, role: user.role, text: t, at: Date.now(), parentId };
    comments.push(c); sv('anns', list); return { ok: true, item: a, comment: c };
  },
  editComment(id, cid, email, text) {   // only the author can edit
    const t = str(text).slice(0, 300); if (!t) return { ok: false, error: 'A comment cannot be empty.' };
    const list = Anns.all(), a = list.find(x => x.id === id), c = a && (a.comments || []).find(x => x.id === cid);
    if (!c) return { ok: false, error: 'That comment no longer exists.' };
    if (c.email !== email) return { ok: false, error: 'You can only edit your own comments.' };
    c.text = t; c.editedAt = Date.now(); sv('anns', list); return { ok: true, item: a };
  },
  removeComment(id, cid, email, adminUser) {   // the author or the administrator can delete
    const list = Anns.all(), a = list.find(x => x.id === id), c = a && (a.comments || []).find(x => x.id === cid);
    if (!c) return { ok: false, error: 'That comment no longer exists.' };
    if (c.email !== email && !adminUser) return { ok: false, error: 'You can only delete your own comments.' };
    (a.comments || []).forEach(reply => {
      if (reply.parentId === cid) {
        if (c.parentId) reply.parentId = c.parentId;
        else delete reply.parentId;
      }
    });
    a.comments = a.comments.filter(x => x.id !== cid); sv('anns', list); return { ok: true, item: a };
  }
};

// ---------- CRUD: flood reports (what barangay officials actually see) ----------
const Reports = {
  all: () => ld('reports', []),
  get: id => Reports.all().find(r => r.id === id) || null,
  validate(d) {
    const location = LocationStore.get(d.locationId || activeLocation().id);
    if (!location) return 'Please choose a municipality or city.';
    if (!barangayNames(location).includes(d.barangay)) return 'Please choose a barangay.';
    if (!DEPTHS.some(x => x[1] === +d.depth)) return 'Please choose the flood depth.';
    return '';
  },
  create(d, by) {
    const err = Reports.validate(d); if (err) return { ok: false, error: err };
    const list = Reports.all(), locationId = d.locationId || activeLocation().id;
    const item = { id: uid('r'), locationId, barangay: d.barangay, depth: +d.depth, note: str(d.note).slice(0, 200), status: 'active', by, at: Date.now() };
    list.unshift(item); sv('reports', list); return { ok: true, item };
  },
  update(id, d) {
    const err = Reports.validate(d); if (err) return { ok: false, error: err };
    const list = Reports.all(), r = list.find(x => x.id === id); if (!r) return { ok: false, error: 'That report no longer exists.' };
    Object.assign(r, { locationId: d.locationId || activeLocation().id, barangay: d.barangay, depth: +d.depth, note: str(d.note).slice(0, 200), updatedAt: Date.now() });
    sv('reports', list); return { ok: true, item: r };
  },
  setStatus(id, status) {
    const list = Reports.all(), r = list.find(x => x.id === id); if (!r) return { ok: false, error: 'That report no longer exists.' };
    r.status = status === 'resolved' ? 'resolved' : 'active'; r.updatedAt = Date.now(); sv('reports', list); return { ok: true, item: r };
  },
  remove(id) {
    const list = Reports.all(); if (!list.some(r => r.id === id)) return { ok: false, error: 'That report no longer exists.' };
    sv('reports', list.filter(r => r.id !== id)); return { ok: true };
  },
  depthFor: (b, locationId = activeLocation().id) => Math.max(0, ...Reports.all().filter(r => r.locationId === locationId && r.barangay === b && r.status === 'active').map(r => r.depth))   // deepest active report
};

// ---------- CRUD: notifications and history ----------
const Notifs = {
  all: () => ld('notifs', []),
  unread: () => Notifs.all().filter(n => !n.read).length,
  add(type, text, level) {
    const list = [{ id: uid('n'), type, text, level: level || '', at: Date.now(), read: false }, ...Notifs.all()].slice(0, 100);
    sv('notifs', list);
  },
  markAllRead() { const list = Notifs.all(); list.forEach(n => { n.read = true; }); sv('notifs', list); },
  remove(id) { sv('notifs', Notifs.all().filter(n => n.id !== id)); return { ok: true }; },
  clear() { sv('notifs', []); return { ok: true }; }
};
const Hist = {
  all: () => ld('hist', []),
  add(type, level, note) {
    const list = [{ id: uid('h'), at: Date.now(), type, level, rain: (+S.w.rain || 0).toFixed(1), note }, ...Hist.all()].slice(0, 200);
    sv('hist', list);
  },
  remove(id) { sv('hist', Hist.all().filter(h => h.id !== id)); return { ok: true }; },
  clear() { sv('hist', []); return { ok: true }; }
};


/* ==========================================================================
   alerts.js - the alarm (siren + voice), the full-screen warning, toast
   messages, and the rainfall alert level
   ========================================================================== */

// ---------- toast messages (small pop-ups after every action) ----------
let toasts = [];
function toast(message, kind = 'ok') {
  const t = { id: uid('t'), message, kind };
  toasts.push(t); drawToasts();
  const timer = setTimeout(() => { toasts = toasts.filter(x => x.id !== t.id); drawToasts(); }, 3500);
  if (timer && timer.unref) timer.unref();
}
function drawToasts() {
  const el = $('toasts');
  if (el) el.innerHTML = toasts.map(t => `<div class="toast ${t.kind}">${t.kind === 'err' ? '⚠️' : '✅'} ${esc(t.message)}</div>`).join('');
}

// ---------- siren, voice and the full-screen warning ----------
let audioCtx, oscillator, sirenTimer;
function siren(on, level) {
  try {
    clearInterval(sirenTimer); if (oscillator) { oscillator.stop(); oscillator = null; }
    if (!on || !S.sound) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain(); gain.gain.value = 0.3;
    oscillator.type = 'square'; oscillator.connect(gain); gain.connect(audioCtx.destination); oscillator.start();
    let high = false;
    sirenTimer = setInterval(() => { high = !high; oscillator.frequency.value = high ? 950 : 600; }, level === 'red' ? 300 : 650);
  } catch (e) {}
}
function stopAlarm() {
  siren(false);
  const o = $('ov'); if (o) o.style.display = 'none';
}
function showOverlay(level, message) {
  if (!S.user) return;
  const o = $('ov'); o.className = level; o.style.display = 'flex';
  o.innerHTML = `<div class="ov-icon">${level === 'red' ? '🚨' : '⚠️'}</div><h1>${level === 'red' ? 'RED ALERT' : 'ORANGE ALERT'}</h1><p>${esc(message)}</p><button data-act="stop-alarm">I Understand</button>`;
  siren(true, level);
}

// ---------- notifications + history helpers ----------
function notify(type, text, level) { Notifs.add(type, text, level); }
function record(type, level, note) { Hist.add(type, level, note); }

// ---------- rainfall alert level ----------
const levelOf = r => r >= RAIN_RED ? 'red' : r >= RAIN_ORANGE ? 'orange' : 'green';
const effectiveRain = () => S.sim !== null ? S.sim : (S.w.liveRain || 0);   // simulated rain wins while the administrator is testing

function setRain(r) {
  const w = S.w; w.rain = Math.max(0, Math.min(70, r));
  const next = levelOf(w.rain);
  if (next !== w.level) {
    const prev = w.level; w.level = next;
    const msg = next === 'green' ? 'Rainfall is back to normal levels.' : `${LBL[next]}: rainfall at ${w.rain.toFixed(1)} mm/hr. Prepare for possible class suspension.`;
    notify('alert', msg, next); record('alert', next, `Changed from ${prev} to ${next}`);
    if (next === 'green') stopAlarm(); else showOverlay(next, msg);
    if (!typing()) render(); else sideHtml();
  }
  sv('w', w); paint();
}


/* ==========================================================================
   auth.js - log in, sign up, log out, and who is online
   The account email and password are used to sign in.
   ========================================================================== */

function authenticate(email, password) {
  if (!str(email) || !str(password)) {
    return { error: 'Please enter your email and password.' };
  }
  const key = Users.find(email);
  if (!key) return { error: 'We could not find an account with that email. Check the spelling, or tap "Create an account".' };
  const u = Users.get(key);
  if (password !== u.pw) return { error: 'The password is incorrect. If you forgot it, ask the School Administrator to reset it.' };
  if (u.status === 'rejected') return { error: 'Your registration was not approved. Please contact the School Administrator.' };
  return { email: key };
}

function enter(email) {   // start a session
  S.user = email; sv('user', email); S.sound = ld('sound', true); page = 'home';
  track(email, 'login');
  try { new (window.AudioContext || window.webkitAudioContext)().resume(); } catch (e) {}   // allow sound after this click
  render(); startWeather();
  if (S.w.level !== 'green') showOverlay(S.w.level, `${LBL[S.w.level]} is active. Rainfall ${S.w.rain.toFixed(1)} mm/hr.`);
}
function logout() {
  track(S.user, 'logout'); stopAlarm(); closeModal();
  S.user = null; sv('user', null); page = 'home'; authMode = 'login'; render();
}

// ---------- who is online (the administrator sees this on the Users page) ----------
function track(email, event) {
  const u = Users.get(email); if (!u) return;
  const logins = ld('logins', []), stats = ld('stats', {}), act = ld('act', {});
  logins.unshift({ t: Date.now(), email, name: u.name, role: u.role, ev: event });
  if (event === 'login') { const s = stats[email] || { count: 0 }; s.count++; s.last = Date.now(); stats[email] = s; act[email] = Date.now(); }
  else act[email] = 0;
  sv('logins', logins.slice(0, 300)); sv('stats', stats); sv('act', act);
}
function beat() {   // "I am still online" - called every few seconds
  if (!S.user) return;
  const a = ld('act', {}); a[S.user] = Date.now(); sv('act', a);
}


/* ==========================================================================
   WEATHER - active-location weather (Open-Meteo and Google Weather APIs),
   administrator-entered fallback weather and the rainfall simulator
   ========================================================================== */

// ---------- network helper: every request has a time limit, failures retry later ----------
async function getJSON(url, ms = 8000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ms) : 0;
  try {
    const r = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!r.ok) {
      const body = await r.json().catch(() => null);
      throw new Error(body && body.error ? body.error : `Request failed (${r.status}).`);
    }
    return await r.json();
  } finally { clearTimeout(timer); }
}
let retryTimer = 0;
function scheduleRetry() {   // when the internet is down, try again after 30 seconds
  if (retryTimer) return;
  retryTimer = setTimeout(() => { retryTimer = 0; if (S.user) startWeather(); }, 30000);
  if (retryTimer && retryTimer.unref) retryTimer.unref();
}

// ---------- weather codes -> words and pictures (like Google's weather card) ----------
function condOf(code, isDay) {
  if (code === 0) return isDay ? ['Sunny', '☀️'] : ['Clear', '🌙'];
  if (code === 1) return isDay ? ['Mostly sunny', '🌤️'] : ['Mostly clear', '🌙'];
  if (code === 2) return ['Partly cloudy', '⛅'];
  if (code === 3) return ['Cloudy', '☁️'];
  if (code === 45 || code === 48) return ['Foggy', '🌫️'];
  if (code >= 51 && code <= 57) return ['Drizzle', '🌦️'];
  if (code >= 61 && code <= 67) return ['Rainy', '🌧️'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['Snow', '❄️'];
  if (code >= 80 && code <= 82) return ['Rain showers', '🌧️'];
  if (code >= 95) return ['Thunderstorm', '⛈️'];
  return ['Unknown', '🌡️'];
}

// ---------- the active municipality supplies weather and flood coordinates ----------
const place = () => activeLocation();
const googleTemperatureUrl = () => 'https://www.google.com/search?q=' + encodeURIComponent('temperature in ' + place().name);
let weatherFetchId = 0;

async function fetchWeather() {   // refreshed automatically every 10 minutes
  const loc = place();
  const requestId = ++weatherFetchId;
  if (S.manual && (S.manual.locationId || DEFAULT_LOCATION.id) === loc.id) { applyManualToW(); setRain(effectiveRain()); return; }
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m'
      + '&hourly=temperature_2m,weather_code,precipitation_probability&forecast_hours=12&timezone=auto&models=best_match';
    const j = await getJSON(url);
    if (requestId !== weatherFetchId || activeLocation().id !== loc.id) return;
    const c = j.current, [cond, icon] = condOf(c.weather_code, c.is_day);
    const h = j.hourly || { time: [] };
    const hourly = h.time.map((t, i) => {   // next 12 hours
      const hr = +t.slice(11, 13);
      return { label: (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM'), temp: h.temperature_2m[i], icon: condOf(h.weather_code[i], hr >= 6 && hr < 18)[1], pop: h.precipitation_probability ? (h.precipitation_probability[i] ?? 0) : 0 };
    });
    Object.assign(S.w, {
      temp: c.temperature_2m, feels: c.apparent_temperature ?? c.temperature_2m, hum: c.relative_humidity_2m, wind: c.wind_speed_10m,
      cloud: c.cloud_cover, cond, icon, liveRain: c.precipitation || 0, hourly, src: 'live', updated: Date.now(), place: loc.name, locationId: loc.id,
      tempSource: 'Open-Meteo', tempError: ''
    });
    const params = new URLSearchParams({ latitude: String(loc.lat), longitude: String(loc.lon) });
    try {
      const google = await getJSON(`/api/weather/current?${params}`, 10000);
      if (requestId !== weatherFetchId || activeLocation().id !== loc.id) return;
      if (!Number.isFinite(google.temperatureC)) throw new Error('Google Weather API returned an invalid temperature.');
      S.w.temp = google.temperatureC;
      if (Number.isFinite(google.feelsLikeC)) S.w.feels = google.feelsLikeC;
      S.w.tempSource = 'Google Weather API';
    } catch (error) {
      if (requestId !== weatherFetchId || activeLocation().id !== loc.id) return;
      const message = error && error.message ? error.message : '';
      S.w.tempError = message.includes('Google Weather API key is not configured')
        ? 'Google API key is not configured on the server. See README setup.'
        : message.includes('Google Weather API returned HTTP')
          ? message
          : 'Google Weather API server unavailable. Start the app with python server.py.';
    }
  } catch (e) {
    if (requestId !== weatherFetchId || activeLocation().id !== loc.id) return;
    S.w.src = 'offline'; scheduleRetry();
  }
  setRain(effectiveRain());
}

// ---------- manual weather station (administrator): for when the internet is down or you have your own readings ----------
const SKY = { 0: 5, 2: 50, 3: 90, 63: 100, 95: 100 };   // sky condition code -> cloud cover %
function applyManualToW() {
  const m = S.manual, [cond, icon] = condOf(m.code, 1);
  Object.assign(S.w, { temp: m.temp, feels: m.temp, hum: m.hum, wind: m.wind, cloud: SKY[m.code] ?? 50, cond, icon, liveRain: m.rain, hourly: [], src: 'manual', updated: m.at, place: `${activeLocation().name} · manual entry`, locationId: activeLocation().id });
}
function applyManual(m) {   // ADMIN ONLY (null = back to automatic weather)
  if (!isAdmin()) return { ok: false, error: 'Only the School Administrator can do this.' };
  if (m === null) { S.manual = null; sv('manual', null); S.w.src = 'none'; fetchWeather(); return { ok: true }; }
  const bad = !isFinite(m.temp) || !isFinite(m.hum) || m.temp < -10 || m.temp > 60 || m.hum < 0 || m.hum > 100 || m.wind < 0 || m.wind > 250 || m.rain < 0 || m.rain > 200;
  if (bad) return { ok: false, error: 'Please enter a temperature (-10 to 60 °C) and a humidity (0 to 100 %). Wind and rainfall cannot be negative.' };
  S.manual = { ...m, locationId: activeLocation().id }; sv('manual', S.manual); applyManualToW(); setRain(effectiveRain()); evalFlood();
  return { ok: true };
}

// ---------- administrator's rainfall simulator (for testing the alerts) ----------
function applySim(v) {   // ADMIN ONLY (null = back to live weather)
  if (!isAdmin()) return { ok: false, error: 'Only the School Administrator can do this.' };
  if (v === null) { S.sim = null; sv('sim', null); setRain(S.w.liveRain || 0); }
  else { S.sim = Math.max(0, Math.min(70, +v || 0)); sv('sim', S.sim); setRain(S.sim); }
  evalFlood(true); return { ok: true };
}

const startWeather = () => {
  if (S.fx.locationId !== activeLocation().id) {
    S.fx = { src: 'none', rain: { now: 0, past24: 0, next24: 0, max6: 0 }, river: null, updated: 0 };
    computeFlood();
  }
  fetchWeather(); fetchFlood();
};
const shownTemp = () => S.w.src !== 'none' ? S.w.temp : null;

// ---------- paint: fill in every live number on the screen ----------
function paint() {
  const w = S.w, has = w.src !== 'none';
  const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
  const tempSource = w.src === 'manual' ? 'Administrator entry' : (w.tempSource || 'Open-Meteo');
  let cond = w.cond, icon = w.icon;
  if (S.sim !== null) {   // simulated rain changes the picture
    [cond, icon] = S.sim >= RAIN_RED ? ['Torrential rain (simulated)', '⛈️'] : S.sim >= RAIN_ORANGE ? ['Heavy rain (simulated)', '🌧️'] : S.sim > 0.5 ? ['Light rain (simulated)', '🌦️'] : [w.cond, w.icon];
  }
  const t = shownTemp();
  set('place', w.place ? '📍 ' + esc(w.place) : '');
  set('temp', t === null ? '--' : t.toFixed(tempSource === 'Google Weather API' ? 0 : 1) + '<small>°C</small>');
  set('tempTag', has ? `${esc(tempSource)} temperature` : '');
  set('condIcon', has ? icon : '⏳'); set('cond', has ? esc(cond) : 'Loading weather...');
  set('feels', has ? `Feels like ${w.feels.toFixed(1)}°C` : '');
  set('rainV', w.rain.toFixed(1) + ' <small>mm/hr</small>');
  set('hum', has ? Math.round(w.hum) + '%' : '--'); set('wind', has ? Math.round(w.wind) + ' km/h' : '--'); set('cloud', has ? Math.round(w.cloud) + '%' : '--');
  set('hourly', w.hourly.length
    ? w.hourly.map(h => `<div class="hr"><span class="mu">${h.label}</span><span class="hi">${h.icon}</span><b>${Math.round(h.temp)}°</b><span class="mu">💧${h.pop}%</span></div>`).join('')
    : '<span class="mu">The hourly forecast is not available right now.</span>');
  const time = new Date(w.updated).toLocaleTimeString();
  set('src', S.sim !== null ? `⚠️ Admin test mode: rainfall is SIMULATED at ${S.sim.toFixed(1)} mm/hr. Other weather is live.`
    : w.src === 'live' ? `✅ Live weather · temperature: ${esc(tempSource)}; rainfall and hourly forecast: Open-Meteo · updated ${time} (refreshes every 10 minutes)`
    : w.src === 'manual' ? `✍️ Manual weather entered by the administrator at ${time}`
    : w.src === 'cached' ? `🕘 Showing saved weather from ${time}. Updating...`
    : w.src === 'offline' ? '⚠️ Cannot reach the weather service. Showing the last data and retrying every 30 seconds. Check your internet, or ask the administrator to enter the weather by hand.'
    : 'Loading weather...');
  set('simSt', S.sim !== null ? `Simulation is ON (${S.sim.toFixed(1)} mm/hr)` : 'Using live weather');
  set('fsrc', S.fx.src === 'live' ? `✅ Live data from the Open-Meteo Weather and Flood APIs · updated ${new Date(S.fx.updated).toLocaleTimeString()} (refreshes every 10 minutes)`
    : S.fx.src === 'offline' ? '⚠️ Cannot reach the flood data service. Showing the last data.' : 'Loading flood data...');
  const m = $('meter'); if (m) { m.style.width = Math.min(100, w.rain / 60 * 100) + '%'; m.style.background = COL[w.level]; }
  const l = $('lvl'); if (l) { l.className = 'pill ' + w.level; l.textContent = LBL[w.level]; }
  if (me()) {
    const sa = Anns.all().find(a => a.active), u = me();
    set('susp', sa ? (affects(sa) ? '<span class="pill red">CLASSES SUSPENDED</span>' : '<span class="pill green">Not affected</span>') + `<div class="mu" style="margin-top:6px"><b>${esc(sa.title)}</b><br>${esc(sa.scope)}<br>${esc(sa.by)}</div>` : '<span class="pill green">Classes as scheduled</span>');
    const location = activeLocation(), f = u.locationId === location.id ? S.fl[u.barangay] : null, tot = { red: 0, orange: 0, green: 0 };
    barangayNames(location).forEach(b => { if (S.fl[b]) tot[S.fl[b].level]++; });
    const area = f ? `<b>${esc(u.barangay)}</b> <span class="pill ${f.level}">${FLBL[f.level]}</span><div class="mu">Risk index ${f.idx}/100</div>`
      : `<span class="mu">${u.locationId === location.id ? 'Choose your barangay in My Profile to see your area.' : `Your profile is in ${esc(LocationStore.get(u.locationId)?.name || 'another municipality')}; the active monitor is set to ${esc(location.name)}.`}</span>`;
    set('flmine', area + `<div class="mu" style="margin-top:6px">${esc(location.name)}: ${tot.red} Danger · ${tot.orange} Warning</div>`);
  }
}
// does an announcement apply to the logged-in user's education level?
const affects = a => !a.levels || a.levels.includes('All') || me().level === 'All' || a.levels.includes(me().level);


/* ==========================================================================
   FLOOD (baha) RISK for the active location's configured barangays
   Data: Open-Meteo Weather API (rain now / last 24 h / next 24 h) and the
   Open-Meteo Flood API (river discharge, GloFAS). Flood reports typed in by
   the administrator can raise a barangay's level.
   ========================================================================== */

const barangaySettings = (name, location = activeLocation()) =>
  location.barangays.find(b => b.name === name) || { name, susceptibility: 'Moderate' };

const stationStatusClass = status => ({ SAFE: 'green', WARNING: 'orange', DANGER: 'red' }[status] || 'off');
const stationBarangayKey = name => normName(name).replace(/\s+tii$/, '');

async function stationRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(options.headers || {}) }
  });
  const contentType = response.headers.get('content-type') || '';
  if (response.ok && !contentType.toLowerCase().includes('application/json')) {
    throw new Error('The PHP station API did not return JSON.');
  }
  const text = await response.text();
  let result = null;
  if (text) {
    try { result = JSON.parse(text); }
    catch (e) { if (response.ok) throw new Error('Station service returned invalid JSON.'); }
  }
  if (!response.ok) throw new Error(result && result.error ? result.error : `Station service returned HTTP ${response.status}.`);
  if (!result || typeof result !== 'object') throw new Error('Station service returned an invalid response.');
  return result;
}

async function loadStationRainfall(stations, requestId, renderAfter) {
  const rainfall = await Promise.all(stations.map(async station => {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${station.latitude}&longitude=${station.longitude}&current=precipitation&timezone=auto`;
      const weather = await getJSON(url);
      const value = weather.current && weather.current.precipitation;
      if (value == null || !Number.isFinite(Number(value))) throw new Error('No current precipitation was returned.');
      return [station.id, { precipitation: Number(value), time: weather.current.time }];
    } catch (e) {
      return [station.id, { error: true }];
    }
  }));
  if (requestId !== stationFetchId || activeLocation().id !== 'mamburao') return;
  S.stationApi.rainfall = Object.fromEntries(rainfall);
  if (renderAfter && route() === 'flood') render();
}

let stationFetchId = 0;
async function loadStationData(renderAfter = true, refreshRainfall = true) {
  if (activeLocation().id !== 'mamburao') return;
  const requestId = ++stationFetchId;
  const hasData = S.stationApi.status === 'ready';
  S.stationApi = { ...S.stationApi, status: hasData ? 'ready' : 'loading', error: '' };
  if (renderAfter && route() === 'flood' && !hasData) render();
  try {
    const [result, session] = await Promise.all([
      stationRequest('api/stations.php'),
      stationRequest('api/admin_session.php')
    ]);
    if (requestId !== stationFetchId || activeLocation().id !== 'mamburao') return;
    if (!Array.isArray(result.stations)) throw new Error('Station service returned an invalid station list.');
    const previousRainfall = S.stationApi.rainfall;
    S.stationApi = {
      status: 'ready',
      stations: result.stations,
      rainfall: previousRainfall,
      authenticated: !!session.authenticated,
      csrf: session.csrf_token || '',
      username: session.username || '',
      error: ''
    };
    if (renderAfter && route() === 'flood') render();
    if (refreshRainfall) loadStationRainfall(S.stationApi.stations, requestId, renderAfter);
  } catch (e) {
    if (requestId !== stationFetchId) return;
    S.stationApi = { status: 'error', stations: [], rainfall: {}, authenticated: false, csrf: '', username: '', error: e.message };
  }
  if (renderAfter && route() === 'flood') render();
}

function stationForm(station = {}) {
  const field = (id, label, value, type = 'text', attrs = '') =>
    `<div class="f"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value ?? '')}" ${attrs}></div>`;
  return `<div class="fgrid">
      ${field('station_id', 'Sensor ID', station.station_id, 'text', 'maxlength="64" required')}
      ${field('station_barangay', 'Barangay', station.barangay, 'text', 'maxlength="120" required')}
      ${field('station_lat', 'Latitude', station.latitude, 'number', 'min="-90" max="90" step="0.000001" required')}
      ${field('station_lon', 'Longitude', station.longitude, 'number', 'min="-180" max="180" step="0.000001" required')}
      ${field('station_level', 'Water level (meters)', station.water_level_m, 'number', 'min="0" max="4" step="0.01" placeholder="Leave empty for no reading"')}
    </div><p class="mu">Status is calculated from the water level: SAFE ≤ 0.50 m, WARNING 0.51–1.00 m, DANGER ≥ 1.01 m. Blank water level means no reading.</p>`;
}

function stationFormData() {
  const rawLevel = val('station_level').trim();
  return {
    station_id: val('station_id').trim(),
    barangay: val('station_barangay').trim(),
    latitude: val('station_lat'),
    longitude: val('station_lon'),
    water_level_m: rawLevel === '' ? null : rawLevel
  };
}

function validateStationForm(data) {
  if (!/^[A-Za-z0-9._-]{3,64}$/.test(data.station_id)) return 'Enter a sensor ID using 3-64 letters, numbers, dots, underscores, or hyphens.';
  if (!data.barangay || data.barangay.length > 120) return 'Enter a barangay name up to 120 characters.';
  if (data.latitude === '' || !Number.isFinite(Number(data.latitude)) || Number(data.latitude) < -90 || Number(data.latitude) > 90) return 'Enter a valid latitude from -90 to 90.';
  if (data.longitude === '' || !Number.isFinite(Number(data.longitude)) || Number(data.longitude) < -180 || Number(data.longitude) > 180) return 'Enter a valid longitude from -180 to 180.';
  if (data.water_level_m !== null && (!Number.isFinite(Number(data.water_level_m)) || Number(data.water_level_m) < 0 || Number(data.water_level_m) > 4)) return 'Enter a water level from 0 to 4 meters, or leave it empty for no reading.';
  return '';
}

function stationRows() {
  const api = S.stationApi;
  return api.stations.map(station => {
    const rainfall = api.rainfall[station.id];
    const waterLevel = station.water_level_m == null ? null : Number(station.water_level_m);
    const rainfallText = rainfall && Number.isFinite(rainfall.precipitation)
      ? `${rainfall.precipitation.toFixed(1)} mm/hr`
      : rainfall && rainfall.error ? 'Unavailable' : 'Loading...';
    const actions = api.authenticated
      ? `<span class="nowrap"><button class="sec sm" data-act="station-edit" data-id="${station.id}">Edit</button> <button class="sec sm danger-t" data-act="station-delete" data-id="${station.id}">Delete</button></span>`
      : '';
    return `<tr><td><b>${esc(station.barangay)}</b><br><span class="mu">${esc(station.station_id)}</span></td>
      <td>${waterLevel === null || !Number.isFinite(waterLevel) ? '—' : `${waterLevel.toFixed(2)} m`}</td>
      <td><span class="pill ${stationStatusClass(station.status)}">${esc(station.status || 'NO DATA')}</span></td>
      <td>${rainfallText}</td><td>${Number(station.latitude).toFixed(4)}, ${Number(station.longitude).toFixed(4)}</td>
      <td>${esc(station.updated_at || 'No reading')}</td><td>${actions}</td></tr>`;
  }).join('');
}

async function saveStation(method, id, data) {
  const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': S.stationApi.csrf };
  const url = method === 'POST' ? 'api/stations.php' : `api/stations.php?id=${encodeURIComponent(id)}`;
  await stationRequest(url, { method, headers, body: JSON.stringify(data) });
  await loadStationData(false);
  render();
  toast(method === 'POST' ? 'Barangay station created.' : 'Barangay station updated.');
}

function setSusceptibility(name, level) {   // UPDATE one barangay's flood susceptibility (administrator)
  if (!barangayNames().includes(name) || !SUSC[level]) return { ok: false, error: 'Unknown barangay or level.' };
  const result = LocationStore.updateBarangay(activeLocation().id, name, name, level);
  if (!result.ok) return result;
  evalFlood(); return { ok: true };
}

let floodFetchId = 0;
async function fetchFlood() {
  const loc = activeLocation(), requestId = ++floodFetchId;
  const fx = { ...S.fx, rain: { ...S.fx.rain } }; let ok = false;
  try {   // 1) rainfall: the past 24 hours and the next 24 hours
    const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&hourly=precipitation&current=precipitation&past_days=1&forecast_days=2&timezone=auto`);
    if (requestId !== floodFetchId || activeLocation().id !== loc.id) return;
    const times = j.hourly.time, rain = j.hourly.precipitation.map(x => x || 0);
    let now = times.indexOf(String(j.current.time).slice(0, 13) + ':00'); if (now < 0) now = Math.min(23, rain.length - 1);
    const sum = (a, b) => rain.slice(Math.max(0, a), Math.max(0, b)).reduce((s, x) => s + x, 0);
    fx.rain = { now: j.current.precipitation || 0, past24: +sum(now - 23, now + 1).toFixed(1), next24: +sum(now + 1, now + 25).toFixed(1), max6: Math.max(0, ...rain.slice(now + 1, now + 7)) };
    ok = true;
  } catch (e) {}
  if (requestId !== floodFetchId || activeLocation().id !== loc.id) return;
  try {   // 2) river discharge: the last 30 days and the next 3 days
    const q = (await getJSON(`https://flood-api.open-meteo.com/v1/flood?latitude=${loc.lat}&longitude=${loc.lon}&daily=river_discharge&past_days=30&forecast_days=3`)).daily.river_discharge;
    if (requestId !== floodFetchId || activeLocation().id !== loc.id) return;
    const past = q.slice(0, 30).filter(x => x != null), future = q.slice(30).filter(x => x != null);
    if (past.length > 5 && future.length) {
      const mean = past.reduce((s, x) => s + x, 0) / past.length, peak = Math.max(...future);
      fx.river = { mean: +mean.toFixed(2), peak: +peak.toFixed(2), ratio: mean > 0 ? +(peak / mean).toFixed(2) : null };
    } else fx.river = null;
  } catch (e) { fx.river = null; }
  if (requestId !== floodFetchId || activeLocation().id !== loc.id) return;
  fx.src = ok ? 'live' : 'offline'; if (!ok) scheduleRetry();
  fx.updated = Date.now(); fx.locationId = loc.id; S.fx = fx; sv('fx', fx); evalFlood();
}

function computeFlood() {
  const barangays = barangayNames(), location = activeLocation();
  const rn = S.fx.rain || { now: 0, past24: 0, next24: 0, max6: 0 }, rv = S.fx.river, sim = S.sim !== null, nowRain = effectiveRain();
  const intensity = Math.min(100, Math.max(nowRain, sim ? nowRain : rn.max6) / 30 * 100);                   // rain intensity: 30 mm/hr = 100
  const day = sim ? Math.min(100, nowRain * 6) : Math.min(100, Math.max(rn.past24, rn.next24));              // 24-hour rain: 100 mm = 100 (a simulation is assumed to last 6 hours)
  const river = (!sim && rv && rv.ratio != null) ? Math.max(0, Math.min(100, (rv.ratio - 1) / 2 * 100)) : null;   // river: average = 0, 3x average = 100
  const hazard = river !== null ? 0.3 * intensity + 0.4 * day + 0.3 * river : 0.4 * intensity + 0.6 * day;
  S.hz = { H: Math.round(hazard), inten: Math.round(intensity), acc: Math.round(day), riv: river === null ? null : Math.round(river) };
  const rank = { green: 0, orange: 1, red: 2 };
  barangays.forEach(b => {
    const s = barangaySettings(b, location), depth = Reports.depthFor(b, location.id);
    const idx = Math.min(100, Math.round(hazard * (SUSC[s.susceptibility] || 1)));
    const model = idx >= 70 ? 'red' : idx >= 40 ? 'orange' : 'green';
    const seen = depth >= 50 ? 'red' : depth >= 10 ? 'orange' : 'green';       // flood depth reported by barangay officials
    S.fl[b] = { idx, model, level: rank[seen] > rank[model] ? seen : model, depth, susc: s.susceptibility };
  });
  Object.keys(S.fl).forEach(name => { if (!barangays.includes(name)) delete S.fl[name]; });
}

function evalFlood(suppressAlerts = false) {   // recompute, then optionally suppress alert side effects
  computeFlood();
  const location = activeLocation();
  const before = ld('flvl', {}), now = { ...before }, changed = { red: [], orange: [], green: [] };
  barangayNames(location).forEach(b => {
    const key = floodKey(location.id, b), level = S.fl[b].level;
    now[key] = level;
    if (level !== (before[key] || 'green')) changed[level].push(b);
  });
  sv('flvl', now);
  if (!suppressAlerts && changed.red.length) {
    const msg = `FLOOD DANGER (Red) in ${location.name}: ${changed.red.join(', ')}. Move to higher ground and follow your barangay officials.`;
    notify('flood', msg, 'red'); record('flood', 'red', 'Red: ' + changed.red.join(', ')); showOverlay('red', msg);
  }
  if (!suppressAlerts && changed.orange.length) { notify('flood', `Flood warning (Orange) in ${location.name}: ${changed.orange.join(', ')}. Be ready to evacuate.`, 'orange'); record('flood', 'orange', 'Orange: ' + changed.orange.join(', ')); }
  if (!suppressAlerts && changed.green.length) { notify('flood', `Flood risk is low again in ${location.name}: ${changed.green.join(', ')}.`, 'green'); record('flood', 'green', 'Low: ' + changed.green.join(', ')); }
  paint();
  if (S.user && !typing() && ['home', 'flood'].includes(route())) render();
}


/* ==========================================================================
   SCREEN LAYOUT - page router, left menu, form pieces, pop-up windows
   Pages register themselves in three tables:
     VIEWS[name]   returns the page's HTML
     BINDERS[name] runs after the page is drawn (optional)
     ACTIONS[name] handles a click on any element that has data-act="name"
   ========================================================================== */

let page = 'home';
let authMode = 'login';
const VIEWS = {}, BINDERS = {}, ACTIONS = {};

const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'range'; };
function route() {   // pages marked admin: true are blocked for everyone else
  const p = PAGES[page] ? page : 'home';
  return PAGES[p].admin && !isAdmin() && !(p === 'announcements' && canPostAnnouncements()) ? 'home' : p;
}
function go(p) {
  page = p; document.body.classList.remove('menu'); render();
  if (p === 'flood') loadStationData();
  try { window.scrollTo(0, 0); } catch (e) {}
}

function render() {
  if (S.user && !me()) { S.user = null; sv('user', null); }          // the account was deleted
  if (!S.user) { document.body.classList.remove('in', 'menu'); $('app').innerHTML = VIEWS.auth(); return; }
  sideHtml();
  const r = route();
  $('app').innerHTML = VIEWS[r]();
  paint();
  if (BINDERS[r]) BINDERS[r]();
}

function sideHtml() {
  const u = me(), cur = route(), unread = Notifs.unread();
  const pending = isAdmin() ? Object.values(Users.all()).filter(x => x.status === 'pending').length : 0;
  const avatar = u.avatar
    ? `<img class="who-avatar" src="${esc(u.avatar)}" alt="">`
    : `<span class="who-avatar">${esc((u.name || '?')[0].toUpperCase())}</span>`;
  const link = k => `<a href="#" data-act="go" data-p="${k}" class="${k === cur ? 'on' : ''}"><span class="ic">${iconSvg(PAGES[k].icon)}</span><span>${esc(PAGES[k].label)}</span>`
    + `${k === 'notifications' && unread ? `<span class="badge">${unread}</span>` : ''}${k === 'users' && pending ? `<span class="badge">${pending}</span>` : ''}</a>`;
  const keys = Object.keys(PAGES);
  const mainLinks = keys.filter(k => !PAGES[k].admin || (k === 'announcements' && canPostAnnouncements()));
  const adminLinks = keys.filter(k => PAGES[k].admin && k !== 'announcements');
  $('side').innerHTML = `<div class="sb-brand"><span class="logo"><img src="assets/logo-icon.svg" alt="Hydro-Alert logo"></span><div><b>${APP.name}</b><span class="ver">v${APP.version}</span></div></div>
    <div class="menu">${mainLinks.map(link).join('')}${isAdmin() ? '<div class="sep">Admin only</div>' + adminLinks.map(link).join('') : ''}</div>
    <div class="who"><div class="who-profile">${avatar}<div><div class="mu">Signed in as</div><b>${esc(u.name)}</b><div class="mu">${esc(u.role)}${u.status !== 'verified' ? ' · unverified' : ''}</div></div></div><button class="sec" data-act="logout">${iconSvg('logout')} Log out</button></div>`;
  document.body.classList.add('in');
}

// ---------- small HTML pieces ----------
const ICON_PATHS = {
  home: '<path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9M9 21v-7h6v7"/>',
  weather: '<path d="M12 3v2m7 1-1.4 1.4M21 13h-2"/><path d="M16.5 16.5A5.5 5.5 0 1 0 8 9"/><path d="M5 18h12a3 3 0 0 0 .4-6A5 5 0 0 0 8 11a3.5 3.5 0 0 0-3 7Z"/>',
  flood: '<path d="M3 7c1.5 0 1.5 2 3 2s1.5-2 3-2 1.5 2 3 2 1.5-2 3-2 1.5 2 3 2 1.5-2 3-2"/><path d="M3 13c1.5 0 1.5 2 3 2s1.5-2 3-2 1.5 2 3 2 1.5-2 3-2 1.5 2 3 2 1.5-2 3-2"/><path d="M3 19c1.5 0 1.5 2 3 2s1.5-2 3-2 1.5 2 3 2 1.5-2 3-2 1.5 2 3 2 1.5-2 3-2"/>',
  alert: '<path d="M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  announcement: '<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M11 15.2 13 21H8l-1.7-8"/><path d="M21 10a3 3 0 0 1 0 4"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
  location: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.9m-1-12a4 4 0 0 1 0 7.8"/>',
  school: '<path d="m3 10 9-6 9 6-9 6-9-6Z"/><path d="M7 13v5c3 2 7 2 10 0v-5m5-3v7"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>'
};
const iconSvg = name => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
const field = (id, label, attrs = '', value = '') => `<div class="f"><label for="${id}">${label}</label><input id="${id}" value="${esc(value)}" ${attrs}></div>`;
function pick(id, label, options, value = '', attrs = '') {
  const opts = options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
  return `<div class="f"><label for="${id}">${label}</label><select id="${id}" ${attrs}>${opts}</select></div>`;
}
const levelPill = l => `<span class="pill ${l}">${FLBL[l]}</span>`;
const statusPill = s => s === 'verified' ? '<span class="pill green">Verified</span>' : s === 'pending' ? '<span class="pill orange">Pending</span>' : '<span class="pill red">Rejected</span>';
const pageHead = (icon, title, subtitle = '', actions = '') => `<div class="page-head"><div><h2><span class="title-icon">${iconSvg(icon)}</span>${esc(title)}</h2>${subtitle ? `<p class="mu">${subtitle}</p>` : ''}</div><div class="head-actions">${actions}</div></div>`;
const emptyState = (icon, title, text, action = '') => `<div class="empty"><div class="empty-icon">${icon}</div><b>${esc(title)}</b><p class="mu">${text}</p>${action}</div>`;
const levelChecks = (selected = []) => ['All', ...LEVELS].map((l, i) => `<label class="check"><input type="checkbox" id="lv${i}" ${selected.includes(l) ? 'checked' : ''}> ${l === 'All' ? 'All levels' : l}</label>`).join('');
const readLevels = () => ['All', ...LEVELS].filter((l, i) => { const el = $('lv' + i); return el && el.checked; });

// The person form is used everywhere: sign up, administrator "add user" and "edit user", and My Profile.
function userForm(p, u = {}, o = {}) {
  const roles = o.roles || SELF_ROLES, levels = o.allowAll ? ['All', ...LEVELS] : LEVELS;
  const location = LocationStore.get(u.locationId || activeLocation().id) || activeLocation();
  return `<div class="fgrid">
    ${field(p + '_name', 'Full name', 'autocomplete="name" placeholder="Juan Dela Cruz"', u.name)}
    ${field(p + '_age', 'Age', 'type="number" min="5" max="99" placeholder="e.g. 18"', u.age)}
    ${pick(p + '_sex', 'Sex', SEXES, u.sex)}
    ${field(p + '_contact', 'Contact number', 'type="tel" placeholder="09XXXXXXXXX"', u.contact)}
    ${field(p + '_email', 'Email or Gmail', 'type="email" autocomplete="email" placeholder="name@gmail.com"' + (o.emailLocked ? ' disabled' : ''), u.email)}
    ${pick(p + '_location', 'Municipality / city', LocationStore.all().map(item => [item.id, `${item.name}, ${item.province}`]), location.id, `data-chg="user-location-change" data-prefix="${p}"`)}
    ${pick(p + '_brgy', 'Barangay', [...barangayNames(location), OUTSIDE], u.barangay || barangayNames(location)[0] || OUTSIDE)}
    ${field(p + '_street', 'Street / purok / sitio (optional)', 'placeholder="e.g. Purok 3"', u.street)}
    ${pick(p + '_role', 'Role', roles, u.role, o.roleLocked ? 'disabled' : '')}
    ${pick(p + '_level', "Education level (parent: your child's level)", levels, u.level, o.levelLocked ? 'disabled' : '')}
    ${field(p + '_section', 'Section / grade (optional)', 'placeholder="e.g. BSIT 1-E"', u.section)}
    ${field(p + '_org', 'School / organization', 'placeholder="e.g. Central College"', u.org)}
    ${field(p + '_idno', "Student / employee ID number (parent: child's ID)", 'placeholder="e.g. 2026-0001"' + (o.idLocked ? ' disabled' : ''), u.idno)}
    ${field(p + '_emname', 'Emergency contact name', 'placeholder="Parent or guardian"', u.emName)}
    ${field(p + '_emcontact', 'Emergency contact number', 'type="tel" placeholder="09XXXXXXXXX"', u.emContact)}
    ${field(p + '_pw', o.pwLabel || 'Password (at least 6 characters)', 'type="password" autocomplete="new-password"')}
    ${o.pw2 ? field(p + '_pw2', 'Confirm password', 'type="password" autocomplete="new-password"') : ''}
    ${o.status ? pick(p + '_status', 'Verification status', [['verified', 'Verified'], ['pending', 'Pending verification'], ['rejected', 'Rejected']], u.status || 'verified') : ''}
  </div>`;
}
function readUserForm(p) {
  const role = val(p + '_role');
  return {
    name: val(p + '_name'), age: val(p + '_age'), sex: val(p + '_sex'), contact: val(p + '_contact'), email: val(p + '_email'),
    locationId: val(p + '_location'), barangay: val(p + '_brgy'), street: val(p + '_street'), role, level: role === ADMIN ? 'All' : val(p + '_level'), section: val(p + '_section'),
    org: val(p + '_org'), idno: val(p + '_idno'), emName: val(p + '_emname'), emContact: val(p + '_emcontact'), pw: val(p + '_pw'), status: val(p + '_status')
  };
}

ACTIONS['user-location-change'] = (d, el) => {
  const location = LocationStore.get(el.value), barangay = $(d.prefix + '_brgy');
  if (!location || !barangay) return;
  const previous = barangay.value, options = [...barangayNames(location), OUTSIDE];
  barangay.innerHTML = options.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
  barangay.value = options.includes(previous) ? previous : (barangayNames(location)[0] || OUTSIDE);
};

// ---------- pop-up windows (used for every create / edit / delete) ----------
let modalSave = null;
function openModal(title, body, onSave, saveLabel = 'Save', danger = false) {
  modalSave = onSave;
  $('modal').innerHTML = `<div class="modal-back" data-act="modal-back"><div class="modal" role="dialog" aria-modal="true"><h3>${esc(title)}</h3>
    <div class="modal-body">${body}</div><div class="err" id="mErr" role="alert"></div>
    <div class="actions"><button class="sec" data-act="modal-close">Cancel</button><button id="modalSaveBtn" class="${danger ? 'danger' : ''}" data-act="modal-save">${esc(saveLabel)}</button></div></div></div>`;
  $('modal').style.display = 'block';
}
function closeModal() { modalSave = null; const m = $('modal'); if (m) { m.innerHTML = ''; m.style.display = 'none'; } }
function confirmBox(title, text, onYes, yesLabel = 'Delete') { openModal(title, `<p>${esc(text)}</p>`, () => { onYes(); return ''; }, yesLabel, true); }

ACTIONS['modal-close'] = closeModal;
ACTIONS['modal-back'] = (d, el, e) => { if (e.target === el) closeModal(); };
ACTIONS['modal-save'] = () => {
  if (!modalSave) return;
  const result = modalSave();
  if (result && typeof result.then === 'function') {
    const button = $('modalSaveBtn'); if (button) button.disabled = true;
    result.then(error => {
      if (error) {
        const el = $('mErr'); if (el) el.textContent = error;
        if (button) button.disabled = false;
      } else closeModal();
    }).catch(error => {
      const el = $('mErr'); if (el) el.textContent = error && error.message ? error.message : 'The request could not be completed.';
      if (button) button.disabled = false;
    });
    return;
  }
  if (result) { const el = $('mErr'); if (el) el.textContent = result; } else closeModal();
};
ACTIONS.go = d => go(d.p);
ACTIONS.logout = () => logout();
ACTIONS['stop-alarm'] = () => stopAlarm();


/* ==========================================================================
   LOG IN and SIGN UP screens
   ========================================================================== */

const brandHtml = () => '<div class="logoBig"><img src="assets/logo-full.svg" alt="Hydro-Alert — Flood and Weather Safety"></div>';
const DEMO_LABELS = {
  admin: ['users', 'Administrator'],
  teacher: ['report', 'Teacher'],
  student: ['user', 'Student'],
  parent: ['users', 'Parent']
};

VIEWS.auth = () => authMode === 'register' ? registerView() : loginView();

function loginView() {
  return `<div class="auth">
    <aside class="auth-hero">
      ${brandHtml()}
    </aside>
    <section class="auth-card card">
      <h2>Welcome back 👋</h2>
      <p class="mu">Log in to see alerts for the active location and your registered barangay.</p>
      ${field('l_email', 'Email or Gmail', 'type="email" autocomplete="email" placeholder="name@gmail.com" data-enter="login"')}
      ${field('l_pw', 'Password', 'type="password" autocomplete="current-password" placeholder="Your password" data-enter="login"')}
      <label class="check"><input type="checkbox" data-chg="toggle-pw"> Show password</label>
      <div class="err" id="err" role="alert"></div>
      <button class="wide" data-act="login">Log in</button>
      <p class="mu center">New here? <a href="#" data-act="auth-mode" data-mode="register">Create an account</a></p>
      <div class="demo-box"><div class="mu">Try a demo account (tap one to fill in the form):</div>
        <div class="chips">${DEMO_USERS.map(u => `<button class="chip" data-act="demo" data-key="${u.key}">${iconSvg(DEMO_LABELS[u.key][0])}<span>${DEMO_LABELS[u.key][1]}</span></button>`).join('')}</div></div>
      <p class="mu small">Forgot your password? Ask the School Administrator to reset it for you.</p>
    </section>
  </div>`;
}

function registerView() {
  return `<div class="auth single"><section class="auth-card card wide">
    ${brandHtml()}
    <h2>Create your account</h2>
    <p class="mu">Fill in your information. The School Administrator will verify it. You can start using ${APP.name} right away.</p>
    ${userForm('r', {}, { pw2: true })}
    <label class="check"><input type="checkbox" id="r_ok"> I confirm the information is true and I agree that the School Administrator can view it to verify my account.</label>
    <div class="err" id="err" role="alert"></div>
    <button class="wide" data-act="register">Create account</button>
    <p class="mu center"><a href="#" data-act="auth-mode" data-mode="login">I already have an account</a></p>
  </section></div>`;
}

const authError = m => { const el = $('err'); if (el) el.textContent = m; };

ACTIONS['auth-mode'] = d => { authMode = d.mode; render(); };
ACTIONS['toggle-pw'] = (d, el) => { const pw = $('l_pw'); if (pw) pw.type = el.checked ? 'text' : 'password'; };
ACTIONS.demo = d => {
  const u = DEMO_USERS.find(x => x.key === d.key); if (!u) return;
  $('l_email').value = u.email; $('l_pw').value = u.pw;
  authError('');
};
ACTIONS.login = () => {
  const r = authenticate(val('l_email'), val('l_pw'));
  if (r.error) { authError(r.error); return; }
  enter(r.email);
};
ACTIONS.register = () => {
  const f = readUserForm('r');
  if (f.pw !== val('r_pw2')) { authError('The two passwords do not match.'); return; }
  if (!$('r_ok').checked) { authError('Please confirm that your information is true.'); return; }
  const r = Users.create({ ...f, status: 'pending' });
  if (!r.ok) { authError(r.error); return; }
  authMode = 'login'; enter(r.email);
  toast('Account created. Welcome to Hydro-Alert!');
};


/* ==========================================================================
   HOME - weather card (like Google), alert status, and the announcements feed
   with reactions and comments
   ========================================================================== */

// The big weather card, shown on Home and on the Weather page.
function heroHtml() {
  return `<section class="hero">
    <div class="hero-top">
      <div>
        <div class="hero-place" id="place"></div>
        <div class="hero-temp"><span class="hero-icon" id="condIcon"></span><span id="temp"></span></div>
        <div class="hero-cond" id="cond"></div>
        <div class="hero-sub" id="feels"></div>
        <div class="hero-sub" id="tempTag"></div>
      </div>
      <div class="hero-stats">
        <div><span>💧 Rain now</span><b id="rainV"></b></div>
        <div><span>💦 Humidity</span><b id="hum"></b></div>
        <div><span>🌬️ Wind</span><b id="wind"></b></div>
        <div><span>☁️ Clouds</span><b id="cloud"></b></div>
      </div>
    </div>
    <div class="hourly" id="hourly"></div>
    <div class="hero-foot">
      <span id="src"></span>
      <span><a href="${googleTemperatureUrl()}" target="_blank" rel="noopener">Compare with Google ↗</a>
      <button class="sec sm" data-act="refresh-weather">↻ Refresh</button></span>
    </div>
  </section>`;
}

function verifyBanner() {
  const u = me();
  if (isAdmin()) {
    const n = Object.values(Users.all()).filter(x => x.status === 'pending').length;
    return n ? `<div class="banner info">🛡️ <b>${n}</b> account${n > 1 ? 's are' : ' is'} waiting for your verification. <a href="#" data-act="go" data-p="users">Review now</a></div>` : '';
  }
  return u.status === 'pending'
    ? '<div class="banner warn">⏳ <b>Your account is waiting for verification.</b> The School Administrator will check your information. Until then you can read announcements, but you cannot react or comment.</div>' : '';
}

VIEWS.home = () => {
  computeFlood();
  const u = me(), posts = Anns.all().slice(0, 20);
  return `${pageHead('home', 'Home', `Welcome, ${esc(u.name)} (${esc(u.role)}${u.level !== 'All' ? ' · ' + esc(u.level) + (u.section ? ' ' + esc(u.section) : '') : ''})`)}
    ${verifyBanner()}
    ${heroHtml()}
    <div class="grid">
      <div class="card"><h3>${iconSvg('alert')} Rain alert level</h3><span id="lvl"></span><div class="meter"><i id="meter"></i></div></div>
      <div class="card"><h3>${iconSvg('school')} Class suspension (for you)</h3><div id="susp"></div></div>
      <div class="card"><h3>${iconSvg('flood')} Flood risk (baha)</h3><div id="flmine"></div></div>
    </div>
    <h3 class="sec-h">${iconSvg('announcement')} Official announcements</h3>
    ${posts.length ? posts.map(a => `<article class="card post" id="post-${a.id}">${postHtml(a)}</article>`).join('')
      : emptyState('📭', 'No announcements yet', 'Official class suspension notices will appear here.')}`;
};

let replyTarget = null;
function commentHtml(a, c) {
  const comments = a.comments || [], replies = comments.filter(comment => comment.parentId === c.id);
  const mine = c.email === S.user, tools = (mine || isAdmin()) ? `<span class="c-tools">${mine ? `<a href="#" data-act="cm-edit" data-id="${esc(a.id)}" data-cid="${esc(c.id)}">Edit</a>` : ''}<a href="#" class="del" data-act="cm-delete" data-id="${esc(a.id)}" data-cid="${esc(c.id)}">Delete</a></span>` : '';
  const replyButton = isVerified() ? `<button class="sec sm comment-reply" data-act="cm-reply" data-id="${esc(a.id)}" data-cid="${esc(c.id)}">Reply</button>` : '';
  const isReplying = replyTarget && replyTarget.announcementId === a.id && replyTarget.commentId === c.id;
  const replyComposer = isReplying
    ? `<div class="cin reply-composer"><input id="ci-${esc(a.id)}-${esc(c.id)}" data-enter="comment" data-id="${esc(a.id)}" data-parent="${esc(c.id)}" maxlength="300" placeholder="Reply to ${esc(c.name)}...">
        <button data-act="comment" data-id="${esc(a.id)}" data-parent="${esc(c.id)}">Reply</button>
        <button class="sec sm" data-act="cm-reply-cancel" data-id="${esc(a.id)}">Cancel</button></div>`
    : '';
  return `<div class="comment-thread"><div class="c"><span class="av">${esc((c.name || '?')[0].toUpperCase())}</span><div class="comment-main">
      <div class="comment-meta"><b>${esc(c.name)}</b><span class="mu">${esc(c.role)} · ${esc(fmt(c.at))}${c.editedAt ? ' · edited' : ''}</span></div>
      <div class="comment-text">${esc(c.text)}</div><div class="comment-actions">${tools}${replyButton}</div>
    </div></div>${replyComposer}${replies.map(reply => commentHtml(a, reply)).join('')}</div>`;
}
function postHtml(a) {
  const reacts = a.reacts || {}, mine = reacts[S.user], comments = a.comments || [];
  const count = k => Object.values(reacts).filter(x => x === k).length;
  const tools = canManageAnnouncement(a) ? `<span class="post-tools"><button class="sec sm" data-act="ann-edit" data-id="${a.id}">✏️ Edit</button><button class="sec sm danger-t" data-act="ann-delete" data-id="${a.id}">🗑️ Delete</button></span>` : '';
  const notice = a.type === 'notice';
  const status = notice ? '<span class="pill blue">ANNOUNCEMENT</span>' : a.active ? '<span class="pill red">ACTIVE</span>' : '<span class="pill off">LIFTED</span>';
  return `<div class="post-head"><div class="post-title-row"><b>${esc(a.title)}</b>${status}</div>${tools}</div>
    <div class="post-meta mu"><span>${notice ? '📢 Announcement' : '📢 Official'} · ${esc(a.by)}</span><span>${esc(fmt(a.at) || a.time || '')}${a.editedAt ? ' · edited' : ''}</span></div>
    <div class="post-body"><div class="post-audience"><b>Affected:</b> ${esc(a.scope)}${a.active && !affects(a) ? ' <span class="mu">(not for your level)</span>' : ''}</div>
      <div class="post-message"><b>${notice ? 'Message' : 'Reason'}</b><p>${esc(a.reason)}</p></div></div>
    <div class="rbar">${REACTS.map(([k, e, l]) => `<button class="rbtn ${mine === k ? 'on' : ''}" data-act="react" data-id="${a.id}" data-v="${k}" title="${l}">${e} ${count(k) || ''}</button>`).join('')}
      <span class="mu">${Object.keys(reacts).length} reaction(s) · ${comments.length} comment(s)</span></div>
    <div class="cm">${comments.length ? comments.filter(c => !c.parentId).map(c => commentHtml(a, c)).join('') : '<div class="mu">No comments yet. Be the first to comment.</div>'}</div>
    <div class="cin"><input id="ci-${a.id}" data-enter="comment" data-id="${a.id}" maxlength="300" placeholder="Write a comment..."><button data-act="comment" data-id="${a.id}">Post</button></div>`;
}
function refreshPost(id) {   // redraw one post only, so half-typed comments in other posts are kept
  const el = $('post-' + id), a = Anns.get(id); if (!el || !a) return render();
  const old = $('ci-' + id), draft = old ? old.value : '';
  el.innerHTML = postHtml(a);
  const input = $('ci-' + id); if (input) input.value = draft;
}
function requireVerified() {
  if (isVerified()) return true;
  toast('Your account must be verified by the School Administrator before you can react or comment.', 'err');
  return false;
}

ACTIONS['refresh-weather'] = () => { startWeather(); toast('Refreshing the weather...'); };
ACTIONS.react = d => {
  if (!requireVerified()) return;
  const r = Anns.react(d.id, S.user, d.v); if (r.ok) refreshPost(d.id); else toast(r.error, 'err');
};
ACTIONS.comment = d => {   // CREATE a comment
  if (!requireVerified()) return;
  const parentId = d.parent || null, input = $(parentId ? `ci-${d.id}-${parentId}` : 'ci-' + d.id);
  const r = Anns.addComment(d.id, me(), input ? input.value : '', parentId);
  if (!r.ok) { toast(r.error, 'err'); return; }
  if (input) input.value = '';
  replyTarget = null;
  refreshPost(d.id); toast('Comment posted.');
};
ACTIONS['cm-reply'] = d => {
  if (!requireVerified()) return;
  const announcement = Anns.get(d.id);
  if (!announcement || !(announcement.comments || []).some(comment => comment.id === d.cid)) {
    toast('That comment no longer exists.', 'err'); return;
  }
  replyTarget = { announcementId: d.id, commentId: d.cid };
  refreshPost(d.id);
  const input = $(`ci-${d.id}-${d.cid}`); if (input) input.focus();
};
ACTIONS['cm-reply-cancel'] = d => {
  replyTarget = null;
  refreshPost(d.id);
};
ACTIONS['cm-edit'] = d => {   // UPDATE your own comment
  const a = Anns.get(d.id), c = a && (a.comments || []).find(x => x.id === d.cid); if (!c) return;
  openModal('Edit your comment', `<div class="f"><label for="cm_text">Your comment</label><textarea id="cm_text" rows="3" maxlength="300">${esc(c.text)}</textarea></div>`, () => {
    const r = Anns.editComment(d.id, d.cid, S.user, val('cm_text')); if (!r.ok) return r.error;
    refreshPost(d.id); toast('Comment updated.'); return '';
  });
};
ACTIONS['cm-delete'] = d => {   // DELETE a comment (the author or the administrator)
  confirmBox('Delete this comment?', 'This cannot be undone.', () => {
    const r = Anns.removeComment(d.id, d.cid, S.user, isAdmin());
    if (r.ok) { refreshPost(d.id); toast('Comment deleted.'); } else toast(r.error, 'err');
  });
};


/* ==========================================================================
   WEATHER page - active-location API weather and manual fallback
   ========================================================================== */

VIEWS.weather = () => `${pageHead('weather', 'Weather', 'Live weather and forecasts for the selected municipality.')}
    ${heroHtml()}

    <div class="card section"><h3>📍 Weather location</h3>
      <div><b>${esc(place().name)}, ${esc(place().province)}</b></div>
      <p class="mu">Weather and flood readings use the administrator-selected municipality's coordinates. Change the active location in Admin → Locations. Google supplies the current temperature when configured, rounded to whole °C; Open-Meteo supplies rainfall and hourly forecasts.</p>
    </div>
    ${isAdmin() ? manualCard() : ''}`;

const manualCard = () => `<div class="card section"><h3>🛡️ Admin: manual weather station</h3>
  <p class="mu">Use this when the internet is down, or when you have readings from your own thermometer or rain gauge. Everyone sees these values until you switch back to automatic weather.</p>
  <div class="fgrid">${field('m_temp', 'Temperature (°C)', 'type="number" step="0.1" placeholder="e.g. 29.5"')}${field('m_hum', 'Humidity (%)', 'type="number" placeholder="e.g. 80"')}
    ${field('m_wind', 'Wind speed (km/h)', 'type="number" placeholder="e.g. 12"')}${field('m_rain', 'Rainfall (mm/hr)', 'type="number" step="0.1" placeholder="e.g. 0"')}
    ${pick('m_cond', 'Sky condition', [['0', 'Sunny'], ['2', 'Partly cloudy'], ['3', 'Cloudy'], ['63', 'Rainy'], ['95', 'Thunderstorm']])}</div>
  <div class="err" id="mMsg" role="alert"></div>
  <div class="row"><button data-act="manual-apply">Apply manual weather</button><button class="sec" data-act="manual-auto">Back to automatic weather</button></div></div>`;

ACTIONS['manual-apply'] = () => {   // administrator only
  const r = applyManual({ temp: val('m_temp') === '' ? NaN : +val('m_temp'), hum: val('m_hum') === '' ? NaN : +val('m_hum'), wind: +val('m_wind') || 0, rain: +val('m_rain') || 0, code: +val('m_cond'), at: Date.now() });
  const el = $('mMsg'); if (el) el.textContent = r.ok ? '' : r.error;
  if (r.ok) toast('Manual weather applied.');
};
ACTIONS['manual-auto'] = () => { const r = applyManual(null); if (r.ok) toast('Back to automatic weather.'); else toast(r.error, 'err'); };

// ---------- administrator location and barangay CRUD ----------
let managedLocationId = null;
const locationFields = location => `<div class="fgrid">
  ${field('loc_name', 'Municipality / city', 'maxlength="80"', location.name)}
  ${field('loc_province', 'Province / region', 'maxlength="80"', location.province)}
  ${field('loc_lat', 'Latitude', 'type="number" step="any" min="-90" max="90"', location.lat)}
  ${field('loc_lon', 'Longitude', 'type="number" step="any" min="-180" max="180"', location.lon)}
</div>`;
const locationData = () => ({ name: val('loc_name'), province: val('loc_province'), lat: val('loc_lat'), lon: val('loc_lon') });

function refreshActiveLocation() {
  S.w.src = 'none';
  S.w.place = activeLocation().name;
  S.fx = { src: 'none', rain: { now: 0, past24: 0, next24: 0, max6: 0 }, river: null, updated: 0 };
  computeFlood();
  render();
  startWeather();
}

VIEWS.locations = () => {
  const locations = LocationStore.all(), active = activeLocation();
  const selected = locations.find(location => location.id === managedLocationId) || active;
  managedLocationId = selected.id;
  const locationRows = locations.map(location => `<tr><td><b>${esc(location.name)}</b><div class="mu">${esc(location.province)}</div></td>
    <td>${location.lat}, ${location.lon}</td><td>${location.barangays.length}</td><td>${location.id === active.id ? '<span class="pill green">Active</span>' : '<button class="sec sm" data-act="location-set-active" data-id="${esc(location.id)}">Set active</button>'}</td>
    <td class="nowrap"><button class="sec sm" data-act="location-edit" data-id="${esc(location.id)}">✏️ Edit</button>
      <button class="sec sm danger-t" data-act="location-delete" data-id="${esc(location.id)}">🗑️ Delete</button></td></tr>`).join('');
  const barangayRows = selected.barangays.map(barangay => `<tr><td>${esc(barangay.name)}</td><td>${esc(barangay.susceptibility)}</td>
    <td class="nowrap"><button class="sec sm" data-act="barangay-edit" data-id="${esc(selected.id)}" data-name="${esc(barangay.name)}">✏️ Edit</button>
    <button class="sec sm danger-t" data-act="barangay-delete" data-id="${esc(selected.id)}" data-name="${esc(barangay.name)}">🗑️ Delete</button></td></tr>`).join('');
  return `${pageHead('location', 'Locations', 'Manage municipalities, their barangays, and the active location used for weather and flood monitoring.', '<button data-act="location-new">➕ Add location</button>')}
    <div class="card section"><h3>Active location</h3>
      ${pick('location_active', 'Weather and flood monitor', locations.map(location => [location.id, `${location.name}, ${location.province}`]), active.id, 'data-chg="location-active"')}
      <p class="mu">Switching the active location refreshes weather and flood inputs for the selected municipality.</p></div>
    <div class="card section"><h3>Municipalities / cities</h3>
      <div class="table"><table><thead><tr><th>Location</th><th>Center coordinates</th><th>Barangays</th><th>Active selection</th><th></th></tr></thead>
      <tbody>${locationRows}</tbody></table></div></div>
    <div class="card section"><h3>Manage barangays</h3>
      ${pick('location_manage', 'Location', locations.map(location => [location.id, `${location.name}, ${location.province}`]), selected.id, 'data-chg="location-manage"')}
      <div class="row">${field('barangay_name', 'Barangay name', 'maxlength="80" placeholder="Barangay name"')}
        ${pick('barangay_susc', 'Flood susceptibility', Object.keys(SUSC), 'Moderate')}
        <button data-act="barangay-new" data-id="${esc(selected.id)}">Add barangay</button></div>
      <div class="table"><table><thead><tr><th>Barangay</th><th>Susceptibility</th><th>Actions</th></tr></thead>
      <tbody>${barangayRows || '<tr><td colspan="3" class="mu">No barangays added yet.</td></tr>'}</tbody></table></div>
      <p class="mu">A location cannot be deleted while it is active or has users or flood reports. A barangay cannot be deleted while profiles or reports refer to it.</p></div>
    <div class="card section"><b>Coordinate limitation</b><p class="mu">Weather and flood APIs use the municipality-center coordinates above. They do not use separate coordinates per barangay, so local risk differences are estimated from susceptibility ratings and reports.</p></div>`;
};

ACTIONS['location-active'] = (d, el) => {
  const result = LocationStore.setActive(el.value);
  if (!result.ok) { toast(result.error, 'err'); return; }
  managedLocationId = el.value;
  refreshActiveLocation();
};
ACTIONS['location-manage'] = (d, el) => { managedLocationId = el.value; render(); };
ACTIONS['location-new'] = () => openModal('Add location', locationFields({}), () => {
  const result = LocationStore.create(locationData());
  if (!result.ok) return result.error;
  managedLocationId = result.item.id;
  render(); toast('Location added. Add its barangays and verify its coordinates.');
  return '';
});
ACTIONS['location-edit'] = d => {
  const location = LocationStore.get(d.id); if (!location) return toast('That location no longer exists.', 'err');
  openModal('Edit location', locationFields(location), () => {
    const result = LocationStore.update(d.id, locationData());
    if (!result.ok) return result.error;
    render(); toast('Location updated.');
    if (activeLocation().id === d.id) refreshActiveLocation();
    return '';
  });
};
ACTIONS['location-set-active'] = d => {
  const result = LocationStore.setActive(d.id);
  if (!result.ok) { toast(result.error, 'err'); return; }
  managedLocationId = d.id; refreshActiveLocation(); toast('Active location changed.');
};
ACTIONS['location-delete'] = d => confirmBox('Delete this location?', 'This cannot be undone. The active location, locations with users, or locations with flood reports cannot be deleted.', () => {
  const result = LocationStore.remove(d.id);
  if (!result.ok) { toast(result.error, 'err'); return; }
  if (managedLocationId === d.id) managedLocationId = activeLocation().id;
  render(); toast('Location deleted.');
});
ACTIONS['barangay-new'] = d => {
  const result = LocationStore.createBarangay(d.id, val('barangay_name'), val('barangay_susc'));
  if (!result.ok) { toast(result.error, 'err'); return; }
  if (d.id === activeLocation().id) evalFlood();
  render(); toast('Barangay added.');
};
ACTIONS['barangay-edit'] = d => {
  const location = LocationStore.get(d.id), barangay = location && location.barangays.find(item => item.name === d.name);
  if (!barangay) return toast('That barangay no longer exists.', 'err');
  openModal('Edit barangay', `<div class="fgrid">${field('edit_barangay_name', 'Barangay name', 'maxlength="80"', barangay.name)}
    ${pick('edit_barangay_susc', 'Flood susceptibility', Object.keys(SUSC), barangay.susceptibility)}</div>`, () => {
    const result = LocationStore.updateBarangay(d.id, d.name, val('edit_barangay_name'), val('edit_barangay_susc'));
    if (!result.ok) return result.error;
    if (d.id === activeLocation().id) evalFlood();
    render(); toast('Barangay updated.');
    return '';
  });
};
ACTIONS['barangay-delete'] = d => confirmBox('Delete this barangay?', 'Profiles and flood reports must be moved or removed before this barangay can be deleted.', () => {
  const result = LocationStore.removeBarangay(d.id, d.name);
  if (!result.ok) { toast(result.error, 'err'); return; }
  if (d.id === activeLocation().id) evalFlood();
  render(); toast('Barangay deleted.');
});


/* ==========================================================================
   FLOOD MONITOR page - active-location barangays
   ========================================================================== */

VIEWS.flood = () => {
  computeFlood();
  const location = activeLocation(), barangays = barangayNames(location);
  const fx = S.fx, rn = fx.rain || {}, rv = fx.river, user = me(), mine = user.locationId === location.id ? user.barangay : null;
  const count = { red: 0, orange: 0, green: 0 };
  barangays.forEach(b => count[S.fl[b].level]++);
  const stations = S.stationApi.stations;
  const stationForBarangay = name => stations.find(item => stationBarangayKey(item.barangay) === stationBarangayKey(name));
  const tile = b => {
    const f = S.fl[b], station = stationForBarangay(b);
    const level = station && station.water_level_m != null ? Number(station.water_level_m) : null;
    return `<div class="card tile t-${f.level} ${b === mine ? 'mine' : ''}"><div><b>${esc(b)}</b>${b === mine ? ' <span class="mu">📍 your barangay</span>' : ''}</div>
      ${levelPill(f.level)}<div class="bar"><i style="width:${f.idx}%;background:${COL[f.level]}"></i></div>
      <div class="mu">Risk index ${f.idx}/100 · Susceptibility: ${esc(f.susc)}${f.depth ? `<br>Reported depth: ${esc(depthLabel(f.depth))}` : ''}</div>
      ${station ? `<div class="station-tile-reading"><b>Station water level:</b> ${level === null || !Number.isFinite(level) ? 'No reading' : `${level.toFixed(2)} m`} <span class="pill ${stationStatusClass(station.status)}">${esc(station.status || 'NO DATA')}</span></div>` : ''}</div>`;
  };
  const admin = isAdmin() ? `<h3 class="sec-h">🛡️ Admin: flood susceptibility of each barangay</h3>
    <div class="table card"><table><thead><tr><th>Barangay</th><th>Flood susceptibility</th><th>Risk now</th></tr></thead><tbody>
    ${barangays.map(b => `<tr><td>${esc(b)}</td><td><select data-chg="susc" data-b="${esc(b)}">${Object.keys(SUSC).map(x => `<option ${x === S.fl[b].susc ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td>${levelPill(S.fl[b].level)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="mu">Manage barangays in <a href="#" data-act="go" data-p="locations">Locations</a>. To record the flood depth officials actually see, open <a href="#" data-act="go" data-p="reports">Flood Reports</a>.</p>` : '';
  const stationPanel = location.id === 'mamburao' ? `<section class="card station-card">
      <div class="station-heading"><h3>📡 Per-barangay sensor stations</h3><span class="pill orange">PROTOTYPE DATA</span></div>
      <p class="mu">Each row is an independent Mamburao station. Water-level status is calculated from that station's saved reading; Open-Meteo rainfall is shown separately at its coordinates.</p>
      ${S.stationApi.authenticated
        ? `<div class="row station-admin-row"><span class="mu">PHP administrator session: ${esc(S.stationApi.username || 'signed in')}</span>
            <button data-act="station-new">➕ Add station</button>
            <form method="post" action="admin_logout.php" class="station-logout"><input type="hidden" name="csrf_token" value="${esc(S.stationApi.csrf)}"><button class="sec sm" type="submit">Sign out</button></form></div>`
        : '<p class="mu"><a href="admin_login.php">Administrator sign in</a> is required to add, edit, or delete stations. Anyone can view readings.</p>'}
      ${S.stationApi.status === 'loading' || S.stationApi.status === 'idle'
        ? '<p class="mu">Loading station records from PHP/MySQL...</p>'
        : S.stationApi.status === 'error'
          ? '<p class="mu" role="status">Station readings are currently unavailable.</p>'
          : `<div class="table card"><table><thead><tr><th>Barangay / sensor ID</th><th>Water level</th><th>Status</th><th>Rain now</th><th>Coordinates</th><th>Last updated</th>${S.stationApi.authenticated ? '<th>Actions</th>' : ''}</tr></thead>
            <tbody>${stationRows() || `<tr><td colspan="${S.stationApi.authenticated ? 7 : 6}" class="mu">No stations are configured yet.</td></tr>`}</tbody></table></div>`}
    </section>` : '';
  return `${pageHead('flood', `Flood Monitor: ${location.name}`, esc(`Estimated flood (baha) risk for ${location.name}, ${location.province}.`))}
    <div class="grid">
      <div class="card"><h3>Barangays at risk</h3>${barangays.length ? `<span class="pill red">${count.red} Danger</span> <span class="pill orange">${count.orange} Warning</span> <span class="pill green">${count.green} Low</span>` : '<div class="mu">Add barangays for this location in Admin → Locations.</div>'}</div>
      <div class="card"><h3>Rain now</h3><div class="big">${(+effectiveRain()).toFixed(1)} <small>mm/hr</small></div><div class="mu">Peak in the next 6 h: ${(+rn.max6 || 0).toFixed(1)} mm/hr</div></div>
      <div class="card"><h3>Rain: last 24 h / next 24 h</h3><div class="big">${(+rn.past24 || 0).toFixed(0)} / ${(+rn.next24 || 0).toFixed(0)} <small>mm</small></div></div>
      <div class="card"><h3>River flow (next 3 days)</h3>${rv && rv.ratio != null ? `<div class="big">${rv.ratio.toFixed(1)}× <small>average</small></div><div class="mu">Peak ${rv.peak} vs 30-day average ${rv.mean} m³/s</div>` : '<div class="mu">No river data for this location.</div>'}</div>
    </div>
    ${stationPanel}
    <p class="mu" id="fsrc"></p>
    <details class="how"><summary>ℹ️ How Hydro-Alert measures flood risk</summary>
      <p>Every 10 minutes Hydro-Alert reads live data from Open-Meteo Weather and Flood APIs at the mapped municipality-center coordinates for ${esc(location.name)} and scores three things from 0 to 100:</p>
      <ol><li><b>Rain intensity:</b> rain now, or the heaviest hour expected in the next 6 hours (30 mm/hr = 100).</li>
        <li><b>24-hour rain:</b> the larger of the rain in the last 24 hours and the rain expected in the next 24 hours (100 mm = 100).</li>
        <li><b>River rise:</b> forecast river flow in the next 3 days compared with the last 30 days' average (average = 0, 3 times the average = 100).</li></ol>
      <p><b>Hazard score</b> = 30% intensity + 40% 24-hour rain + 30% river rise. If river data is missing: 40% + 60%.</p>
      <p><b>Barangay risk</b> = hazard score × the barangay's flood susceptibility (Low ×0.8, Moderate ×1.0, High ×1.25). From 40 it is <b>Warning (Orange)</b>, from 70 it is <b>Danger (Red)</b>.</p>
      <p><b>Flood reports:</b> the administrator can record the flood depth barangay officials actually see. About 10 cm or more makes the barangay at least Warning, and 50 cm or more makes it Danger.</p>
      <p><b>Please note:</b> this is an estimate, not a measured water level. Hydro-Alert uses municipality-center coordinates, not separate coordinates for each barangay, so it cannot represent localized terrain or river conditions. Set susceptibility ratings using official local hazard maps, and follow advisories from the responsible disaster-management and weather authorities.</p></details>
    ${barangays.length ? `<div class="tiles">${barangays.map(tile).join('')}</div>` : emptyState('🏘️', 'No barangays configured', 'Add at least one barangay under Admin → Locations to monitor local risk.')} ${admin}`;
};

ACTIONS.susc = (d, el) => {   // UPDATE a barangay's flood susceptibility (administrator only)
  if (!isAdmin()) return;
  const r = setSusceptibility(d.b, el.value);
  if (r.ok) { toast(`${d.b}: susceptibility set to ${el.value}.`); render(); } else toast(r.error, 'err');
};
ACTIONS['station-new'] = () => {
  if (!S.stationApi.authenticated) { toast('Sign in through the PHP administrator page first.', 'err'); return; }
  openModal('Add barangay sensor station', stationForm(), async () => {
    const data = stationFormData(), error = validateStationForm(data);
    if (error) return error;
    await saveStation('POST', null, data);
    return '';
  }, 'Create station');
};
ACTIONS['station-edit'] = d => {
  if (!S.stationApi.authenticated) { toast('Sign in through the PHP administrator page first.', 'err'); return; }
  const station = S.stationApi.stations.find(item => String(item.id) === String(d.id));
  if (!station) { toast('That station no longer exists. Refresh and try again.', 'err'); return; }
  openModal('Edit barangay sensor station', stationForm(station), async () => {
    const data = stationFormData(), error = validateStationForm(data);
    if (error) return error;
    await saveStation('PUT', station.id, data);
    return '';
  }, 'Save changes');
};
ACTIONS['station-delete'] = d => {
  if (!S.stationApi.authenticated) { toast('Sign in through the PHP administrator page first.', 'err'); return; }
  const station = S.stationApi.stations.find(item => String(item.id) === String(d.id));
  if (!station) { toast('That station no longer exists. Refresh and try again.', 'err'); return; }
  confirmBox('Delete this station?', `${station.barangay} (${station.station_id}) and its saved water-level reading will be deleted.`, () => {
    stationRequest(`api/stations.php?id=${encodeURIComponent(station.id)}`, {
      method: 'DELETE', headers: { 'X-CSRF-Token': S.stationApi.csrf }
    }).then(async () => {
      await loadStationData(false);
      render();
      toast('Barangay station deleted.');
    }).catch(error => toast(error.message, 'err'));
  });
};


/* ==========================================================================
   ALERT CENTER, NOTIFICATIONS, HISTORY and MY PROFILE pages
   ========================================================================== */

// ---------- Alert Center ----------
VIEWS.alerts = () => {
  const card = (k, title, text) => `<div class="card" style="border-color:${S.w.level === k ? COL[k] : 'var(--bd)'}"><span class="pill ${k}">${title}</span><p class="mu">${text}</p>${S.w.level === k ? '<b>● Current status</b>' : ''}</div>`;
  const soundControls = isAdmin()
    ? `<label class="check"><input type="checkbox" data-chg="sound" ${S.sound ? 'checked' : ''}> Enable alarm sound</label>
      <div class="row"><button class="orange" data-act="test-orange">Test Orange alert</button><button class="red" data-act="test-red">Test Red alert</button><button class="sec" data-act="stop-alarm">Stop alarm</button></div>
      <p class="mu small">Only the School Administrator can change this setting or run alarm tests. Tests do not change the real alert level.</p>`
    : `<p class="mu">Alarm sound is ${S.sound ? 'enabled' : 'disabled'} by the School Administrator. Only the administrator can change or test it.</p>`;
  const sim = isAdmin() ? `<div class="card section"><h3>🛡️ Admin: rainfall simulator</h3>
      <p class="mu">Only administrators can use this. It overrides the live rainfall for everyone so you can test the alerts. The flood estimate uses it too (assuming the rain lasts 6 hours). Switch back to live weather when you are done.</p>
      <label for="sim">Simulated rainfall: <b id="simV"></b> mm/hr (Orange ≥ ${RAIN_ORANGE}, Red ≥ ${RAIN_RED})</label>
      <input type="range" id="sim" min="0" max="60" step="0.5" value="${S.sim !== null ? S.sim : S.w.rain}">
      <div class="row"><button data-act="sim-apply">Apply simulation</button><button class="sec" data-act="sim-off">Use live weather</button></div><div class="mu" id="simSt"></div></div>`
    : '<div class="card section"><h3>Rainfall simulator</h3><p class="mu" style="margin:0">🔒 Only the School Administrator can use the simulator. Everyone else sees live weather.</p></div>';
  return `${pageHead('alert', 'Alert Center', 'Alert level guidance and administrator-controlled alarm settings.')}
    <div class="grid">${card('green', 'Green: Normal', `Below ${RAIN_ORANGE} mm/hr. Normal classes.`)}${card('orange', 'Orange: Warning', `${RAIN_ORANGE}-${RAIN_RED - 0.1} mm/hr. Heavy rain. Be ready for suspension.`)}${card('red', 'Red: Critical Warning', `${RAIN_RED} mm/hr or more. Torrential rain. Stay home.`)}</div>
    <div class="card section"><h3>🔊 Alarm sound and full-screen alert</h3>${soundControls}</div>${sim}`;
};
BINDERS.alerts = () => {
  const slider = $('sim'); if (!slider) return;
  const show = () => { $('simV').textContent = (+slider.value).toFixed(1); };
  show(); slider.oninput = show;
};
ACTIONS.sound = (d, el) => {
  if (!isAdmin()) { el.checked = S.sound; toast('Only the School Administrator can change alarm settings.', 'err'); return; }
  S.sound = el.checked; sv('sound', S.sound);
  if (!S.sound) siren(false);
};
ACTIONS['test-orange'] = () => {
  if (!isAdmin()) { toast('Only the School Administrator can test the alarm.', 'err'); return; }
  showOverlay('orange', 'TEST: Orange Alert. Heavy rainfall warning.');
};
ACTIONS['test-red'] = () => {
  if (!isAdmin()) { toast('Only the School Administrator can test the alarm.', 'err'); return; }
  showOverlay('red', 'TEST: Red Alert. Critical rainfall. Stay indoors.');
};
ACTIONS['sim-apply'] = () => { const r = applySim(+val('sim')); if (r.ok) toast('Simulation applied.'); else toast(r.error, 'err'); };
ACTIONS['sim-off'] = () => { const r = applySim(null); if (r.ok) toast('Back to live weather.'); else toast(r.error, 'err'); };

// ---------- Notifications (read, delete one, clear all) ----------
VIEWS.notifications = () => {
  const list = Notifs.all();
  const actions = list.length ? '<button class="sec" data-act="notif-read">Mark all as read</button><button class="sec danger-t" data-act="notif-clear">Clear all</button>' : '';
  return `${pageHead('bell', 'Notifications', 'Alerts, flood warnings and official suspension notices sent to you.', actions)}
    ${list.length ? list.map(n => `<div class="item ${n.level || n.type} ${n.read ? '' : 'unread'}"><div class="item-row"><div>${esc(n.text)}<div class="mu">${esc(n.type.toUpperCase())} · ${esc(fmt(n.at) || n.time || '')}</div></div>
        <button class="x" data-act="notif-delete" data-id="${n.id}" title="Delete this notification" aria-label="Delete this notification">✕</button></div></div>`).join('')
      : emptyState('🎉', 'You are all caught up', 'New alerts and notices will appear here.')}`;
};
BINDERS.notifications = () => {
  const timer = setTimeout(() => { if (route() === 'notifications' && S.user) { Notifs.markAllRead(); sideHtml(); } }, 1500);
  if (timer && timer.unref) timer.unref();
};
ACTIONS['notif-read'] = () => { Notifs.markAllRead(); render(); toast('All notifications marked as read.'); };
ACTIONS['notif-delete'] = d => { Notifs.remove(d.id); render(); toast('Notification deleted.'); };
ACTIONS['notif-clear'] = () => confirmBox('Clear all notifications?', 'All notifications will be removed.', () => { Notifs.clear(); render(); toast('Notifications cleared.'); }, 'Clear all');

// ---------- History (read, delete one, clear all) ----------
let histFilter = 'all';
VIEWS.history = () => {
  const rows = Hist.all().filter(h => histFilter === 'all' || h.level === histFilter || h.type === histFilter);
  const opt = (v, t) => `<option value="${v}" ${histFilter === v ? 'selected' : ''}>${t}</option>`;
  return `${pageHead('history', 'History', 'A record of weather alerts, flood reports and announcements.', '<button class="sec danger-t" data-act="hist-clear">Clear history</button>')}
    <select data-chg="hist-filter" style="max-width:240px" aria-label="Filter the history">${opt('all', 'All records')}${opt('green', 'Green')}${opt('orange', 'Orange')}${opt('red', 'Red')}${opt('announcement', 'Announcements')}${opt('flood', 'Flood reports')}</select>
    <div class="table card"><table><thead><tr><th>Date &amp; time</th><th>Type</th><th>Level</th><th>Rain (mm/hr)</th><th>Details</th><th></th></tr></thead><tbody>
    ${rows.length ? rows.map(h => `<tr><td>${esc(fmt(h.at))}</td><td>${esc(h.type)}</td><td><span class="pill ${esc(h.level)}">${esc(h.level)}</span></td><td>${esc(h.rain)}</td><td>${esc(h.note)}</td>
        <td><button class="x" data-act="hist-delete" data-id="${h.id}" title="Delete this record" aria-label="Delete this record">✕</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="mu">No records yet. Alerts and announcements will be listed here.</td></tr>'}</tbody></table></div>`;
};
ACTIONS['hist-filter'] = (d, el) => { histFilter = el.value; render(); };
ACTIONS['hist-delete'] = d => { Hist.remove(d.id); render(); toast('Record deleted.'); };
ACTIONS['hist-clear'] = () => confirmBox('Clear the history?', 'All history records will be removed.', () => { Hist.clear(); render(); toast('History cleared.'); }, 'Clear history');

// ---------- My Profile (read, update, delete my account) ----------
function encodeProfilePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error('Choose a photo first.')); return; }
    if (!file.type || !file.type.startsWith('image/')) { reject(new Error('Choose an image file.')); return; }
    if (file.size > 10 * 1024 * 1024) { reject(new Error('Choose an image smaller than 10 MB.')); return; }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('The selected file is not a supported image.'));
      image.onload = () => {
        const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) { reject(new Error('Could not process the selected image.')); return; }
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => {
          if (!blob) { reject(new Error('Could not compress the selected image.')); return; }
          const output = new FileReader();
          output.onerror = () => reject(new Error('Could not prepare the selected image.'));
          output.onload = () => resolve(output.result);
          output.readAsDataURL(blob);
        }, 'image/jpeg', 0.82);
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

VIEWS.profile = () => {
  const u = me();
  const photo = u.avatar
    ? `<img src="${esc(u.avatar)}" alt="Profile picture of ${esc(u.name)}">`
    : `<span>${esc((u.name || '?')[0].toUpperCase())}</span>`;
  return `${pageHead('user', 'My Profile')}
    <div class="card section profile-photo-card"><div class="profile-photo-preview">${photo}</div><div class="profile-photo-content">
      <h3>Profile picture</h3><p class="mu">Choose or change your picture from your gallery or photos.</p>
      <label for="p_photo">Choose a photo</label><input id="p_photo" type="file" accept="image/*" data-chg="profile-photo">
      <p class="mu small">Images are resized for storage in this browser.</p></div></div>
    <div class="card section"><p>Verification status: ${statusPill(u.status)}${u.status === 'pending' ? ' <span class="mu">The administrator has not verified your account yet.</span>' : ''}</p>
      ${userForm('p', u, { roleLocked: true, levelLocked: isAdmin(), emailLocked: true, idLocked: true, allowAll: isAdmin(), pwLabel: 'New password (leave empty to keep your current one)' })}
      <div class="err" id="perr" role="alert"></div>
      <div class="row"><button data-act="profile-save">💾 Save changes</button><button class="sec danger-t" data-act="profile-delete">🗑️ Delete my account</button></div></div>`;
};
ACTIONS['profile-photo'] = async (d, el) => {
  try {
    const avatar = await encodeProfilePhoto(el.files && el.files[0]);
    const result = Users.updateAvatar(S.user, avatar);
    if (!result.ok) { toast(result.error, 'err'); return; }
    render(); toast('Profile picture updated.');
  } catch (error) {
    toast(error.message || 'Could not update the profile picture.', 'err');
  } finally {
    el.value = '';
  }
};
ACTIONS['profile-save'] = () => {
  const u = me(), f = readUserForm('p');
  const patch = { ...f, role: u.role, level: u.role === ADMIN ? 'All' : f.level, idno: u.idno };
  delete patch.email; delete patch.status; if (!patch.pw) delete patch.pw;
  const r = Users.update(S.user, patch, u.name), el = $('perr');
  if (!r.ok) { if (el) el.textContent = r.error; return; }
  if (el) el.textContent = ''; sideHtml(); toast('Profile saved.');
};
ACTIONS['profile-delete'] = () => confirmBox('Delete your account?', 'Your account, your reactions and your comments will be removed. This cannot be undone.', () => {
  const r = Users.remove(S.user);
  if (!r.ok) { toast(r.error, 'err'); return; }
  logout(); toast('Your account was deleted.');
}, 'Delete my account');


/* ==========================================================================
   ADMIN PAGES (School Administrator; Announcements also available to verified Teachers)
     Announcements - teacher-owned general notices and administrator-controlled suspensions
     Flood Reports - create, read, update, resolve, delete
     Users         - create, read, update (including password reset), verify, delete
   ========================================================================== */

// ======================= ANNOUNCEMENTS =======================
function announcementForm(a = {}, teacherPost = false) {
  const levels = a.levels || (teacherPost ? ['All'] : []);
  return `<div class="f"><label for="an_title">Announcement title</label><input id="an_title" value="${esc(a.title || '')}" placeholder="e.g. Class suspension due to heavy rainfall"></div>
    <div class="f"><label>${teacherPost ? 'Student / parent education levels' : 'Affected levels'}</label><div class="checks">${levelChecks(levels)}</div></div>
    <div class="f"><label for="an_details">${teacherPost ? 'Sections / extra details (optional)' : 'Affected sections / details (optional)'}</label><input id="an_details" value="${esc(a.details || '')}" placeholder="e.g. All sections, including evening classes"></div>
    <div class="f"><label for="an_reason">${teacherPost ? 'Announcement message' : 'Reason for the suspension'}</label><textarea id="an_reason" rows="3" placeholder="${teacherPost ? 'Write the information students and parents need to know' : 'Rainfall level and hazards'}">${esc(a.reason || '')}</textarea></div>`;
}
const annData = () => ({ title: val('an_title'), reason: val('an_reason'), details: val('an_details'), levels: readLevels() });

VIEWS.announcements = () => {
  const list = Anns.all(), teacher = !isAdmin();
  const description = teacher
    ? 'Create, edit, and delete your own general announcements for students and parents. School suspension status remains under administrator control.'
    : 'Create, edit, and delete announcements. Teachers manage their own general notices; only the administrator can activate or lift official suspensions. Everyone can read announcements on Home.';
  const actions = canPostAnnouncements() ? '<button data-act="ann-new">➕ New announcement</button>' : '';
  return `${pageHead('announcement', 'Announcements', description, actions)}
    ${list.length ? `<div class="announcement-list">${list.map(a => {
      const notice = a.type === 'notice';
      const status = notice ? '<span class="pill blue">ANNOUNCEMENT</span>' : a.active ? '<span class="pill red">ACTIVE</span>' : '<span class="pill off">LIFTED</span>';
      const tools = canManageAnnouncement(a) ? `<span class="post-tools"><button class="sec sm" data-act="ann-edit" data-id="${a.id}">✏️ Edit</button>
        ${isAdmin() && !notice ? `<button class="sec sm" data-act="ann-toggle" data-id="${a.id}" data-on="${a.active ? '0' : '1'}">${a.active ? '⏹ Lift suspension' : '▶ Make active'}</button>` : ''}
        <button class="sec sm danger-t" data-act="ann-delete" data-id="${a.id}">🗑️ Delete</button></span>` : '';
      return `<article class="card announcement-card ${notice ? 'general' : a.active ? 'suspension active' : 'suspension lifted'}">
        <div class="announcement-head"><div class="announcement-title-row"><h3 class="announcement-title">${esc(a.title)}</h3>${status}</div>${tools}</div>
        <div class="announcement-meta"><span><b>Posted by:</b> ${esc(a.by)}</span><span><b>Date:</b> ${esc(fmt(a.at) || a.time || '')}${a.editedAt ? ' · edited' : ''}</span>
          <span>${Object.keys(a.reacts || {}).length} reaction(s)</span><span>${(a.comments || []).length} comment(s)</span></div>
        <div class="announcement-details">
          <div class="announcement-detail"><b>${notice ? 'For' : 'Affected levels / sections'}</b><div>${esc(a.scope)}</div></div>
          <div class="announcement-detail announcement-message"><b>${notice ? 'Message' : 'Reason for suspension'}</b><div>${esc(a.reason)}</div></div>
        </div></article>`;
    }).join('')}</div>`
      : emptyState('📭', 'No announcements yet', teacher ? 'Use "New announcement" to share a message with students and parents.' : 'Press "New announcement" to post the first official notice.')}`;
};

ACTIONS['ann-new'] = () => {   // CREATE
  if (!canPostAnnouncements()) { toast('Only the School Administrator and verified teachers can post announcements.', 'err'); return; }
  const u = me(), teacherPost = u.role === 'Teacher';
  const lv = S.w.level, suggestion = !teacherPost && lv !== 'green'
    ? { title: `Class suspension due to ${lv === 'red' ? 'critical' : 'heavy'} rainfall`, reason: `${LBL[lv]} - rainfall at ${S.w.rain.toFixed(1)} mm/hr` }
    : {};
  openModal('New announcement', announcementForm(suggestion, teacherPost), () => {
    const r = Anns.create(annData(), `${u.name}, ${u.role}`, teacherPost ? 'notice' : 'suspension', teacherPost ? S.user : ''); if (!r.ok) return r.error;
    if (teacherPost) notify('announcement', `${u.name} posted: ${r.item.title}. ${r.item.reason}`, '');
    else notify('suspension', `OFFICIAL: ${r.item.title}. Affected: ${r.item.scope}. Reason: ${r.item.reason}`, '');
    record('announcement', S.w.level, `${r.item.title} (${u.role})`);
    render(); toast('Announcement posted.'); return '';
  }, 'Post announcement');
};
ACTIONS['ann-edit'] = d => {   // UPDATE
  const a = Anns.get(d.id);
  if (!a || !canManageAnnouncement(a)) { toast(a ? 'You can only manage your own general announcements.' : 'That announcement no longer exists.', 'err'); return; }
  openModal('Edit announcement', announcementForm(a, a.type === 'notice'), () => {
    const r = Anns.update(d.id, annData()); if (!r.ok) return r.error;
    render(); toast('Announcement updated.'); return '';
  });
};
ACTIONS['ann-toggle'] = d => {   // UPDATE the status: lift or make active again
  const on = d.on === '1', r = Anns.setActive(d.id, on); if (!r.ok) { toast(r.error, 'err'); return; }
  notify('suspension', on ? `OFFICIAL: ${r.item.title} is active again.` : 'OFFICIAL: Suspension has been lifted. Classes resume as scheduled.', '');
  record('announcement', S.w.level, on ? `${r.item.title} (activated)` : 'Suspension lifted');
  render(); toast(on ? 'Announcement is active.' : 'Suspension lifted.');
};
ACTIONS['ann-delete'] = d => {
  const a = Anns.get(d.id);
  if (!a || !canManageAnnouncement(a)) { toast(a ? 'You can only manage your own general announcements.' : 'That announcement no longer exists.', 'err'); return; }
  confirmBox('Delete this announcement?', 'The announcement, its reactions and its comments will be removed.', () => {   // DELETE
    const r = Anns.remove(d.id); if (r.ok) { render(); toast('Announcement deleted.'); } else toast(r.error, 'err');
  });
};

// ======================= FLOOD REPORTS =======================
function reportForm(r = {}) {
  const location = LocationStore.get(r.locationId || activeLocation().id) || activeLocation();
  return `${pick('rp_location', 'Municipality / city', LocationStore.all().map(item => [item.id, `${item.name}, ${item.province}`]), location.id, 'data-chg="report-location-change"')}
    ${pick('rp_b', 'Barangay', barangayNames(location), r.barangay || barangayNames(location)[0])}${pick('rp_d', 'Flood depth seen', DEPTHS.map(([l, cm]) => [cm, l]), r.depth ?? 0)}
    <div class="f"><label for="rp_n">Note (optional)</label><input id="rp_n" value="${esc(r.note || '')}" maxlength="200" placeholder="e.g. Road near the river is flooded"></div>`;
}
const reportData = () => ({ locationId: val('rp_location'), barangay: val('rp_b'), depth: val('rp_d'), note: val('rp_n') });

ACTIONS['report-location-change'] = (d, el) => {
  const location = LocationStore.get(el.value), barangay = $('rp_b');
  if (!location || !barangay) return;
  const options = barangayNames(location);
  barangay.innerHTML = options.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
  barangay.value = options[0] || '';
};

VIEWS.reports = () => {
  const list = Reports.all().slice().sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
  const activeCount = list.filter(report => report.status === 'active').length;
  const resolvedCount = list.length - activeCount;
  return `${pageHead('report', 'Flood Reports', 'Administrators can create, edit, and delete reports, or resolve and reopen them. Active reports show the flood depth barangay officials actually see and may raise that barangay\'s risk estimate.', '<button data-act="rp-new">➕ New report</button>')}
    <div class="report-summary"><span class="pill orange">${activeCount} active</span><span class="pill off">${resolvedCount} resolved</span><span class="mu">Newest reports appear first.</span></div>
    <div class="table card report-table-wrap"><table class="report-table"><colgroup><col class="report-col-date"><col class="report-col-location"><col class="report-col-depth"><col class="report-col-note"><col class="report-col-status"><col class="report-col-author"><col class="report-col-actions"></colgroup>
      <thead><tr><th>Date &amp; time</th><th>Municipality / barangay</th><th>Flood depth</th><th>Observation note</th><th>Status</th><th>Reported by</th><th>Actions</th></tr></thead><tbody>
      ${list.length ? list.map(r => `<tr><td class="report-date">${esc(fmt(r.at))}</td>
          <td class="report-location"><b>${esc(LocationStore.get(r.locationId)?.name || 'Unknown')}</b><span>${esc(r.barangay)}</span></td>
          <td class="report-depth">${esc(depthLabel(r.depth))}</td><td class="report-note">${esc(r.note || 'No note provided')}</td>
          <td>${r.status === 'active' ? '<span class="pill orange">Active</span>' : '<span class="pill off">Resolved</span>'}</td><td>${esc(r.by)}</td>
          <td><div class="report-actions"><button class="sec sm" data-act="rp-edit" data-id="${r.id}" title="Edit report">✏️ Edit</button>
            <button class="sec sm" data-act="rp-status" data-id="${r.id}" data-s="${r.status === 'active' ? 'resolved' : 'active'}">${r.status === 'active' ? '✔ Resolve' : '↺ Reopen'}</button>
            <button class="sec sm danger-t" data-act="rp-delete" data-id="${r.id}" title="Delete report">🗑️ Delete</button></div></td></tr>`).join('')
        : '<tr><td colspan="7" class="mu">No flood reports yet. Press "New report" to add one.</td></tr>'}</tbody></table></div>`;
};
ACTIONS['rp-new'] = () => openModal('New flood report', reportForm({ locationId: activeLocation().id, barangay: barangayNames()[0] }), () => {   // CREATE
  const r = Reports.create(reportData(), me().name); if (!r.ok) return r.error;
  evalFlood(); render(); toast('Flood report saved.'); return '';
}, 'Save report');
ACTIONS['rp-edit'] = d => {   // UPDATE
  const r0 = Reports.get(d.id); if (!r0) return;
  openModal('Edit flood report', reportForm(r0), () => {
    const r = Reports.update(d.id, reportData()); if (!r.ok) return r.error;
    evalFlood(); render(); toast('Flood report updated.'); return '';
  });
};
ACTIONS['rp-status'] = d => { const r = Reports.setStatus(d.id, d.s); if (r.ok) { evalFlood(); render(); toast(d.s === 'resolved' ? 'Report marked as resolved.' : 'Report reopened.'); } else toast(r.error, 'err'); };
ACTIONS['rp-delete'] = d => confirmBox('Delete this flood report?', 'This cannot be undone.', () => {   // DELETE
  const r = Reports.remove(d.id); if (r.ok) { evalFlood(); render(); toast('Flood report deleted.'); } else toast(r.error, 'err');
});

// ======================= USERS =======================
let viewUser = null;
function infoGrid(u, email) {
  const rows = [['Full name', u.name], ['Age', u.age], ['Sex', u.sex], ['Contact number', u.contact], ['Email', email],
    ['Municipality / city', LocationStore.get(u.locationId)?.name], ['Barangay', u.barangay], ['Address', u.address],
    ['Role', u.role], ['Education level', u.level === 'All' ? 'All levels' : u.level], ['Section / grade', u.section], ['School / organization', u.org], ['ID number', u.idno],
    ['Emergency contact', [u.emName, u.emContact].filter(Boolean).join(' · ')], ['Registered', fmt(u.registeredAt)], ['Status', u.status + (u.verifiedBy ? ' (by ' + u.verifiedBy + ')' : '')]];
  return `<div class="kv">${rows.map(([k, v]) => `<div><span class="mu">${k}</span><br><b>${esc(v || '-')}</b></div>`).join('')}</div>`;
}
function userButtons(email, u) {
  return (u.status !== 'verified' ? `<button class="green sm" data-act="user-verify" data-email="${esc(email)}" data-s="verified">✔ Approve</button>` : '')
    + (u.status !== 'rejected' ? `<button class="red sm" data-act="user-verify" data-email="${esc(email)}" data-s="rejected">${u.status === 'verified' ? 'Revoke access' : '✖ Reject'}</button>` : '');
}

VIEWS.users = () => {
  const list = Users.list(), act = ld('act', {}), stats = ld('stats', {}), logins = ld('logins', []);
  const online = e => Date.now() - (act[e] || 0) < 20000, pending = list.filter(u => u.status === 'pending'), today = new Date().toDateString();
  const detail = viewUser && Users.get(viewUser) ? `<div class="card section" style="border-color:var(--acc)"><h3>Personal information: ${esc(Users.get(viewUser).name)}</h3>${infoGrid(Users.get(viewUser), viewUser)}
      <div class="row">${userButtons(viewUser, Users.get(viewUser))}<button class="sec sm" data-act="user-close">Close</button></div></div>` : '';
  return `${pageHead('users', 'Users', 'Add, view, edit, verify or delete accounts. Personal information is private to you and each account owner.', '<button data-act="user-new">➕ Add user</button>')}
    <div class="grid"><div class="card"><h3>Registered users</h3><div class="big">${list.length}</div></div><div class="card"><h3>Waiting for verification</h3><div class="big">${pending.length}</div></div>
      <div class="card"><h3>Online now</h3><div class="big">${list.filter(u => online(u.email)).length}</div></div>
      <div class="card"><h3>Logins today</h3><div class="big">${logins.filter(l => l.ev === 'login' && new Date(l.t).toDateString() === today).length}</div></div></div>
    <h3 class="sec-h">⏳ Verification requests (${pending.length})</h3>
    ${pending.length ? pending.map(u => `<div class="card item-card">${infoGrid(u, u.email)}<div class="row">${userButtons(u.email, u)}</div></div>`).join('') : '<p class="mu">No accounts are waiting for verification.</p>'}
    ${detail}
    <h3 class="sec-h">All accounts</h3>
    <div class="table card"><table><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Barangay</th><th>Status</th><th>Last login</th><th>Logins</th><th></th></tr></thead><tbody>
    ${list.map(u => { const s = stats[u.email]; return `<tr><td>${esc(u.name)}</td><td>${esc(u.role)}</td><td>${esc(u.email)}</td><td>${esc(u.barangay || '-')}</td>
        <td>${statusPill(u.status)} ${online(u.email) ? '<span class="pill green">Online</span>' : ''}</td><td>${s ? esc(fmt(s.last)) : 'Never'}</td><td>${s ? s.count : 0}</td>
        <td class="nowrap"><button class="sec sm" data-act="user-view" data-email="${esc(u.email)}">View</button> <button class="sec sm" data-act="user-edit" data-email="${esc(u.email)}">✏️ Edit</button> <button class="sec sm danger-t" data-act="user-delete" data-email="${esc(u.email)}">🗑️</button></td></tr>`; }).join('')}</tbody></table></div>
    <h3 class="sec-h">Login activity (latest 50)</h3>
    <div class="table card"><table><thead><tr><th>Date &amp; time</th><th>Name</th><th>Role</th><th>Email</th><th>Event</th></tr></thead><tbody>
    ${logins.length ? logins.slice(0, 50).map(l => `<tr><td>${esc(fmt(l.t))}</td><td>${esc(l.name)}</td><td>${esc(l.role)}</td><td>${esc(l.email)}</td><td>${l.ev === 'login' ? '<span class="pill green">Logged in</span>' : '<span class="pill off">Logged out</span>'}</td></tr>`).join('')
      : '<tr><td colspan="5" class="mu">No logins recorded yet.</td></tr>'}</tbody></table></div>`;
};

ACTIONS['user-view'] = d => { viewUser = d.email; render(); };
ACTIONS['user-close'] = () => { viewUser = null; render(); };
ACTIONS['user-verify'] = d => {   // UPDATE the verification status
  const r = Users.update(d.email, { status: d.s }, me().name);
  if (r.ok) { render(); toast(d.s === 'verified' ? 'Account approved.' : d.s === 'rejected' ? 'Account rejected.' : 'Status updated.'); } else toast(r.error, 'err');
};
ACTIONS['user-new'] = () => openModal('Add a user', userForm('u', { role: 'Student', status: 'verified' }, { roles: ALL_ROLES, allowAll: true, status: true }), () => {   // CREATE
  const f = readUserForm('u'), r = Users.create({ ...f, status: f.status || 'verified' }); if (!r.ok) return r.error;
  render(); toast('User added.'); return '';
}, 'Add user');
ACTIONS['user-edit'] = d => {   // UPDATE (including a password reset)
  const u = Users.get(d.email); if (!u) return;
  openModal('Edit user', userForm('u', { ...u, email: d.email }, { roles: ALL_ROLES, allowAll: true, status: true, emailLocked: true, pwLabel: 'New password (leave empty to keep the old one)' }), () => {
    const f = readUserForm('u'); delete f.email; if (!f.pw) delete f.pw;
    const r = Users.update(d.email, f, me().name); if (!r.ok) return r.error;
    render(); toast('User updated.'); return '';
  });
};
ACTIONS['user-delete'] = d => {   // DELETE
  if (d.email === S.user) { toast('Use "My Profile" to delete your own account.', 'err'); return; }
  confirmBox('Delete this user?', 'The account, its reactions and its comments will be removed. This cannot be undone.', () => {
    const r = Users.remove(d.email); if (r.ok) { if (viewUser === d.email) viewUser = null; render(); toast('User deleted.'); } else toast(r.error, 'err');
  });
};

// ======================= SAFETY =======================
// Admin-only controls are enforced here, not just by hiding their buttons.
['ann-toggle', 'rp-new', 'rp-edit', 'rp-status', 'rp-delete',
 'user-view', 'user-close', 'user-verify', 'user-new', 'user-edit', 'user-delete',
 'location-new', 'location-edit', 'location-set-active', 'location-delete', 'location-active', 'location-manage',
 'barangay-new', 'barangay-edit', 'barangay-delete'].forEach(name => {
  const action = ACTIONS[name];
  ACTIONS[name] = (d, el, e) => {
    if (!isAdmin()) { toast('Only the School Administrator can do this.', 'err'); return; }
    action(d, el, e);
  };
});


/* ==========================================================================
   STARTUP - connect clicks, typing and timers, then draw the first screen
   ========================================================================== */

// One click handler for the whole app: any element with data-act="name" runs ACTIONS[name].
function onClick(e) {
  const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'modal-back' && e.target !== el) return;
  const fn = ACTIONS[el.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(el.dataset, el, e);
}
// Dropdowns and checkboxes with data-chg="name", and Enter in boxes with data-enter="name".
function onChange(e) {
  const el = e.target; if (!el || !el.dataset || !el.dataset.chg) return;
  const fn = ACTIONS[el.dataset.chg]; if (fn) fn(el.dataset, el, e);
}
function onKey(e) {
  const el = e.target; if (e.key !== 'Enter' || !el || !el.dataset || !el.dataset.enter) return;
  const fn = ACTIONS[el.dataset.enter]; if (fn) fn(el.dataset, el, e);
}
['app', 'side', 'modal', 'ov'].forEach(id => { $(id).onclick = onClick; });
['app', 'modal'].forEach(id => { $(id).onchange = onChange; $(id).onkeydown = onKey; });
$('mb').onclick = () => document.body.classList.toggle('menu');
$('scrim').onclick = () => document.body.classList.remove('menu');
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('click', () => { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); });

const FLOOD_SYNC_KEYS = new Set(['ha_locations', 'ha_reports', 'ha_fx', 'ha_sim', 'ha_manual', 'ha_w']);
window.addEventListener('storage', e => {
  if (!S.user) return;
  if (e.key === 'ha_activeLocationId') { startWeather(); return; }
  if (e.key === 'ha_sound') {
    S.sound = ld('sound', true);
    if (!S.sound) siren(false);
    if (route() === 'alerts') render();
    return;
  }
  if (!FLOOD_SYNC_KEYS.has(e.key)) return;
  if (e.key === 'ha_fx') S.fx = ld('fx', S.fx);
  if (e.key === 'ha_sim') S.sim = ld('sim', null);
  if (e.key === 'ha_manual') S.manual = ld('manual', null);
  if (e.key === 'ha_w') S.w = ld('w', S.w);
  evalFlood();
});

// Timers
setInterval(() => {   // every 3 seconds: stay "online", refresh numbers, keep the Users page fresh
  if (!S.user) return;
  beat(); paint();
  if (route() === 'users' && !typing() && !modalSave) render();
}, 3000);
setInterval(() => {
  if (!S.user) return;
  startWeather();
  if (route() === 'flood') loadStationData();
}, 10 * 60 * 1000);   // automatic weather + flood update every 10 minutes
setInterval(() => {
  if (S.user && route() === 'flood') loadStationData(true, false);
}, 30 * 1000);   // refresh shared station records while the Flood Monitor is open

// Go!
beat();
render();
if (S.user) startWeather();
