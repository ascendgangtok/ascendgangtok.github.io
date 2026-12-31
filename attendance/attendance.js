/*
  Ascend Coaching Institute — Website-Managed Attendance, Marks & Admin Portal
  ----------------------------------------------------------------------------
  - Parent / Student View: https://ascendgangtok.com/attendance (or ?code=...)
  - Teacher Quick-Mark:    https://ascendgangtok.com/attendance/?mode=teacher (or ?mode=teacher&code=...)
  - Admin Login:           https://ascendgangtok.com/attendance/?mode=admin
    (Manage student names by Class & Batch, codes, WhatsApp links, holidays,
    and test marks 100% directly on the website — zero spreadsheet work!)
*/
(() => {
  'use strict';

  const GAS_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,160})\/exec$/;
  const SYNC_ID_RE = /^[A-Za-z0-9_-]{20,160}$/;
  const STORAGE_API_OVERRIDE = 'ascend_att_api_url_override';
  const STORAGE_PARENT_CODE = 'ascend_att_parent_code';
  const STORAGE_STUDENT_DEVICE = 'ascend_att_student_device_v1';
  const STORAGE_STUDENT_PHONE = 'ascend_att_student_phone_v1';
  const STORAGE_LOCAL_NOTES = 'ascend_att_student_notes_v1';
  const STORAGE_MY_ASCEND_PROGRESS = 'ascend_my_progress_v1';
  const STORAGE_TEACHER_PIN = 'ascend_att_teacher_pin';
  const STORAGE_ADMIN_PIN = 'ascend_att_admin_pin';
  const STORAGE_CEO_VAULT = 'ascend_att_ceo_vault_v1';
  const STORAGE_CEO_PIN = 'ascend_att_ceo_pin_v1';
  const STORAGE_LAST_SEL = 'ascend_att_last_selection';
  const STORAGE_DEMO_DB = 'ascend_att_local_preview_db_v7';
  const STORAGE_TEACHERS_LOCAL = 'ascend_att_teachers_local_v2';
  const TIMEOUT_MS = 25000;

  const cfg = window.ASCEND_ATTENDANCE_CONFIG || {};
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const testHook = isLocal && window.__ATTENDANCE_TEST__ ? window.__ATTENDANCE_TEST__ : null;

  if (location.protocol === 'http:' && !isLocal) {
    location.replace('https://' + location.host + location.pathname + location.search);
    return;
  }

  function resolveEndpoint() {
    if (testHook && testHook.url) return testHook.url;
    const fromCfg = String(cfg.ATTENDANCE_API_URL || '').trim();
    if (GAS_URL_RE.test(fromCfg)) return fromCfg;
    try {
      const fromStore = String(localStorage.getItem(STORAGE_API_OVERRIDE) || '').trim();
      if (GAS_URL_RE.test(fromStore)) return fromStore;
    } catch (e) {}
    return '';
  }

  function hasLiveEndpoint() {
    return Boolean(testHook) || GAS_URL_RE.test(resolveEndpoint());
  }

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  };

  const params = new URLSearchParams(location.search);
  const reqMode = (params.get('mode') || '').toLowerCase();
  let authRole = (reqMode === 'ceo' || reqMode === 'director')
    ? 'ceo'
    : (reqMode === 'admin' ? 'admin' : (reqMode === 'teacher' ? 'teacher' : 'parent'));
  const urlCode = (params.get('code') || '').trim();
  const urlStudentInvite = (params.get('s') || '').trim();
  const urlSync = (params.get('sync') || '').trim();
  if (urlSync && SYNC_ID_RE.test(urlSync) && authRole !== 'admin' && authRole !== 'ceo' && !GAS_URL_RE.test(String(cfg.ATTENDANCE_API_URL || '').trim())) {
    try {
      localStorage.setItem(STORAGE_API_OVERRIDE, 'https://script.google.com/macros/s/' + urlSync + '/exec');
    } catch (e) {}
  }
  if (urlCode || urlStudentInvite || urlSync) {
    params.delete('code');
    params.delete('s');
    params.delete('sync');
    const cleanQ = params.toString();
    history.replaceState(null, '', location.pathname + (cleanQ ? '?' + cleanQ : ''));
  }

  let demoMode = false;
  let activeCode = '';
  let activeCeoPin = '';
  let activeDeviceToken = '';
  let activeStudentSessionCreds = null;
  let cachedServerStatus = null;
  let unlockedRole = ''; // 'student' | 'parent' | 'teacher' | 'admin' | 'ceo'

  function isCeoUnlocked() {
    return unlockedRole === 'ceo';
  }

  // Pure-JS FIPS 180-4 SHA-256 + Encrypted Local CEO Device Vault (Zero Code.gs Edit Needed!)
  function sha256Hex(asciiStr) {
    const utf8 = unescape(encodeURIComponent(String(asciiStr || '')));
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const l = utf8.length;
    const bitLenHi = Math.floor((l * 8) / 0x100000000);
    const bitLenLo = (l * 8) >>> 0;
    const words = [];
    for (let i = 0; i < l; i++) {
      words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
    }
    words[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    const totalWords = (((l + 8) >> 6) + 1) << 4;
    for (let i = 0; i < totalWords; i++) {
      if (words[i] === undefined) words[i] = 0;
    }
    words[totalWords - 2] = bitLenHi;
    words[totalWords - 1] = bitLenLo;
    const W = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < totalWords; i += 16) {
      for (let t = 0; t < 16; t++) W[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(v => ('00000000' + (v >>> 0).toString(16)).slice(-8)).join('');
  }

  function randomHex8() {
    const arr = new Uint8Array(4);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 4; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, b => ('0' + b.toString(16)).slice(-2)).join('');
  }

  function isCeoCloudMarker(str) {
    return /^CEO1\.[0-9a-f]{8}\.[0-9a-f]{32}$/i.test(String(str || '').trim());
  }

  function makeCeoCloudMarker(ceoPin, saltHex) {
    const s = String(saltHex || randomHex8()).toLowerCase().slice(0, 8);
    const h = sha256Hex('ASCEND_CEO_V1|' + s + '|' + String(ceoPin || '').trim()).slice(0, 32);
    return 'CEO1.' + s + '.' + h;
  }

  function verifyCeoCloudMarker(ceoPin, marker) {
    const raw = String(marker || '').trim();
    if (!isCeoCloudMarker(raw)) return false;
    const parts = raw.split('.');
    const expected = makeCeoCloudMarker(ceoPin, parts[1]).toLowerCase();
    const actual = raw.toLowerCase();
    if (expected.length !== actual.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
    return diff === 0;
  }

  function xorBytesWithPinStream(bytes, salt, ceoPin) {
    const out = new Array(bytes.length);
    let streamBytes = [];
    let block = 0;
    for (let i = 0; i < bytes.length; i++) {
      if (i % 32 === 0) {
        const hex = sha256Hex('ASCEND_VAULT_STREAM|' + salt + '|' + ceoPin + '|' + block++);
        streamBytes = [];
        for (let j = 0; j < 64; j += 2) streamBytes.push(parseInt(hex.slice(j, j + 2), 16));
      }
      out[i] = bytes[i] ^ streamBytes[i % 32];
    }
    return out;
  }

  function saveCeoLocalVault(ceoPin, adminPin) {
    try {
      const cleanCeo = String(ceoPin || '').trim();
      const cleanAdm = String(adminPin || '').trim();
      if (!cleanCeo || !cleanAdm) return;
      const salt = randomHex8();
      const utf8 = unescape(encodeURIComponent(cleanAdm));
      const plain = Array.from(utf8, ch => ch.charCodeAt(0) & 0xff);
      const enc = xorBytesWithPinStream(plain, salt, cleanCeo);
      const ct = enc.map(b => ('0' + b.toString(16)).slice(-2)).join('');
      const mac = sha256Hex('ASCEND_VAULT_MAC|' + salt + '|' + cleanCeo + '|' + cleanAdm).slice(0, 24);
      localStorage.setItem(STORAGE_CEO_VAULT, JSON.stringify({v: 1, salt, ct, mac}));
    } catch (e) {}
  }

  function readCeoLocalVault(ceoPin) {
    try {
      const cleanCeo = String(ceoPin || '').trim();
      if (!cleanCeo) return null;
      const raw = localStorage.getItem(STORAGE_CEO_VAULT);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.salt || !obj.ct || !obj.mac || obj.ct.length % 2 !== 0) return null;
      const enc = [];
      for (let i = 0; i < obj.ct.length; i += 2) enc.push(parseInt(obj.ct.slice(i, i + 2), 16));
      const dec = xorBytesWithPinStream(enc, obj.salt, cleanCeo);
      const utf8 = dec.map(b => String.fromCharCode(b)).join('');
      const candidateAdm = decodeURIComponent(escape(utf8));
      const expectedMac = sha256Hex('ASCEND_VAULT_MAC|' + obj.salt + '|' + cleanCeo + '|' + candidateAdm).slice(0, 24);
      return expectedMac === obj.mac ? candidateAdm : null;
    } catch (e) {
      return null;
    }
  }
  let activeScreen = 'parent'; // 'parent' | 'teacher' | 'admin'
  let portalData = null;

  // Admin state — Students & Batches is Tab #1 by default!
  let admTab = 'students';
  let admProgFilter = 'ALL';
  let admClass = '';
  let admRosterScope = 'batch'; // 'batch' | 'all'
  let admRosterQuery = '';
  let editingStudentId = '';
  let focusPhonesOnOpenId = '';
  let admTchrFilterId = 'ALL';
  let admTchrMonth = '';
  let admCodeManuallyEdited = false;
  let admStuAccessBatch = 'ALL';
  let admStuAccessQuery = '';
  let admFbFilter = 'all'; // 'all' | 'unread' | 'replied'
  let admFbQuery = '';
  let admReplyOpenId = '';

  // Parent state
  let pTab = 'attendance';
  let pClass = '';
  let pSubject = '__ALL__';
  let pStudentId = '';
  let pProfileSub = '__ALL__';
  let pOnlyAbsent = false;
  let pShowAllDates = false;
  let pSearch = '';
  let pFbCategory = 'Feedback';
  let pFbSender = 'Parent';
  let pFbDraftByStu = Object.create(null);
  let pFocusSubByStu = Object.create(null);
  let pPinnedRevKeyByStu = Object.create(null);
  let pChartSubByStu = Object.create(null);
  let pChartPointByStu = Object.create(null);
  let pLibSubByStu = Object.create(null);
  let pLibFilterByStu = Object.create(null);
  let pLibShowAllByStu = Object.create(null);

  function getStudentFbDraft(stuId) {
    return String(pFbDraftByStu[stuId || '_'] || '');
  }
  function setStudentFbDraft(stuId, val) {
    pFbDraftByStu[stuId || '_'] = String(val || '');
  }

  // Admin Marks Editor state
  const admMkState = {
    contextKey: '',
    mode: 'edit',
    selectedKey: '',
    originalTestName: '',
    originalTeacherId: '',
    dirty: false,
    showRemarks: false,
    mergeOpen: false
  };

  // Teacher state
  let tTab = 'attendance'; // 'attendance' | 'marks' | 'students' | 'mylog'
  let tDate = '';
  let tClass = '';
  let tSubject = '';
  let tAbsentSet = new Set();
  let tSkippedSet = new Set();
  let tHasSavedRecord = false;
  let tAttDirty = false;
  const tMkState = {
    contextKey: '',
    mode: 'edit',
    selectedKey: '',
    originalTestName: '',
    originalTeacherId: '',
    dirty: false,
    showRemarks: false,
    mergeOpen: false
  };
  let busy = false;

  const yearEl = $('attYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Show / Hide button for code & student PIN inputs
  $('attTogglePwBtn').addEventListener('click', () => {
    const inp = $('attCodeInput');
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    $('attTogglePwBtn').textContent = isPw ? 'Hide' : 'Show';
  });

  if ($('attToggleStuPinBtn')) {
    $('attToggleStuPinBtn').addEventListener('click', () => {
      const inp = $('attStudentPinInput');
      const isPw = inp.type === 'password';
      inp.type = isPw ? 'text' : 'password';
      $('attToggleStuPinBtn').textContent = isPw ? 'Hide' : 'Show';
    });
  }

  if ($('attToggleCeoPinBtn')) {
    $('attToggleCeoPinBtn').addEventListener('click', () => {
      const inp = $('attCeoPinInput');
      const isPw = inp.type === 'password';
      inp.type = isPw ? 'text' : 'password';
      $('attToggleCeoPinBtn').textContent = isPw ? 'Hide' : 'Show';
    });
  }

  function normalizeIndianPhone(raw) {
    let digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    else if (digits.length === 11 && digits.indexOf('0') === 0) digits = digits.slice(1);
    if (/^[6-9]\d{9}$/.test(digits)) return digits;
    if (digits.length >= 8 && digits.length <= 15) return digits;
    return '';
  }

  function parsePhoneList(raw) {
    const arr = Array.isArray(raw) ? raw : String(raw || '').split(/[,;\n/|]+/);
    const out = [];
    arr.forEach(item => {
      const norm = normalizeIndianPhone(item);
      if (norm && out.indexOf(norm) === -1) out.push(norm);
    });
    return out.slice(0, 6);
  }

  function formatPhoneDisplay(p) {
    const s = String(p || '').trim();
    if (/^\d{10}$/.test(s)) return s.slice(0, 5) + ' ' + s.slice(5);
    return s;
  }

  function updateAskPinWhatsappHref() {
    const lnk = $('attAskPinWhatsappLink');
    if (!lnk) return;
    const norm = normalizeIndianPhone($('attPhoneInput') ? $('attPhoneInput').value : '');
    const msg = norm
      ? ('Hello Ascend Coaching Institute, please share my 4-digit Student Portal PIN for registered mobile number ' + norm + '.')
      : 'Hello Ascend Coaching Institute, please share my 4-digit Student Portal PIN.';
    lnk.href = 'https://wa.me/917797898999?text=' + encodeURIComponent(msg);
  }

  if ($('attPhoneInput')) {
    try {
      const savedPh = localStorage.getItem(STORAGE_STUDENT_PHONE) || '';
      if (savedPh) $('attPhoneInput').value = formatPhoneDisplay(savedPh);
    } catch (e) {}
    updateAskPinWhatsappHref();
    $('attPhoneInput').addEventListener('input', updateAskPinWhatsappHref);
  }

  function cleanStudentName(raw) {
    return String(raw || '')
      .replace(/[\x00-\x1f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:\d+[\.\)\-:]\s*|[-•*]\s*)/, '')
      .trim();
  }

  function splitClassBatch(fullName) {
    const s = String(fullName || '').trim();
    if (s.indexOf('·') !== -1) {
      const parts = s.split('·').map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        if (/^regular$/i.test(parts[0])) return {classGroup: parts.slice(1).join(' · '), batchName: 'Regular Batch'};
        return {classGroup: parts[0], batchName: parts.slice(1).join(' · ')};
      }
    }
    return {classGroup: s, batchName: ''};
  }

  function composeClassLabel(classGroup, batchName, fallback) {
    const cg = String(classGroup || '').trim();
    const bn = String(batchName || '').trim();
    if (cg && bn) return cg + ' · ' + bn;
    if (cg) return cg;
    return String(fallback || '').trim();
  }

  // -------------------------------------------------------------------------
  // Faculty Directory & Subject-Teacher Helpers (No Designations — Clean Name, Qualification in Brackets, Subject)
  // -------------------------------------------------------------------------
  const DEFAULT_TEACHERS = [
    {
      id: 'T01',
      name: 'Dr. Panjo Lepcha',
      qualification: 'M.Sc., Ph.D.',
      subjectsText: 'Chemistry & Biology',
      assignments: [
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Science', detail: 'Chemistry & Biology'},
        {classMatch: 'CBSE Class 12 Science · Winter Crash Course', subject: 'Chemistry'}
      ]
    },
    {
      id: 'T02',
      name: 'Mr. Mani K. Chettri',
      qualification: 'M.Sc., Ph.D. Scholar',
      subjectsText: 'Physics',
      assignments: [
        {classMatch: 'CBSE Class 12 Science · Winter Crash Course', subject: 'Physics'}
      ]
    },
    {
      id: 'T03',
      name: 'Mr. Vivek',
      qualification: 'M.Sc., Ph.D. Scholar',
      subjectsText: 'Mathematics',
      assignments: [
        {classMatch: 'CBSE Class 12 Science · Winter Crash Course', subject: 'Mathematics'}
      ]
    },
    {
      id: 'T04',
      name: 'Mr. Darpan Dahal',
      qualification: 'M.Sc.',
      subjectsText: 'Mathematics & Physics',
      assignments: [
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Mathematics'},
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Science', detail: 'Physics'}
      ]
    },
    {
      id: 'T05',
      name: 'Ms. Khushi Gurung',
      qualification: 'M.Sc.',
      subjectsText: 'Mathematics & Nepali',
      assignments: [
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Mathematics'},
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Nepali'}
      ]
    },
    {
      id: 'T06',
      name: 'Ms. Akriti Sharma',
      qualification: 'M.Sc. Botany, B.Ed.',
      subjectsText: 'Biology',
      assignments: [
        {classMatch: 'CBSE Class 12 Science · Winter Crash Course', subject: 'Biology'}
      ]
    },
    {
      id: 'T07',
      name: 'Ms. Munumit Lepcha',
      qualification: 'M.A. Geography, B.Ed.',
      subjectsText: 'Geography & Economics',
      assignments: [
        {classMatch: 'CBSE Class 12 Humanities · Winter Crash Course', subject: 'Geography'},
        {classMatch: 'CBSE Class 12 Humanities · Winter Crash Course', subject: 'Economics'}
      ]
    },
    {
      id: 'T08',
      name: 'Ms. Pem Deeki Sherpa',
      qualification: 'M.A. History, B.Ed.',
      subjectsText: 'History',
      assignments: [
        {classMatch: 'CBSE Class 12 Humanities · Winter Crash Course', subject: 'History'}
      ]
    },
    {
      id: 'T09',
      name: 'Mr. Mangal Tshering Lepcha',
      qualification: 'M.A. Political Science, B.Ed.',
      subjectsText: 'Political Science',
      assignments: [
        {classMatch: 'CBSE Class 12 Humanities · Winter Crash Course', subject: 'Political Science'}
      ]
    },
    {
      id: 'T10',
      name: 'Ms. Mingsang',
      qualification: 'B.A., B.Ed.',
      subjectsText: 'Social Science (SST)',
      assignments: [
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Social Science (SST)'}
      ]
    }
  ];

  const DAILY_ATT_SUBJECT = 'Daily Attendance';
  const ONE_TO_ONE_CLASS_NAME = 'One-to-One Tuition · 1-to-1 Course';
  const UNASSIGNED_CLASS_NAME = 'Unassigned Students · Pending Assignment';
  const UNIFIED_ICSE10_1TO1_NAME = 'ICSE Class 10 · One-to-One Tuition';
  const JENIFER_LEGACY_1TO1_NAME = 'Jenifer ICSE 10 · 1-to-1 Course';
  const ICSE10_WCC_LEGACY_NAME = 'ICSE Class 10 · Winter Crash Course';

  function isDailyOnlySubjectName(sub) {
    return /^daily(\s+attendance)?$/i.test(String(sub || '').trim());
  }

  function isUnassignedPoolBatch(cObj) {
    if (!cObj) return false;
    return Boolean(cObj.unassignedPool === true || cObj.name === UNASSIGNED_CLASS_NAME || /^unassigned\b/i.test(String(cObj.name || '').trim()));
  }

  function isDailyOnlyBatch(cObj) {
    if (!cObj) return false;
    const subs = cObj.allSubjects && cObj.allSubjects.length ? cObj.allSubjects : (cObj.subjects || []);
    return subs.length === 1 && isDailyOnlySubjectName(subs[0]);
  }

  function isStudentPendingAssignment(stu, cls) {
    if (isUnassignedPoolBatch(cls)) return true;
    if (isDailyOnlyBatch(cls) && (!stu || !Array.isArray(stu.studentTeachers) || stu.studentTeachers.length === 0)) return true;
    return false;
  }

  function resolveProgrammeForClass(fullName, batchName) {
    const combined = String(fullName || '') + ' ' + String(batchName || '');
    if (/one-to-one|1-to-1|unassigned/i.test(combined)) return 'One-to-One';
    if (/crash/i.test(combined)) return 'Crash Course';
    return 'Regular';
  }

  function formatStudentSubjectsLabel(stu, cls) {
    if (isUnassignedPoolBatch(cls)) return 'Unassigned (Holding Pool)';
    if (isDailyOnlyBatch(cls)) return 'Daily Attendance (1-to-1)';
    const subs = stu && Array.isArray(stu.subjects) ? stu.subjects : [];
    if (subs.length === 1 && isDailyOnlySubjectName(subs[0])) return 'Daily Attendance (1-to-1)';
    return subs.join(', ');
  }

  function studentContextTagText(stu) {
    if (!stu) return '';
    const subInfo = String(stu.myAssignedSubjects || stu.optedSubjects || '').trim();
    const grd = String(stu.gradeLabel || '').trim();
    return [grd, subInfo].filter(Boolean).join(' · ');
  }

  function formatTeacherLogSubject(row) {
    if (!row) return '—';
    if (row.subjectDetail) return '1-to-1: ' + row.subjectDetail;
    if (isDailyOnlySubjectName(row.subject)) return 'Daily Attendance (1-to-1)';
    return row.subject || '—';
  }

  function suggestSevenCharTeacherCode(rawName, assignments, existingTeachers, currentId) {
    const clean = String(rawName || '')
      .replace(/^(?:dr|mr|ms|mrs|miss|prof|shri|smt)\.?\s+/i, '')
      .replace(/[^A-Za-z\s]/g, ' ')
      .trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    let initials = 'TC';
    if (parts.length >= 2) {
      initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    } else if (parts.length === 1 && parts[0].length >= 2) {
      initials = parts[0].slice(0, 2).toUpperCase();
    } else if (parts.length === 1) {
      initials = (parts[0][0] + 'T').toUpperCase();
    }

    let numPart = '';
    const assigns = Array.isArray(assignments) ? assignments : [];
    for (let i = 0; i < assigns.length; i++) {
      const m = String(assigns[i].classMatch || '').match(/\b(12|11|10|9|8|7|6)\b/);
      if (m) {
        numPart = m[1].length === 1 ? ('0' + m[1]) : m[1];
        break;
      }
    }

    const taken = new Set(
      (existingTeachers || [])
        .filter(t => t.id !== currentId && t.code)
        .map(t => String(t.code).toUpperCase())
    );

    if (numPart) {
      const candidate = initials + numPart + 'WCC';
      if (!taken.has(candidate)) return candidate;
    }
    for (let n = 1; n <= 99; n++) {
      const candidate = initials + String(n).padStart(2, '0') + 'WCC';
      if (!taken.has(candidate)) return candidate;
    }
    return initials + '99WCC';
  }

  function cloneDefaultTeachers() {
    return JSON.parse(JSON.stringify(DEFAULT_TEACHERS));
  }

  function loadLocalTeachers() {
    try {
      const raw = localStorage.getItem(STORAGE_TEACHERS_LOCAL);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return cloneDefaultTeachers();
  }

  function saveLocalTeachers(list) {
    try { localStorage.setItem(STORAGE_TEACHERS_LOCAL, JSON.stringify(list)); } catch (e) {}
  }

  function getTeachers() {
    if (portalData && Array.isArray(portalData.teachers) && portalData.teachers.length) {
      return portalData.teachers;
    }
    return loadLocalTeachers();
  }

  function normalizeHonorific(nameStr) {
    return String(nameStr || '').trim()
      .replace(/^MS\.?\s+/i, 'Ms. ')
      .replace(/^MR\.?\s+/i, 'Mr. ')
      .replace(/^MRS\.?\s+/i, 'Mrs. ')
      .replace(/^DR\.?\s+/i, 'Dr. ');
  }

  function cleanQualification(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    // Strip outer wrapping parentheses only when balanced around the whole string
    if (s.startsWith('(') && s.endsWith(')')) {
      let depth = 0, wrapsAll = true;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '(') depth++;
        else if (s[i] === ')') depth--;
        if (depth === 0 && i < s.length - 1) { wrapsAll = false; break; }
      }
      if (wrapsAll && depth === 0) s = s.slice(1, -1).trim();
    }
    // Flatten inner parentheses like "MA (History)" or unclosed "MA (History" cleanly to "MA, History"
    s = s.replace(/\s*\(\s*([^()]+?)\s*\)?/g, ', $1').replace(/[()]/g, '').replace(/^,\s*|\s*,\s*$/g, '').replace(/\s*,\s*,+/g, ', ').trim();
    return s;
  }

  function formatTeacherLabel(t) {
    if (!t) return '';
    const nm = normalizeHonorific(t.name);
    const ql = cleanQualification(t.qualification);
    return ql ? (nm + ' (' + ql + ')') : nm;
  }

  function makeTeacherDom(t) {
    const span = el('span');
    span.append(el('span', 'att-tchr-name', normalizeHonorific(t.name)));
    const ql = cleanQualification(t.qualification);
    if (ql) {
      span.append(document.createTextNode(' '), el('span', 'att-tchr-qual', '(' + ql + ')'));
    }
    return span;
  }

  function matchesClassTarget(classMatch, cObj) {
    if (!classMatch || !cObj) return false;
    const cm = String(classMatch).trim().toLowerCase();
    const full = String(cObj.name || '').trim().toLowerCase();
    const cg = String(cObj.classGroup || splitClassBatch(cObj.name).classGroup || '').trim().toLowerCase();
    return cm === full || cm === cg;
  }

  function teachersForClassSubject(cObj, subject) {
    if (!cObj || !subject) return [];
    const subLower = String(subject).trim().toLowerCase();
    const out = [];
    getTeachers().forEach(t => {
      const hit = (t.assignments || []).find(a =>
        matchesClassTarget(a.classMatch, cObj) &&
        String(a.subject || '').trim().toLowerCase() === subLower
      );
      if (hit) out.push({teacher: t, detail: hit.detail || ''});
    });
    return out;
  }

  function renderFacultyStrip(box, cObj, onlySubject, withManageLink) {
    if (!box) return;
    box.replaceChildren();
    if (!cObj || isDailyOnlyBatch(cObj)) { box.hidden = true; return; }
    const subjects = onlySubject && onlySubject !== '__ALL__'
      ? [onlySubject]
      : (cObj.subjects && cObj.subjects.length ? cObj.subjects : (cObj.allSubjects || []));

    const chips = [];
    subjects.forEach(sub => {
      const matched = teachersForClassSubject(cObj, sub);
      if (!matched.length) return;
      const chip = el('span', 'att-faculty-chip');
      chip.append(el('b', '', sub + ':'));
      matched.forEach((m, i) => {
        if (i > 0) chip.append(document.createTextNode(' · '));
        chip.append(makeTeacherDom(m.teacher));
      });
      chips.push(chip);
    });

    if (!chips.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.append(el('span', 'att-faculty-strip-label', onlySubject && onlySubject !== '__ALL__' ? 'Subject Teacher:' : 'Subject Teachers:'));
    chips.forEach(ch => box.append(ch));
    if (withManageLink) {
      const btn = el('button', 'att-link-btn', 'Manage Teachers →');
      btn.type = 'button';
      btn.style.marginLeft = 'auto';
      btn.addEventListener('click', () => {
        admTab = 'teachers';
        renderAdminView();
      });
      box.append(btn);
    }
  }

  // -------------------------------------------------------------------------
  // Built-in Local Browser Preview Engine (single-device preview)
  // -------------------------------------------------------------------------
  function defaultDemoDb() {
    return {
      sessionLabel: '2026–27',
      adminPin: '9999',
      parentCode: 'WCC2627',
      teacherPin: 'WCC202627',
      nextSeq: 0,
      classes: [
        {name: 'CBSE Class 10 · Winter Crash Course', classGroup: 'CBSE Class 10', batchName: 'Winter Crash Course', subjects: ['Mathematics', 'Science', 'Social Science (SST)', 'English', 'Nepali', 'Hindi'], programme: 'Crash Course', startDate: '', endDate: ''},
        {name: 'CBSE Class 12 Science · Winter Crash Course', classGroup: 'CBSE Class 12 Science', batchName: 'Winter Crash Course', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'], programme: 'Crash Course', startDate: '', endDate: ''},
        {name: 'CBSE Class 12 Humanities · Winter Crash Course', classGroup: 'CBSE Class 12 Humanities', batchName: 'Winter Crash Course', subjects: ['History', 'Geography', 'Political Science', 'Economics', 'Sociology'], programme: 'Crash Course', startDate: '', endDate: ''},
        {name: ONE_TO_ONE_CLASS_NAME, classGroup: 'One-to-One Tuition', batchName: '1-to-1 Course', subjects: ['Daily Attendance'], programme: 'One-to-One', startDate: '', endDate: ''},
        {name: UNASSIGNED_CLASS_NAME, classGroup: 'Unassigned Students', batchName: 'Pending Assignment', subjects: ['Daily Attendance'], programme: 'One-to-One', unassignedPool: true, startDate: '', endDate: ''},
        {name: 'ICSE Class 10 · Winter Crash Course', classGroup: 'ICSE Class 10', batchName: 'Winter Crash Course', subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer', 'Geography', 'History', 'Hindi'], programme: 'Crash Course', startDate: '', endDate: ''},
        {name: 'NEET · Course 2027', classGroup: 'NEET', batchName: 'Course 2027', subjects: ['Physics', 'Chemistry', 'Biology'], programme: 'Regular', startDate: '', endDate: ''},
        {name: 'CBSE Class 8 · Regular Batch', classGroup: 'CBSE Class 8', batchName: 'Regular Batch', subjects: ['Mathematics', 'Science', 'Social Science', 'English'], programme: 'Regular', startDate: '', endDate: ''},
        {name: 'CBSE Class 9 · Regular Batch', classGroup: 'CBSE Class 9', batchName: 'Regular Batch', subjects: ['Mathematics', 'Science', 'Social Science', 'English'], programme: 'Regular', startDate: '', endDate: ''},
        {name: 'CBSE Class 10 · Regular Batch', classGroup: 'CBSE Class 10', batchName: 'Regular Batch', subjects: ['Mathematics', 'Science', 'Social Science (SST)', 'English'], programme: 'Regular', startDate: '', endDate: ''},
        {name: 'CBSE Class 11 Science · Regular Batch', classGroup: 'CBSE Class 11 Science', batchName: 'Regular Batch', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'], programme: 'Regular', startDate: '', endDate: ''},
        {name: 'CBSE Class 12 Science · Regular Batch', classGroup: 'CBSE Class 12 Science', batchName: 'Regular Batch', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'], programme: 'Regular', startDate: '', endDate: ''}
      ],
      teachers: cloneDefaultTeachers().map((t, idx) => ({
        ...t,
        code: suggestSevenCharTeacherCode(t.name, t.assignments, [], '') || ('TC' + String(idx + 1).padStart(2, '0') + 'WCC')
      })),
      students: [],
      teacherAttendance: [],
      holidays: [
        {date: '2026-12-25', name: 'Christmas', appliesTo: 'ALL'},
        {date: '2027-01-01', name: "New Year's Day", appliesTo: 'ALL'},
        {date: '2027-01-15', name: 'Maghe Sankranti', appliesTo: 'ALL'},
        {date: '2027-01-26', name: 'Republic Day', appliesTo: 'ALL'},
        {date: '2027-02-07', name: 'Losar / Sonam Lhochhar', appliesTo: 'ALL'},
        {date: '2027-03-26', name: 'Good Friday', appliesTo: 'ALL'},
        {date: '2027-04-15', name: 'Ram Navami', appliesTo: 'ALL'},
        {date: '2027-08-15', name: 'Independence Day', appliesTo: 'ALL'},
        {date: '2027-08-25', name: 'Janmashtami', appliesTo: 'ALL'},
        {date: '2027-10-06', name: 'Dasain', appliesTo: 'ALL'},
        {date: '2027-10-29', name: 'Diwali (Tihar)', appliesTo: 'ALL'},
        {date: '2027-12-25', name: 'Christmas', appliesTo: 'ALL'}
      ],
      records: [],
      marks: []
    };
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(STORAGE_DEMO_DB);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const d = defaultDemoDb();
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(d));
    return d;
  }

  function saveDemoDb(db) {
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(db));
  }

  function sanitizeDemoStudentTeachers(rawList, teachersList) {
    if (!Array.isArray(rawList)) return [];
    const out = [];
    rawList.forEach(item => {
      if (!item || !item.teacherId) return;
      const tObj = (teachersList || []).find(t => t.id === item.teacherId);
      if (!tObj || out.some(x => x.teacherId === tObj.id)) return;
      out.push({
        teacherId: tObj.id,
        teacherName: tObj.name,
        subjects: String(item.subjects || '').trim()
      });
    });
    return out;
  }

  function buildDemoState(db, role) {
    const allClasses = db.classes.map(c => {
      const parsed = splitClassBatch(c.name);
      const unassignedPool = isUnassignedPoolBatch(c);
      if (unassignedPool && role !== 'admin') return null;
      const stu = db.students.filter(s => s.className === c.name).map(s => ({
        ...s,
        idNo: s.idNo || '',
        phones: Array.isArray(s.phones) ? s.phones : [],
        pin: s.pin || '4827',
        inviteToken: 'DEMO.' + s.id + '.' + (s.pin || '4827'),
        gradeLabel: s.gradeLabel || '',
        optedSubjects: s.optedSubjects || '',
        studentTeachers: Array.isArray(s.studentTeachers) ? s.studentTeachers : []
      }));
      const actSub = c.subjects.filter(sub => stu.some(s => s.subjects.indexOf(sub) !== -1));
      return {
        name: c.name,
        classGroup: c.classGroup || parsed.classGroup,
        batchName: c.batchName !== undefined ? c.batchName : parsed.batchName,
        programme: c.programme || resolveProgrammeForClass(c.name, parsed.batchName),
        unassignedPool: unassignedPool,
        startDate: c.startDate || '',
        endDate: c.endDate || '',
        allSubjects: c.subjects,
        subjects: role === 'admin' ? c.subjects : actSub,
        students: stu
      };
    }).filter(Boolean);
    const out = {
      ok: true,
      apiVersion: 7,
      parentAuthMode: 'phone_pin',
      role: role,
      sessionLabel: db.sessionLabel,
      today: localTodayIso(),
      classes: role === 'admin' ? allClasses : allClasses.filter(c => !c.unassignedPool && c.students.length && c.subjects.length),
      teachers: Array.isArray(db.teachers) && db.teachers.length ? db.teachers : cloneDefaultTeachers(),
      teacherAttendance: Array.isArray(db.teacherAttendance) ? db.teacherAttendance : [],
      holidays: db.holidays,
      records: db.records,
      marks: db.marks
    };
    if (role === 'admin') out.adminConfig = {parentCode: db.parentCode, teacherPin: db.teacherPin};
    return out;
  }

  function buildDemoStudentScopedState(db, matchedStudents, phoneUsed) {
    const allowedIds = new Set(matchedStudents.map(s => s.id));
    const allowedClasses = new Set(matchedStudents.map(s => s.className));
    const classes = db.classes
      .filter(c => allowedClasses.has(c.name) && !isUnassignedPoolBatch(c))
      .map(c => {
        const parsed = splitClassBatch(c.name);
        const myStu = matchedStudents.filter(s => s.className === c.name).map(s => ({
          id: s.id,
          idNo: s.idNo || '',
          name: s.name,
          subjects: s.subjects,
          gradeLabel: s.gradeLabel || '',
          optedSubjects: s.optedSubjects || '',
          studentTeachers: Array.isArray(s.studentTeachers) ? s.studentTeachers : []
        }));
        const actSub = c.subjects.filter(sub => myStu.some(s => s.subjects.indexOf(sub) !== -1));
        return {
          name: c.name,
          classGroup: c.classGroup || parsed.classGroup,
          batchName: c.batchName !== undefined ? c.batchName : parsed.batchName,
          programme: c.programme || resolveProgrammeForClass(c.name, parsed.batchName),
          unassignedPool: false,
          startDate: c.startDate || '',
          endDate: c.endDate || '',
          allSubjects: actSub,
          subjects: actSub,
          students: myStu
        };
      });
    return {
      ok: true,
      apiVersion: 7,
      parentAuthMode: 'phone_pin',
      role: 'student',
      openScreen: 'parent',
      scopedStudent: true,
      matchedPhone: phoneUsed || '',
      deviceToken: 'DEMODEV.' + matchedStudents[0].id + '.' + (phoneUsed || 'LINK') + '.' + (matchedStudents[0].pin || '4827'),
      sessionLabel: db.sessionLabel,
      today: localTodayIso(),
      classes: classes,
      teachers: Array.isArray(db.teachers) && db.teachers.length ? db.teachers : cloneDefaultTeachers(),
      holidays: db.holidays,
      records: (db.records || []).filter(r => allowedClasses.has(r.className)).map(r => ({
        ...r,
        absentIds: (r.absentIds || []).filter(id => allowedIds.has(id))
      })),
      marks: (db.marks || []).filter(m => allowedIds.has(m.studentId))
    };
  }

  function handleDemoRequest(payload) {
    const db = loadDemoDb();
    const act = payload.action;
    if (act === 'status') return {ok: true, initialized: true, apiVersion: 7, parentAuthMode: 'phone_pin'};
    if (act === 'parent_login') {
      const ph = normalizeIndianPhone(payload.phone);
      const pin = String(payload.pin || '').trim();
      const byPh = (db.students || []).filter(s => Array.isArray(s.phones) && s.phones.indexOf(ph) !== -1);
      if (!byPh.length) return {ok: false, message: 'This mobile number is not registered yet.'};
      const byPin = byPh.filter(s => String(s.pin || '4827') === pin);
      if (!byPin.length) return {ok: false, message: 'Incorrect 4-digit Student PIN.'};
      return buildDemoStudentScopedState(db, byPin, ph);
    }
    if (act === 'load' && (payload.deviceToken || payload.inviteToken)) {
      const tok = String(payload.inviteToken || payload.deviceToken || '').split('.');
      const stu = (db.students || []).find(s => s.id === tok[1]);
      if (!stu) return {ok: false, message: 'Session expired. Please sign in again.'};
      return buildDemoStudentScopedState(db, [stu], '');
    }
    if (act === 'load') return buildDemoState(db, payload.role || 'admin');
    if (act === 'update_codes') {
      db.parentCode = payload.parentCode;
      db.teacherPin = payload.teacherPin;
      if (payload.newAdminPin) db.adminPin = payload.newAdminPin;
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Access codes updated.';
      return r;
    }
    if (act === 'save_class') {
      const subs = String(payload.subjects || '').split(',').map(s => s.trim()).filter(Boolean);
      const fullName = composeClassLabel(payload.classGroup, payload.batchName, payload.className);
      if (!fullName || !subs.length) return {ok: false, message: 'Enter Class Name and at least one Subject.'};
      const prog = resolveProgrammeForClass(fullName, payload.batchName);
      let ex = payload.originalName ? db.classes.find(c => c.name.toLowerCase() === payload.originalName.toLowerCase()) : null;
      if (!ex) ex = db.classes.find(c => c.name.toLowerCase() === fullName.toLowerCase());
      if (ex) {
        const oldName = ex.name;
        ex.name = fullName;
        ex.classGroup = payload.classGroup || splitClassBatch(fullName).classGroup;
        ex.batchName = payload.batchName || splitClassBatch(fullName).batchName;
        ex.subjects = subs;
        ex.programme = prog;
        if (oldName !== fullName) {
          db.students.forEach(s => { if (s.className === oldName) s.className = fullName; });
          db.records.forEach(rc => { if (rc.className === oldName) rc.className = fullName; });
          db.marks.forEach(m => { if (m.className === oldName) m.className = fullName; });
        }
      } else {
        db.classes.push({
          name: fullName,
          classGroup: payload.classGroup || splitClassBatch(fullName).classGroup,
          batchName: payload.batchName || splitClassBatch(fullName).batchName,
          subjects: subs,
          programme: prog,
          startDate: '',
          endDate: ''
        });
      }
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.savedClassName = fullName;
      r.notice = 'Saved Class / Batch: ' + fullName + '.';
      return r;
    }
    if (act === 'delete_class') {
      if (payload.className === UNASSIGNED_CLASS_NAME) {
        return {ok: false, message: 'The Unassigned Students holding pool cannot be deleted.'};
      }
      db.classes = db.classes.filter(c => c.name !== payload.className);
      db.students = db.students.filter(s => s.className !== payload.className);
      db.records = db.records.filter(rc => rc.className !== payload.className);
      db.marks = db.marks.filter(m => m.className !== payload.className);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Removed Class / Batch.'; return r;
    }
    if (act === 'add_students') {
      let added = 0;
      const gradeLabel = String(payload.gradeLabel || '').trim();
      const optedSubjects = String(payload.optedSubjects || '').trim();
      const stuTeachers = sanitizeDemoStudentTeachers(payload.studentTeachers, db.teachers);
      const stuPhones = parsePhoneList(payload.phones || []);
      const cObj = db.classes.find(c => c.name === payload.className);
      const chosenSubs = (cObj && isDailyOnlyBatch(cObj)) ? cObj.subjects.slice() : (payload.subjects || []);
      (payload.names || []).map(cleanStudentName).filter(Boolean).forEach(n => {
        const ex = db.students.find(s => s.className === payload.className && s.name.toLowerCase() === n.toLowerCase());
        if (ex) {
          ex.subjects = chosenSubs;
          if (gradeLabel) ex.gradeLabel = gradeLabel;
          if (optedSubjects) ex.optedSubjects = optedSubjects;
          if (stuTeachers.length) ex.studentTeachers = stuTeachers;
          if (stuPhones.length) ex.phones = stuPhones;
          if (!ex.pin) ex.pin = String(1000 + Math.floor(Math.random() * 8999));
        } else {
          db.nextSeq = (db.nextSeq || 0) + 1;
          db.students.push({
            id: 'S' + String(db.nextSeq).padStart(4, '0'),
            name: n,
            className: payload.className,
            subjects: chosenSubs,
            gradeLabel: gradeLabel,
            optedSubjects: optedSubjects,
            phones: stuPhones,
            pin: String(1000 + Math.floor(Math.random() * 8999)),
            studentTeachers: stuTeachers
          });
          added++;
        }
      });
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Added ' + added + (added === 1 ? ' student' : ' students') + ' to ' + payload.className + '.';
      return r;
    }
    if (act === 'update_student') {
      const st = db.students.find(s => s.id === payload.studentId);
      if (!st) return {ok: false, message: 'Student not found.'};
      const nm = cleanStudentName(payload.name);
      if (!nm) return {ok: false, message: 'Enter student name.'};
      const nextCls = payload.className || st.className;
      const cObj = db.classes.find(c => c.name === nextCls);
      const nextSubs = (cObj && isDailyOnlyBatch(cObj)) ? cObj.subjects.slice() : (payload.subjects || []);
      if (!nextSubs.length) return {ok: false, message: 'Select at least one subject.'};
      st.name = nm;
      st.className = nextCls;
      st.subjects = nextSubs;
      if (payload.phones !== undefined) st.phones = parsePhoneList(payload.phones);
      if (payload.pin !== undefined && /^\d{4,8}$/.test(String(payload.pin).trim())) st.pin = String(payload.pin).trim();
      if (payload.idNo !== undefined) st.idNo = String(payload.idNo || '').trim();
      if (payload.gradeLabel !== undefined) st.gradeLabel = String(payload.gradeLabel || '').trim();
      if (payload.optedSubjects !== undefined) st.optedSubjects = String(payload.optedSubjects || '').trim();
      if (payload.studentTeachers !== undefined) st.studentTeachers = sanitizeDemoStudentTeachers(payload.studentTeachers, db.teachers);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Saved details & login access for ' + nm + ' (' + nextCls + ').';
      return r;
    }
    if (act === 'reset_student_pin') {
      const st = db.students.find(s => s.id === payload.studentId);
      if (!st) return {ok: false, message: 'Student not found.'};
      st.pin = String(1000 + Math.floor(Math.random() * 8999));
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Generated new 4-digit PIN (' + st.pin + ') for ' + st.name + '.';
      return r;
    }
    if (act === 'remove_student') {
      db.students = db.students.filter(s => s.id !== payload.studentId);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Removed student.'; return r;
    }
    if (act === 'add_holiday') {
      db.holidays = db.holidays.filter(h => h.date !== payload.date);
      db.holidays.push({date: payload.date, name: payload.name, appliesTo: 'ALL'});
      db.holidays.sort((a, b) => a.date.localeCompare(b.date));
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Added holiday.'; return r;
    }
    if (act === 'remove_holiday') {
      db.holidays = db.holidays.filter(h => h.date !== payload.date);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Removed holiday.'; return r;
    }
    if (act === 'save_teacher') {
      if (!Array.isArray(db.teachers)) db.teachers = cloneDefaultTeachers();
      const nm = String(payload.name || '').trim();
      const subTxt = String(payload.subjectsText || '').trim();
      const tCode = String(payload.teacherCode || '').trim().toUpperCase();
      if (!nm || !subTxt) return {ok: false, message: 'Enter teacher name and subject(s) taught.'};
      if (!tCode || tCode.length < 4) return {ok: false, message: 'Enter a unique 7-character Teacher Login Code.'};
      const dup = db.teachers.find(t => t.id !== payload.teacherId && String(t.code || '').toUpperCase() === tCode);
      if (dup) return {ok: false, message: 'Code ' + tCode + ' is already assigned to ' + dup.name + '.'};
      const ql = cleanQualification(payload.qualification);
      const assigns = Array.isArray(payload.assignments) ? payload.assignments : [];
      const ex = payload.teacherId ? db.teachers.find(t => t.id === payload.teacherId) : null;
      if (ex) {
        ex.name = nm;
        ex.code = tCode;
        ex.qualification = ql;
        ex.subjectsText = subTxt;
        ex.assignments = assigns;
      } else {
        const nextId = 'T' + String(Date.now()).slice(-6);
        db.teachers.push({id: nextId, code: tCode, name: nm, qualification: ql, subjectsText: subTxt, assignments: assigns});
      }
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Saved teacher: ' + nm + ' (Code: ' + tCode + ').';
      return r;
    }
    if (act === 'remove_teacher') {
      db.teachers = (db.teachers || cloneDefaultTeachers()).filter(t => t.id !== payload.teacherId);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Removed teacher.';
      return r;
    }
    if (act === 'remove_teacher_attendance') {
      db.teacherAttendance = (db.teacherAttendance || []).filter(ta =>
        !(ta.date === payload.date && ta.teacherId === payload.teacherId && ta.className === payload.className && ta.subject === payload.subject)
      );
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Removed teacher attendance entry.';
      return r;
    }
    if (act === 'save_marks') {
      const origName = String(payload.originalTestName || '').trim();
      const mergeFrom = String(payload.mergeFromTestName || '').trim();
      const tName = String(payload.testName || '').trim() || origName || ('Test (' + payload.date + ')');
      const tLower = tName.toLowerCase();
      const origLower = origName.toLowerCase();
      const mergeLower = mergeFrom.toLowerCase();
      if (payload.createNew && !origLower && !payload.allowOverwrite) {
        const clash = db.marks.find(m => m.className === payload.className && m.subject === payload.subject && m.testName.toLowerCase() === tLower);
        if (clash) {
          return {ok: false, error: 'duplicate_test', existingTestName: clash.testName, message: 'A test named "' + clash.testName + '" already exists. Tap that saved test above to update its marks.'};
        }
      }
      if (origLower && origLower !== tLower && !mergeLower && !payload.allowOverwrite) {
        const rClash = db.marks.find(m => m.className === payload.className && m.subject === payload.subject && m.testName.toLowerCase() === tLower);
        if (rClash) {
          return {ok: false, error: 'duplicate_test', existingTestName: rClash.testName, message: 'Another saved test is already named "' + rClash.testName + '".'};
        }
      }
      const replaceSet = new Set([tLower]);
      if (origLower) replaceSet.add(origLower);
      if (mergeLower) replaceSet.add(mergeLower);
      const wasExisting = Boolean(origLower) || db.marks.some(m => m.className === payload.className && m.subject === payload.subject && replaceSet.has(m.testName.toLowerCase()));
      db.marks = db.marks.filter(m => !(m.className === payload.className && m.subject === payload.subject && replaceSet.has(m.testName.toLowerCase())));
      let cnt = 0;
      (payload.entries || []).forEach(e => {
        const st = db.students.find(s => s.id === e.studentId);
        let sc = String(e.score == null ? '' : e.score).trim();
        if (st && sc !== '') {
          if (/^(ab|absent)$/i.test(sc)) sc = 'AB';
          db.marks.push({date: payload.date, className: payload.className, subject: payload.subject, testName: tName, maxMarks: payload.maxMarks, studentId: st.id, studentName: st.name, score: sc, remarks: e.remarks || '', teacherId: payload.teacherId || ''});
          cnt++;
        }
      });
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.apiVersion = 6;
      r.savedTestName = tName;
      r.notice = mergeLower && mergeLower !== tLower
        ? ('Merged duplicate test into "' + tName + '" (' + cnt + ' students).')
        : (wasExisting ? ('Updated existing test "' + tName + '" — ' + cnt + ' students.') : ('Saved new test "' + tName + '" — ' + cnt + ' students.'));
      return r;
    }
    if (act === 'delete_test_marks') {
      db.marks = db.marks.filter(m => !(m.className === payload.className && m.subject === payload.subject && m.testName.toLowerCase() === String(payload.testName || '').toLowerCase()));
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.notice = 'Deleted test marks: ' + payload.testName + '.';
      return r;
    }
    if (act === 'teacher_add_students') {
      let count = 0;
      (payload.names || []).map(cleanStudentName).filter(Boolean).forEach(nm => {
        const ex = db.students.find(s => s.className === payload.className && s.name.toLowerCase() === nm.toLowerCase());
        if (ex) {
          if (ex.subjects.indexOf(payload.subject) === -1) ex.subjects.push(payload.subject);
        } else {
          db.nextSeq = (db.nextSeq || 0) + 1;
          db.students.push({id: 'S' + String(db.nextSeq).padStart(4, '0'), name: nm, className: payload.className, subjects: [payload.subject]});
        }
        count++;
      });
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.notice = 'Added ' + count + (count === 1 ? ' student.' : ' students.');
      return r;
    }
    if (act === 'teacher_remove_student') {
      const st = db.students.find(s => s.id === payload.studentId);
      if (st) {
        st.subjects = (st.subjects || []).filter(sub => sub !== payload.subject);
        if (!st.subjects.length) db.students = db.students.filter(s => s.id !== payload.studentId);
      }
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.notice = 'Removed student from subject list.';
      return r;
    }
    if (act === 'mark') {
      if (!Array.isArray(db.teacherAttendance)) db.teacherAttendance = [];
      db.records = db.records.filter(r => !(r.date === payload.date && r.className === payload.className && r.subject === payload.subject));
      const enr = db.students.filter(s => s.className === payload.className && s.subjects.indexOf(payload.subject) !== -1);
      const absNames = enr.filter(s => (payload.absentIds || []).indexOf(s.id) !== -1).map(s => s.name);
      const tObj = (db.teachers || []).find(t => t.id === payload.teacherId || t.name === payload.teacherName) || null;
      if (!payload.clear) {
        db.records.push({date: payload.date, className: payload.className, subject: payload.subject, absentIds: payload.absentIds || [], note: payload.note || ''});
        db.records.sort((a, b) => a.date.localeCompare(b.date));
        if (tObj) {
          db.teacherAttendance = db.teacherAttendance.filter(ta => !(ta.date === payload.date && ta.className === payload.className && ta.subject === payload.subject && ta.teacherId === tObj.id));
          db.teacherAttendance.unshift({
            date: payload.date,
            teacherId: tObj.id,
            teacherName: tObj.name,
            className: payload.className,
            subject: payload.subject,
            presentCount: enr.length - absNames.length,
            totalCount: enr.length,
            topic: payload.topic || '',
            markedAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
          });
        }
      } else if (tObj) {
        db.teacherAttendance = db.teacherAttendance.filter(ta => !(ta.date === payload.date && ta.className === payload.className && ta.subject === payload.subject && ta.teacherId === tObj.id));
      }
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole);
      r.saved = payload.clear
        ? {cleared: true, date: payload.date, className: payload.className, subject: payload.subject}
        : {date: payload.date, className: payload.className, subject: payload.subject, presentCount: enr.length - absNames.length, totalCount: enr.length, absentNames: absNames, teacherMarked: Boolean(tObj), teacherName: tObj ? tObj.name : ''};
      return r;
    }
    if (act === 'submit_feedback') {
      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      const msg = String(payload.message || '').trim().slice(0, 600);
      if (msg.length < 2) return {ok: false, message: 'Please write a short message before sending.'};
      const st = db.students.find(s => s.id === payload.studentId) || db.students[0];
      if (!st) return {ok: false, message: 'Student not found.'};
      db.feedbacks.unshift({
        id: 'F' + Date.now(),
        studentId: st.id,
        idNo: st.idNo || '',
        studentName: st.name,
        className: st.className,
        phone: (st.phones && st.phones[0]) || '',
        senderRole: String(payload.senderRole || '').toLowerCase() === 'student' ? 'Student' : 'Parent',
        category: payload.category || 'Feedback',
        message: msg,
        date: localTodayIso(),
        createdAt: localTodayIso(),
        reply: '',
        repliedAt: '',
        status: 'unread'
      });
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.feedbacks = db.feedbacks.slice();
      r.notice = 'Thank you! Your message has been sent to Ascend.';
      return r;
    }
    if (act === 'reply_feedback') {
      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      const hit = db.feedbacks.find(f => f.id === payload.feedbackId);
      if (hit) {
        hit.reply = String(payload.reply || '').trim().slice(0, 600);
        hit.repliedAt = hit.reply ? localTodayIso() : '';
        hit.status = hit.reply ? 'replied' : 'read';
      }
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.feedbacks = db.feedbacks.slice();
      r.notice = 'Reply saved.';
      return r;
    }
    if (act === 'mark_feedback_read') {
      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      const hit = db.feedbacks.find(f => f.id === payload.feedbackId);
      if (hit && hit.status !== 'replied') hit.status = payload.unread ? 'unread' : 'read';
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.feedbacks = db.feedbacks.slice();
      return r;
    }
    if (act === 'delete_feedback') {
      db.feedbacks = (db.feedbacks || []).filter(f => f.id !== payload.feedbackId);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.feedbacks = db.feedbacks.slice();
      r.notice = 'Deleted feedback message.';
      return r;
    }
    return {ok: false, message: 'Unsupported action'};
  }

  // -------------------------------------------------------------------------
  // API Transport
  // -------------------------------------------------------------------------
  async function apiPost(payload) {
    if (demoMode) return handleDemoRequest(payload);
    if (testHook && typeof testHook.handler === 'function') {
      return await testHook.handler(payload);
    }
    const ep = resolveEndpoint();
    if (!GAS_URL_RE.test(ep)) {
      return {
        ok: false,
        error: 'not_configured',
        message: 'Live Cloud Sync is not connected yet. Ask the institute Admin to connect the 1-time Google Web App /exec link in Admin Login.'
      };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ep, {
        method: 'POST',
        body: JSON.stringify(payload),
        signal: ctrl.signal,
        headers: {'Content-Type': 'text/plain;charset=utf-8'},
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'follow'
      });
      if (!res.ok) return {ok: false, message: 'Could not connect to attendance service. Please try again.'};
      return await res.json();
    } catch (err) {
      return {
        ok: false,
        message: ctrl.signal.aborted ? 'Request timed out. Please try again.' : 'Network error. Check your connection and try again.'
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function showAlert(box, kind, text) {
    if (!text) {
      box.hidden = true;
      box.className = '';
      box.textContent = '';
      return;
    }
    box.className = 'att-alert ' + kind;
    box.textContent = text;
    box.hidden = false;
  }

  async function copyText(text, btn, doneLabel) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (btn) {
      const old = btn.textContent;
      btn.textContent = doneLabel || 'Copied ✓';
      setTimeout(() => { btn.textContent = old; }, 1800);
    }
  }

  // -------------------------------------------------------------------------
  // Date Helpers
  // -------------------------------------------------------------------------
  function localTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function currentTodayIso() {
    return (portalData && portalData.today) ? portalData.today : localTodayIso();
  }

  function stepIsoDateBack(iso) {
    const p = parseIsoDate(iso);
    if (!p) return iso;
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d - 1));
    return dt.getUTCFullYear() + '-' +
      String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(dt.getUTCDate()).padStart(2, '0');
  }

  function recentWorkingDates(cObj, maxCount) {
    const out = [];
    let cur = currentTodayIso();
    let guard = 0;
    while (out.length < (maxCount || 5) && guard < 30) {
      if (!dateBlockReason(cur, cObj)) {
        out.push(cur);
      }
      cur = stepIsoDateBack(cur);
      guard++;
    }
    return out;
  }

  function parseIsoDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return null;
    return {y, m, d, dow: dt.getUTCDay()};
  }

  function shortDateParts(iso) {
    const p = parseIsoDate(iso);
    if (!p) return {dayMonth: iso, weekday: ''};
    return {dayMonth: p.d + ' ' + MONTHS_SHORT[p.m - 1], weekday: DAYS_SHORT[p.dow]};
  }

  function humanDate(iso) {
    const p = parseIsoDate(iso);
    if (!p) return iso;
    return DAYS_SHORT[p.dow] + ', ' + p.d + ' ' + MONTHS_SHORT[p.m - 1] + ' ' + p.y;
  }

  function dateBlockReason(iso, classObj) {
    const p = parseIsoDate(iso);
    if (!p) return 'Please pick a valid date.';
    if (p.dow === 0) return humanDate(iso) + ' is a Sunday (weekly holiday).';
    if (portalData && Array.isArray(portalData.holidays)) {
      for (const h of portalData.holidays) {
        if (h.date === iso && (/^all$/i.test(h.appliesTo) || (classObj && h.appliesTo.toLowerCase() === classObj.name.toLowerCase()))) {
          return humanDate(iso) + ' is an institute holiday (' + h.name + ').';
        }
      }
    }
    if (classObj) {
      if (classObj.startDate && iso < classObj.startDate) return classObj.name + ' starts on ' + humanDate(classObj.startDate) + '.';
      if (classObj.endDate && iso > classObj.endDate) return classObj.name + ' concluded on ' + humanDate(classObj.endDate) + '.';
    }
    return '';
  }

  // -------------------------------------------------------------------------
  // Auth / First-Time Admin Setup / Private Student Phone+PIN+Device Recognition
  // -------------------------------------------------------------------------
  async function getServerStatusCached() {
    if (demoMode) return {ok: true, initialized: true, apiVersion: 8, parentAuthMode: 'phone_pin'};
    if (cachedServerStatus) return cachedServerStatus;
    if (!hasLiveEndpoint()) return null;
    const st = await apiPost({action: 'status'});
    if (st && st.ok) cachedServerStatus = st;
    return st;
  }

  async function renderAuthCard() {
    const configured = hasLiveEndpoint();
    const authCard = document.querySelector('.att-auth-card');
    const isCeoLogin = authRole === 'ceo';
    if (authCard) authCard.classList.toggle('is-ceo-card', isCeoLogin);
    if ($('attRoleSwitchBar')) $('attRoleSwitchBar').hidden = isCeoLogin;

    $('roleParentLink').classList.toggle('is-current', authRole === 'parent');
    $('roleTeacherLink').classList.toggle('is-current', authRole === 'teacher');
    $('roleAdminLink').classList.toggle('is-current', authRole === 'admin');

    $('attInitForm').hidden = true;
    if ($('attParentPhoneForm')) $('attParentPhoneForm').hidden = true;
    if ($('attCeoForm')) $('attCeoForm').hidden = true;
    $('attAuthForm').hidden = true;
    $('attUnconfiguredBox').hidden = !((authRole === 'admin' || authRole === 'ceo') && !configured);
    $('attCodeInput').inputMode = 'text';

    if (isCeoLogin) {
      $('attAuthTitle').textContent = 'CEO / Director Sign In';
      if ($('attAuthSubtitle')) $('attAuthSubtitle').hidden = true;
      if (configured && $('attCeoForm')) {
        $('attCeoForm').hidden = false;
        let hasVault = false;
        try { hasVault = Boolean(localStorage.getItem(STORAGE_CEO_VAULT)); } catch (e) {}
        if ($('attCeoPinLabel')) {
          $('attCeoPinLabel').textContent = hasVault ? 'CEO Master PIN' : 'CEO Master PIN (or current Admin PIN for first-time setup)';
        }
        if ($('attCeoRelinkBtn')) {
          $('attCeoRelinkBtn').hidden = !hasVault || Boolean($('attCeoLinkWrap') && !$('attCeoLinkWrap').hidden);
        }
        const st = await getServerStatusCached();
        if (authRole === 'ceo' && st && st.ok && st.initialized === false) {
          $('attAuthTitle').textContent = 'First-Time Setup';
          $('attCeoForm').hidden = true;
          $('attInitForm').hidden = false;
        }
      }
      return;
    }

    if ($('attAuthSubtitle')) $('attAuthSubtitle').hidden = false;

    if (authRole === 'admin') {
      $('attAuthTitle').textContent = 'My Ascend';
      $('attAuthLabel').textContent = 'Admin PIN';
      $('attCodeInput').placeholder = 'Enter Admin PIN';
      $('attAuthSubmit').textContent = 'Sign In';

      if (configured) {
        $('attAuthForm').hidden = false;
        const st = await getServerStatusCached();
        if (authRole === 'admin' && st && st.ok && st.initialized === false) {
          $('attAuthTitle').textContent = 'First-Time Setup';
          if ($('attAuthSubtitle')) $('attAuthSubtitle').hidden = true;
          $('attAuthForm').hidden = true;
          $('attInitForm').hidden = false;
        }
      }
    } else if (authRole === 'teacher') {
      $('attAuthTitle').textContent = 'My Ascend';
      $('attAuthLabel').textContent = 'Teacher Code';
      $('attCodeInput').placeholder = 'Enter teacher code';
      $('attAuthSubmit').textContent = 'Sign In';
      $('attAuthForm').hidden = false;
    } else {
      $('attAuthTitle').textContent = 'My Ascend';
      if ($('attParentPhoneForm')) $('attParentPhoneForm').hidden = false;
      else $('attAuthForm').hidden = false;

      if (configured && !demoMode) {
        const st = await getServerStatusCached();
        if (authRole === 'parent' && st && st.ok && Number(st.apiVersion) < 7) {
          if ($('attParentPhoneForm')) $('attParentPhoneForm').hidden = true;
          $('attAuthForm').hidden = false;
          $('attAuthLabel').textContent = 'Access Code';
          $('attCodeInput').placeholder = 'Enter Access Code';
          $('attAuthSubmit').textContent = 'Sign In';
        }
      }
    }
  }

  document.querySelectorAll('[data-auth-role]').forEach(btn => {
    btn.addEventListener('click', () => {
      authRole = btn.dataset.authRole;
      showAlert($('attAuthAlert'), '', '');
      $('attCodeInput').value = '';
      if ($('attStudentPinInput')) $('attStudentPinInput').value = '';
      renderAuthCard();
    });
  });

  $('attTempUrlForm').addEventListener('submit', async e => {
    e.preventDefault();
    const val = $('attTempUrlInput').value.trim();
    if (!GAS_URL_RE.test(val)) {
      showAlert($('attAuthAlert'), 'error', 'Please paste a valid Google Apps Script Web App URL ending in /exec.');
      return;
    }
    localStorage.setItem(STORAGE_API_OVERRIDE, val);
    showAlert($('attAuthAlert'), 'ok', 'Cloud URL connected on this browser! Complete First-Time Admin Setup below (and paste this URL in chat to publish permanently for all phones).');
    await renderAuthCard();
  });

  $('attStartDemoBtn').addEventListener('click', async () => {
    demoMode = true;
    admTab = 'students';
    $('attDemoBanner').hidden = false;
    activeCode = '9999';
    unlockedRole = 'admin';
    const res = await apiPost({action: 'load', role: 'admin'});
    applyPortalData(res, true);
    showScreen('admin');
  });

  $('attExitDemoBtn').addEventListener('click', () => {
    demoMode = false;
    $('attDemoBanner').hidden = true;
    authRole = 'admin';
    lockPortal();
  });

  $('attInitForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const adminPin = $('initAdminPin').value.trim();
    const parentCode = $('initParentCode').value.trim();
    const teacherPin = $('initTeacherPin').value.trim();
    busy = true;
    $('attInitSubmit').disabled = true;
    $('attInitSubmit').textContent = 'Activating...';
    showAlert($('attAuthAlert'), '', '');

    const res = await apiPost({action: 'init_admin', adminPin, parentCode, teacherPin});
    busy = false;
    $('attInitSubmit').disabled = false;
    $('attInitSubmit').textContent = 'Activate Live Attendance Portal';

    if (!res || !res.ok) {
      showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Could not complete setup.');
      return;
    }
    activeCode = adminPin;
    unlockedRole = 'admin';
    admTab = 'students';
    localStorage.setItem(STORAGE_ADMIN_PIN, adminPin);
    applyPortalData(res, true);
    showScreen('admin');
  });

  // One-time cloud-idempotent reconciliation from "Ascend Winter Crash Course 2026-27 Admissions.xlsx"
  // Runs automatically on live Code.gs v7 when CEO or Admin signs in (requires ZERO Code.gs edits!):
  //   1. Adds Awantika Chettri (ASC-26-12S15, CBSE 12 Science, Physics & Chemistry, 7478689701, PIN 5937)
  //   2. Updates Ritisha Roy (ASC-26-1014): 3 subjects (Maths, Science, SST — no English) + phone 9647850835
  //   3. Updates Animesh Borah (ASC-26-1013): 3 subjects only (Maths, Science, SST — no English, no Hindi)
  //   4. Keeps SST for Lhawang Dolma Bhutia (Maths, Science, SST) & adds Pranil Rai's Excel number 9606420855
  //   5. Assigns CBSE Class 10 · Nepali to Ms. Khushi Gurung (KG10WCC)
  let reconcileRunning = false;
  async function reconcileLiveAdmissionsRoster(loadedRes, adminAuthCode) {
    if (demoMode || reconcileRunning || !adminAuthCode || !loadedRes || !loadedRes.ok || !Array.isArray(loadedRes.classes)) {
      return loadedRes;
    }
    const c10Name = 'CBSE Class 10 · Winter Crash Course';
    const c12SciName = 'CBSE Class 12 Science · Winter Crash Course';
    const findClass = (resObj, nm) => ((resObj && resObj.classes) || []).find(c => c.name === nm) || null;
    if (!findClass(loadedRes, c10Name) && !findClass(loadedRes, c12SciName)) {
      return loadedRes;
    }

    reconcileRunning = true;
    let cur = loadedRes;
    try {
      const allStu = () => (cur.classes || []).reduce((acc, c) => acc.concat((c.students || []).map(s => ({stu: s, cls: c}))), []);

      // Check whether this pre-Excel v7 database still needs the one-time admissions reconciliation
      const hasAwantika = allStu().some(({stu}) => /^awantika\b/i.test(String(stu.name || '').trim()));
      const ritishaHit0 = allStu().find(({stu, cls}) => cls.name === c10Name && /^riti(?:sh|s)a\s+roy$/i.test(String(stu.name || '').trim()));
      const ritishaNeedsPhone = Boolean(ritishaHit0 && (ritishaHit0.stu.phones || []).indexOf('9647850835') === -1);
      const khushi0 = ((cur.teachers) || []).find(t => String(t.code || '').toUpperCase() === 'KG10WCC' || /khus(?:h)?i\s+gurung/i.test(String(t.name || '')));
      const khushiHasNepali = Boolean(khushi0 && (khushi0.assignments || []).some(a =>
        String(a.classMatch || '').indexOf('CBSE Class 10') !== -1 && /^nepali$/i.test(String(a.subject || '').trim())
      ));
      const needsSubjectCleanup = !hasAwantika || ritishaNeedsPhone || !khushiHasNepali;

      // 1. Add Awantika Chettri (CBSE Class 12 Science · Physics, Chemistry · 7478689701 · PIN 5937)
      if (!hasAwantika && findClass(cur, c12SciName)) {
        const addRes = await apiPost({
          action: 'add_students',
          code: adminAuthCode,
          className: c12SciName,
          names: ['Awantika Chettri'],
          subjects: ['Physics', 'Chemistry'],
          phones: ['7478689701'],
          pin: '5937'
        });
        if (addRes && addRes.ok) {
          cur = addRes;
          const awHit = allStu().find(({stu, cls}) => cls.name === c12SciName && /^awantika\b/i.test(String(stu.name || '').trim()));
          if (awHit && !awHit.stu.idNo) {
            const idRes = await apiPost({
              action: 'update_student',
              code: adminAuthCode,
              studentId: awHit.stu.id,
              idNo: 'ASC-26-12S15',
              name: 'Awantika Chettri',
              className: c12SciName,
              subjects: ['Physics', 'Chemistry'],
              phones: parsePhoneList(['7478689701'].concat(awHit.stu.phones || []))
            });
            if (idRes && idRes.ok) cur = idRes;
          }
        }
      }

      // 2. Ritisha Roy -> 3 subjects (Mathematics, Science, Social Science (SST)) + mobile 9647850835
      const ritishaHit = allStu().find(({stu, cls}) => cls.name === c10Name && /^riti(?:sh|s)a\s+roy$/i.test(String(stu.name || '').trim()));
      if (ritishaHit) {
        const st = ritishaHit.stu;
        const curPhones = Array.isArray(st.phones) ? st.phones : [];
        const curSubs = Array.isArray(st.subjects) ? st.subjects : [];
        const missingPh = curPhones.indexOf('9647850835') === -1;
        const hasExtraSub = needsSubjectCleanup && (curSubs.indexOf('English') !== -1 || curSubs.length !== 3);
        if (missingPh || hasExtraSub) {
          const rRes = await apiPost({
            action: 'update_student',
            code: adminAuthCode,
            studentId: st.id,
            idNo: st.idNo || 'ASC-26-1014',
            name: 'Ritisha Roy',
            className: c10Name,
            subjects: hasExtraSub ? ['Mathematics', 'Science', 'Social Science (SST)'] : curSubs,
            phones: parsePhoneList(curPhones.concat(['9647850835']))
          });
          if (rRes && rRes.ok) cur = rRes;
        }
      }

      // 3. Animesh Borah -> 3 subjects only (Mathematics, Science, Social Science (SST)) — no English, no Hindi
      const animeshHit = allStu().find(({stu, cls}) => cls.name === c10Name && /^animesh\b/i.test(String(stu.name || '').trim()));
      if (animeshHit && needsSubjectCleanup) {
        const st = animeshHit.stu;
        const curSubs = Array.isArray(st.subjects) ? st.subjects : [];
        if (curSubs.indexOf('English') !== -1 || curSubs.indexOf('Hindi') !== -1 || curSubs.length !== 3) {
          const aRes = await apiPost({
            action: 'update_student',
            code: adminAuthCode,
            studentId: st.id,
            idNo: st.idNo || 'ASC-26-1013',
            name: st.name,
            className: c10Name,
            subjects: ['Mathematics', 'Science', 'Social Science (SST)'],
            phones: parsePhoneList((st.phones && st.phones.length) ? st.phones : ['7550948860'])
          });
          if (aRes && aRes.ok) cur = aRes;
        }
      }

      // 4. Lhawang Dolma Bhutia -> ensure SST is kept alongside Mathematics & Science
      const lhawangHit = allStu().find(({stu, cls}) => cls.name === c10Name && /^lhawang\b/i.test(String(stu.name || '').trim()));
      if (lhawangHit && needsSubjectCleanup) {
        const st = lhawangHit.stu;
        const curSubs = Array.isArray(st.subjects) ? st.subjects : [];
        if (curSubs.indexOf('Social Science (SST)') === -1) {
          const nextSubs = curSubs.slice();
          ['Mathematics', 'Science', 'Social Science (SST)'].forEach(sub => {
            if (nextSubs.indexOf(sub) === -1) nextSubs.push(sub);
          });
          const lRes = await apiPost({
            action: 'update_student',
            code: adminAuthCode,
            studentId: st.id,
            idNo: st.idNo || 'ASC-26-1001',
            name: st.name,
            className: c10Name,
            subjects: nextSubs,
            phones: parsePhoneList(st.phones || ['9593383616', '9733210195'])
          });
          if (lRes && lRes.ok) cur = lRes;
        }
      }

      // 5. Pranil Rai -> register Excel contact 9606420855 alongside 9064208558
      const pranilHit = allStu().find(({stu, cls}) => cls.name === c10Name && /^pranil\s+rai$/i.test(String(stu.name || '').trim()));
      if (pranilHit) {
        const st = pranilHit.stu;
        const curPhones = Array.isArray(st.phones) ? st.phones : [];
        if (curPhones.indexOf('9606420855') === -1) {
          const pRes = await apiPost({
            action: 'update_student',
            code: adminAuthCode,
            studentId: st.id,
            idNo: st.idNo || 'ASC-26-1008',
            name: st.name,
            className: c10Name,
            subjects: (st.subjects && st.subjects.length) ? st.subjects : ['Mathematics', 'Science', 'Social Science (SST)'],
            phones: parsePhoneList(curPhones.concat(['9064208558', '9606420855']))
          });
          if (pRes && pRes.ok) cur = pRes;
        }
      }

      // 6. Ms. Khushi Gurung (KG10WCC) -> assign CBSE Class 10 · Nepali alongside Mathematics
      const khushi = ((cur.teachers) || []).find(t => String(t.code || '').toUpperCase() === 'KG10WCC' || /khus(?:h)?i\s+gurung/i.test(String(t.name || '')));
      if (khushi) {
        const assigns = Array.isArray(khushi.assignments) ? khushi.assignments : [];
        const hasNep = assigns.some(a =>
          String(a.classMatch || '').indexOf('CBSE Class 10') !== -1 && /^nepali$/i.test(String(a.subject || '').trim())
        );
        if (!hasNep) {
          const nextAssigns = assigns.concat([{classMatch: c10Name, subject: 'Nepali'}]);
          const curSubTxt = String(khushi.subjectsText || 'Mathematics').trim();
          const nextSubTxt = /nepali/i.test(curSubTxt) ? curSubTxt : (curSubTxt ? (curSubTxt + ' & Nepali') : 'Mathematics & Nepali');
          const kRes = await apiPost({
            action: 'save_teacher',
            code: adminAuthCode,
            teacherId: khushi.id,
            teacherCode: String(khushi.code || 'KG10WCC').toUpperCase(),
            name: khushi.name,
            qualification: cleanQualification(khushi.qualification || 'M.Sc.'),
            subjectsText: nextSubTxt,
            assignments: nextAssigns
          });
          if (kRes && kRes.ok) {
            cur = kRes;
            if (cur.teachers && Array.isArray(cur.teachers)) saveLocalTeachers(cur.teachers);
          }
        }
      }
    } catch (e) {}
    reconcileRunning = false;
    return cur;
  }

  async function unlockWithCode(code, role, silentFail) {
    if (busy || !code) return;
    busy = true;
    const btn = $('attAuthSubmit');
    const prev = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Checking...';
    showAlert($('attAuthAlert'), '', '');

    const res = await apiPost({action: 'load', code: code, role: role});
    busy = false;
    btn.disabled = false;
    btn.textContent = prev;

    if (!res || !res.ok) {
      if (res && res.needsSetup) {
        authRole = 'admin';
        renderAuthCard();
        showAlert($('attAuthAlert'), 'warn', 'Set your Admin PIN, Parent Code, and Teacher Code below to activate the portal.');
        return;
      }
      if (role === 'admin') {
        localStorage.removeItem(STORAGE_ADMIN_PIN);
        if (!silentFail && readCeoLocalVault(code)) {
          showAlert($('attAuthAlert'), 'warn', 'Use the separate CEO link at the bottom of the page for your CEO Master PIN, or enter the Office Admin PIN here.');
          return;
        }
      } else if (role === 'teacher') localStorage.removeItem(STORAGE_TEACHER_PIN);
      else localStorage.removeItem(STORAGE_PARENT_CODE);
      if (!silentFail) showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Incorrect code.');
      return;
    }

    activeCode = code;
    unlockedRole = res.role || role;
    const targetScreen = res.openScreen || unlockedRole;
    let hydratedRes = res;
    if (unlockedRole === 'admin') {
      admTab = 'students';
      localStorage.setItem(STORAGE_ADMIN_PIN, code);
      hydratedRes = await reconcileLiveAdmissionsRoster(res, code);
    } else if (unlockedRole === 'teacher') {
      localStorage.setItem(STORAGE_TEACHER_PIN, code);
    } else {
      localStorage.setItem(STORAGE_PARENT_CODE, code);
    }

    applyPortalData(hydratedRes, true);
    showScreen(targetScreen);
  }

  async function unlockStudentWithPhonePin(rawPhone, rawPin, rememberDevice) {
    if (busy) return;
    const normPhone = normalizeIndianPhone(rawPhone);
    const cleanPin = String(rawPin || '').replace(/\s+/g, '');
    if (!normPhone || normPhone.length < 10) {
      showAlert($('attAuthAlert'), 'error', 'Enter a valid 10-digit mobile number.');
      if ($('attPhoneInput')) $('attPhoneInput').focus();
      return;
    }
    if (!cleanPin || cleanPin.length < 4) {
      showAlert($('attAuthAlert'), 'error', 'Enter your 4-digit PIN.');
      if ($('attStudentPinInput')) $('attStudentPinInput').focus();
      return;
    }

    busy = true;
    const btn = $('attParentLoginSubmit');
    const prevText = btn ? btn.textContent : 'Sign In';
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }
    showAlert($('attAuthAlert'), '', '');

    const res = await apiPost({
      action: 'parent_login',
      phone: normPhone,
      pin: cleanPin,
      rememberDevice: rememberDevice !== false
    });

    busy = false;
    if (btn) { btn.disabled = false; btn.textContent = prevText; }

    if (!res || !res.ok) {
      let errMsg = 'Incorrect mobile number or PIN.';
      if (res && res.error === 'phone_not_found') {
        errMsg = 'Mobile number not registered. Contact office: 77978 98999';
      } else if (res && res.error === 'invalid_student_pin') {
        errMsg = 'Incorrect 4-digit PIN.';
      } else if (res && res.message) {
        errMsg = res.message;
      }
      showAlert($('attAuthAlert'), 'error', errMsg);
      return;
    }

    activeCode = '';
    unlockedRole = 'student';
    activeDeviceToken = res.deviceToken || '';
    activeStudentSessionCreds = {phone: normPhone, pin: cleanPin};
    try {
      localStorage.removeItem(STORAGE_PARENT_CODE);
      localStorage.setItem(STORAGE_STUDENT_PHONE, normPhone);
      if (rememberDevice !== false && res.deviceToken) {
        localStorage.setItem(STORAGE_STUDENT_DEVICE, res.deviceToken);
      } else {
        localStorage.removeItem(STORAGE_STUDENT_DEVICE);
      }
    } catch (e) {}

    if ($('attStudentPinInput')) $('attStudentPinInput').value = '';
    applyPortalData(res, true);
    showScreen('parent');
  }

  async function unlockStudentWithToken(tokenPayload, silentFail) {
    if (busy) return false;
    busy = true;
    const btn = $('attParentLoginSubmit');
    const prevText = btn ? btn.textContent : 'View My Attendance & Marks';
    if (btn && !silentFail) { btn.disabled = true; btn.textContent = 'Opening...'; }
    showAlert($('attAuthAlert'), '', '');

    const res = await apiPost({
      action: 'load',
      role: 'student',
      deviceToken: tokenPayload.deviceToken || '',
      inviteToken: tokenPayload.inviteToken || ''
    });

    busy = false;
    if (btn) { btn.disabled = false; btn.textContent = prevText; }

    if (!res || !res.ok) {
      if (tokenPayload.deviceToken) {
        try { localStorage.removeItem(STORAGE_STUDENT_DEVICE); } catch (e) {}
      }
      if (!silentFail) {
        showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Saved login expired. Please sign in with your Mobile Number and 4-digit PIN.');
      }
      return false;
    }

    activeCode = '';
    unlockedRole = 'student';
    activeDeviceToken = res.deviceToken || tokenPayload.deviceToken || '';
    activeStudentSessionCreds = null;
    try {
      localStorage.removeItem(STORAGE_PARENT_CODE);
      if (activeDeviceToken) localStorage.setItem(STORAGE_STUDENT_DEVICE, activeDeviceToken);
      if (res.matchedPhone) localStorage.setItem(STORAGE_STUDENT_PHONE, res.matchedPhone);
    } catch (e) {}

    applyPortalData(res, true);
    showScreen('parent');
    return true;
  }

  if ($('attParentPhoneForm')) {
    $('attParentPhoneForm').addEventListener('submit', e => {
      e.preventDefault();
      const ph = $('attPhoneInput') ? $('attPhoneInput').value : '';
      const pin = $('attStudentPinInput') ? $('attStudentPinInput').value : '';
      const rem = $('attRememberDevice') ? $('attRememberDevice').checked : true;
      unlockStudentWithPhonePin(ph, pin, rem);
    });
  }

  $('attAuthForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('attCodeInput').value.trim();
    if (code) unlockWithCode(code, authRole, false);
  });

  async function unlockCeoPortal(rawCeoPin, rawLinkAdminPin, silentFail) {
    if (busy) return false;
    const ceoPin = String(rawCeoPin || '').replace(/\s+/g, '');
    const linkAdminPin = String(rawLinkAdminPin || '').replace(/\s+/g, '');
    if (!ceoPin) return false;

    busy = true;
    const btn = $('attCeoSubmit');
    const prevTxt = btn ? btn.textContent : 'Sign In to CEO Portal';
    if (btn && !silentFail) { btn.disabled = true; btn.textContent = 'Verifying...'; }
    showAlert($('attAuthAlert'), '', '');

    const finishCeoUnlock = async (cloudAdminPin, verifiedCeoPin, dataRes) => {
      const reconciledRes = await reconcileLiveAdmissionsRoster(dataRes, cloudAdminPin);
      activeCode = cloudAdminPin;
      activeCeoPin = verifiedCeoPin;
      unlockedRole = 'ceo';
      admTab = 'students';
      saveCeoLocalVault(verifiedCeoPin, cloudAdminPin);
      try {
        localStorage.setItem(STORAGE_CEO_PIN, verifiedCeoPin);
      } catch (e) {}
      if ($('attCeoPinInput')) $('attCeoPinInput').value = '';
      if ($('attCeoLinkAdminInput')) $('attCeoLinkAdminInput').value = '';
      if ($('attCeoLinkWrap')) $('attCeoLinkWrap').hidden = true;
      applyPortalData(reconciledRes, true);
      showScreen('admin');
    };

    // 1. Try decrypting the local device vault with CEO Master PIN first!
    const vaultedAdminPin = readCeoLocalVault(ceoPin);
    if (vaultedAdminPin && !linkAdminPin) {
      const vRes = await apiPost({action: 'load', code: vaultedAdminPin, role: 'admin'});
      if (vRes && vRes.ok) {
        const marker = (vRes.adminConfig && vRes.adminConfig.parentCode) || '';
        if (!isCeoCloudMarker(marker) || verifyCeoCloudMarker(ceoPin, marker)) {
          await finishCeoUnlock(vaultedAdminPin, ceoPin, vRes);
          busy = false;
          if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
          return true;
        }
      }
    }

    // 2. Try direct load (either first-time setup where CEO enters current Admin PIN, or new device linking with linkAdminPin)
    const cloudCandidate = linkAdminPin || ceoPin;
    const res = await apiPost({action: 'load', code: cloudCandidate, role: 'admin'});

    if (res && res.ok) {
      const marker = (res.adminConfig && res.adminConfig.parentCode) || '';
      if (isCeoCloudMarker(marker)) {
        if (!verifyCeoCloudMarker(ceoPin, marker)) {
          busy = false;
          if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
          try { localStorage.removeItem(STORAGE_CEO_PIN); } catch (e) {}
          if (!silentFail) {
            const msg = (!linkAdminPin && cloudCandidate === ceoPin)
              ? 'This is the Office Admin PIN. Enter your separate CEO Master PIN to access the CEO Portal.'
              : 'Incorrect CEO Master PIN.';
            showAlert($('attAuthAlert'), 'error', msg);
          }
          return false;
        }
        await finishCeoUnlock(cloudCandidate, ceoPin, res);
        busy = false;
        if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
        return true;
      }
      // First-time CEO login (before separate CEO PIN has been set in cloud)
      await finishCeoUnlock(cloudCandidate, ceoPin, res);
      busy = false;
      if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
      return true;
    }

    busy = false;
    if (btn) { btn.disabled = false; btn.textContent = prevTxt; }

    try { localStorage.removeItem(STORAGE_CEO_PIN); } catch (e) {}
    if (!silentFail) {
      let hasVault = false;
      try { hasVault = Boolean(localStorage.getItem(STORAGE_CEO_VAULT)); } catch (e) {}
      if ((!hasVault || vaultedAdminPin) && !linkAdminPin && $('attCeoLinkWrap') && $('attCeoLinkWrap').hidden) {
        $('attCeoLinkWrap').hidden = false;
        if ($('attCeoRelinkBtn')) $('attCeoRelinkBtn').hidden = true;
        showAlert(
          $('attAuthAlert'),
          'warn',
          vaultedAdminPin
            ? 'Office Admin PIN was updated on another device: enter the current Office Admin PIN below once to re-sync this browser.'
            : 'New browser detected: enter your current Office Admin PIN below once to link this device, then press Sign In.'
        );
        if ($('attCeoLinkAdminInput')) $('attCeoLinkAdminInput').focus();
      } else {
        if (hasVault && $('attCeoRelinkBtn') && $('attCeoLinkWrap') && $('attCeoLinkWrap').hidden) {
          $('attCeoRelinkBtn').hidden = false;
        }
        showAlert($('attAuthAlert'), 'error', linkAdminPin ? 'Incorrect CEO Master PIN or Office Admin PIN.' : 'Incorrect CEO Master PIN.');
      }
    }
    return false;
  }

  if ($('attCeoRelinkBtn')) {
    $('attCeoRelinkBtn').addEventListener('click', () => {
      if ($('attCeoLinkWrap')) $('attCeoLinkWrap').hidden = false;
      $('attCeoRelinkBtn').hidden = true;
      if ($('attCeoLinkAdminInput')) $('attCeoLinkAdminInput').focus();
    });
  }

  if ($('attCeoForm')) {
    $('attCeoForm').addEventListener('submit', e => {
      e.preventDefault();
      const cPin = $('attCeoPinInput') ? $('attCeoPinInput').value.trim() : '';
      const lPin = ($('attCeoLinkWrap') && !$('attCeoLinkWrap').hidden && $('attCeoLinkAdminInput'))
        ? $('attCeoLinkAdminInput').value.trim()
        : '';
      if (cPin) unlockCeoPortal(cPin, lPin, false);
    });
  }

  if ($('attExitCeoModeBtn')) {
    $('attExitCeoModeBtn').addEventListener('click', () => {
      authRole = 'parent';
      if ($('attCeoLinkWrap')) $('attCeoLinkWrap').hidden = true;
      if ($('attCeoPinInput')) $('attCeoPinInput').value = '';
      if ($('attCeoLinkAdminInput')) $('attCeoLinkAdminInput').value = '';
      showAlert($('attAuthAlert'), '', '');
      history.replaceState(null, '', location.pathname);
      renderAuthCard();
    });
  }

  if ($('attFooterCeoLink')) {
    $('attFooterCeoLink').addEventListener('click', e => {
      e.preventDefault();
      if (unlockedRole === 'ceo') {
        showScreen('admin');
        window.scrollTo({top: 0, behavior: 'smooth'});
        return;
      }
      if (!confirmDiscardIfDirty('open CEO Sign In')) return;
      unlockedRole = '';
      portalData = null;
      activeCode = '';
      activeCeoPin = '';
      authRole = 'ceo';
      $('attHeaderActions').hidden = true;
      $('attAdminSection').hidden = true;
      $('attTeacherSection').hidden = true;
      $('attParentSection').hidden = true;
      $('attAuthSection').hidden = false;
      showAlert($('attAuthAlert'), '', '');
      history.replaceState(null, '', location.pathname + '?mode=ceo');
      renderAuthCard();
      if ($('attCeoPinInput')) $('attCeoPinInput').focus();
      window.scrollTo({top: 0, behavior: 'smooth'});
    });
  }

  function resetMarksEditorState(st) {
    st.contextKey = '';
    st.mode = 'edit';
    st.selectedKey = '';
    st.originalTestName = '';
    st.originalTeacherId = '';
    st.dirty = false;
    st.showRemarks = false;
    st.mergeOpen = false;
  }

  function hasUnsavedPortalEdits() {
    if (activeScreen === 'teacher') {
      if (tTab === 'attendance' && tAttDirty) return 'attendance';
      if (tTab === 'marks' && tMkState.dirty) return 'test marks';
    }
    if (activeScreen === 'admin' && admTab === 'marks' && admMkState.dirty) {
      return 'test marks';
    }
    return '';
  }

  function confirmDiscardIfDirty(customActionText) {
    const kind = hasUnsavedPortalEdits();
    if (!kind) return true;
    return window.confirm('You have unsaved ' + kind + ' changes. Discard them' + (customActionText ? (' and ' + customActionText) : '') + '?');
  }

  function lockPortal() {
    if (!confirmDiscardIfDirty('log out')) return;
    let hasRememberedPhone = false;
    try { hasRememberedPhone = Boolean(localStorage.getItem(STORAGE_STUDENT_DEVICE)); } catch (e) {}
    if (unlockedRole === 'student' && hasRememberedPhone) {
      if (!window.confirm('Log out and forget this remembered phone? (Next time you will sign in with your Mobile Number and 4-digit PIN.)')) {
        return;
      }
    }
    try {
      if (unlockedRole === 'student' || unlockedRole === 'parent') {
        localStorage.removeItem(STORAGE_PARENT_CODE);
        localStorage.removeItem(STORAGE_STUDENT_DEVICE);
      } else if (unlockedRole === 'teacher') {
        localStorage.removeItem(STORAGE_TEACHER_PIN);
      } else if (unlockedRole === 'admin') {
        localStorage.removeItem(STORAGE_ADMIN_PIN);
      } else if (unlockedRole === 'ceo') {
        localStorage.removeItem(STORAGE_CEO_PIN);
      } else {
        localStorage.removeItem(STORAGE_PARENT_CODE);
        localStorage.removeItem(STORAGE_STUDENT_DEVICE);
        localStorage.removeItem(STORAGE_TEACHER_PIN);
        localStorage.removeItem(STORAGE_ADMIN_PIN);
        localStorage.removeItem(STORAGE_CEO_PIN);
      }
    } catch (e) {}
    if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.resetPreview === 'function') {
      try { window.ASCEND_BASICS_ARENA.resetPreview(); } catch (e) {}
    }
    demoMode = false;
    $('attDemoBanner').hidden = true;
    activeCode = '';
    activeCeoPin = '';
    activeDeviceToken = '';
    activeStudentSessionCreds = null;
    unlockedRole = '';
    portalData = null;
    editingStudentId = '';
    pFbDraftByStu = Object.create(null);
    tAttDirty = false;
    resetMarksEditorState(tMkState);
    resetMarksEditorState(admMkState);
    $('attCodeInput').value = '';
    if ($('attCeoPinInput')) $('attCeoPinInput').value = '';
    if ($('attCeoLinkAdminInput')) $('attCeoLinkAdminInput').value = '';
    if ($('attCeoLinkWrap')) $('attCeoLinkWrap').hidden = true;
    if ($('attStudentPinInput')) $('attStudentPinInput').value = '';
    $('attHeaderActions').hidden = true;
    $('attAdminSection').hidden = true;
    $('attTeacherSection').hidden = true;
    $('attParentSection').hidden = true;
    $('attAuthSection').hidden = false;
    showAlert($('attAuthAlert'), '', '');
    renderAuthCard();
  }

  $('attLockBtn').addEventListener('click', lockPortal);

  $('attRefreshBtn').addEventListener('click', async () => {
    if (busy || (!activeCode && !activeDeviceToken && !activeStudentSessionCreds && !demoMode)) return;
    if (!confirmDiscardIfDirty('refresh from cloud')) return;
    tAttDirty = false;
    tMkState.dirty = false;
    admMkState.dirty = false;
    busy = true;
    $('attRefreshBtn').textContent = 'Syncing...';
    let res;
    if (unlockedRole === 'student') {
      if (activeDeviceToken) {
        res = await apiPost({action: 'load', role: 'student', deviceToken: activeDeviceToken});
      } else if (activeStudentSessionCreds) {
        res = await apiPost({
          action: 'parent_login',
          phone: activeStudentSessionCreds.phone,
          pin: activeStudentSessionCreds.pin,
          rememberDevice: false
        });
      }
    } else {
      const prevRole = unlockedRole;
      res = await apiPost({action: 'load', code: activeCode, role: unlockedRole === 'ceo' ? 'admin' : unlockedRole});
      if (res && res.ok && (prevRole === 'ceo' || prevRole === 'admin')) {
        res = await reconcileLiveAdmissionsRoster(res, activeCode);
      }
      if (res && res.ok && prevRole === 'ceo') {
        unlockedRole = 'ceo';
      }
    }
    busy = false;
    $('attRefreshBtn').textContent = 'Refresh';
    if (res && res.ok) applyPortalData(res, false);
  });

  document.querySelectorAll('#attScreenNav [data-screen]').forEach(btn => {
    btn.addEventListener('click', () => showScreen(btn.dataset.screen));
  });

  function showScreen(screen) {
    activeScreen = screen;
    $('attAuthSection').hidden = true;
    $('attHeaderActions').hidden = false;

    const isCeo = isCeoUnlocked();
    const canAdmin = unlockedRole === 'admin' || isCeo;
    const isPersonalTeacher = Boolean(portalData && portalData.activeTeacher);
    const canSwitchScreens = canAdmin || (unlockedRole === 'teacher' && !isPersonalTeacher);
    $('attScreenNav').hidden = !canSwitchScreens;
    $('navAdminBtn').hidden = !canAdmin;
    $('navAdminBtn').textContent = isCeo ? 'CEO Panel' : 'Admin Panel';
    $('navTeacherBtn').hidden = !canSwitchScreens;

    document.querySelectorAll('#attScreenNav [data-screen]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.screen === screen);
    });

    $('attAdminSection').hidden = screen !== 'admin';
    $('attTeacherSection').hidden = screen !== 'teacher';
    $('attParentSection').hidden = screen !== 'parent';

    if (screen === 'admin') renderAdminView();
    else if (screen === 'teacher') renderTeacherView();
    else renderParentView();
  }

  // -------------------------------------------------------------------------
  // State Hydration
  // -------------------------------------------------------------------------
  // Zero-Loss Non-Destructive Unified ICSE Class 10 One-to-One Batch Adapter
  // -------------------------------------------------------------------------
  // Groups Bhavika, Jenifer Gayen (deduplicating S0042 + S0049), and Sayamee Rai
  // into ONE single One-to-One batch frame ("ICSE Class 10 · One-to-One Tuition")
  // without mutating or disturbing a single mark, attendance log, teacher assignment,
  // mobile number, or 4-digit PIN in Google Apps Script storage.
  function isIcse10OneToOneCandidate(stu, cls) {
    if (!stu || !cls) return false;
    const cName = String(cls.name || '').trim();
    const sName = String(stu.name || '').trim();
    const grd = String(stu.gradeLabel || '').trim();
    if (cName === UNIFIED_ICSE10_1TO1_NAME || cName === JENIFER_LEGACY_1TO1_NAME) return true;
    if (/^(?:bhavika\b|jenif+er\b|jenifa\b|sayamee\b|siami\b)/i.test(sName)) {
      if (cName === ONE_TO_ONE_CLASS_NAME || cName === ICSE10_WCC_LEGACY_NAME || /one-to-one|1-to-1|icse\s*class\s*10/i.test(cName)) {
        return true;
      }
    }
    if (cName === ONE_TO_ONE_CLASS_NAME && /icse/i.test(grd) && /\b10\b/.test(grd)) {
      return true;
    }
    return false;
  }

  function findRawRecord(date, rawClassName, rawSubject) {
    const list = (portalData && (portalData._rawRecords || portalData.records)) || [];
    return list.find(r => r.date === date && r.className === rawClassName && r.subject === rawSubject) || null;
  }

  function resolveSayameeBackendSubject(stu, me, chosenTeacherObj) {
    const bt = stu && stu._backendTarget;
    if (!bt) return DAILY_ATT_SUBJECT;
    if (bt.className !== ICSE10_WCC_LEGACY_NAME) return bt.subject || DAILY_ATT_SUBJECT;
    const rawSubs = Array.isArray(bt.rawSubjects) && bt.rawSubjects.length ? bt.rawSubjects : ['Geography', 'History', 'Hindi'];
    if (me && rawSubs.length === 1) return rawSubs[0];
    const tObj = me || chosenTeacherObj;
    if (tObj && Array.isArray(stu.studentTeachers)) {
      const hit = stu.studentTeachers.find(st => st.teacherId === tObj.id);
      if (hit && hit.subjects) {
        const matched = rawSubs.find(sub => hit.subjects.toLowerCase().indexOf(sub.toLowerCase()) !== -1);
        if (matched) return matched;
      }
    }
    if (tObj && Array.isArray(tObj.assignments)) {
      const aHit = tObj.assignments.find(a => a.classMatch === ICSE10_WCC_LEGACY_NAME && rawSubs.indexOf(a.subject) !== -1);
      if (aHit) return aHit.subject;
    }
    return bt.subject || rawSubs[0] || 'Geography';
  }

  function unifyIcse10OneToOnePortalData(data) {
    if (!data || !Array.isArray(data.classes)) return data;
    // Avoid double-wrapping if already unified
    if (data._icse10UnifiedApplied) return data;

    const rawClasses = data.classes;
    const rawRecords = Array.isArray(data.records) ? data.records : [];
    const rawMarks = Array.isArray(data.marks) ? data.marks : [];
    const rawTA = Array.isArray(data.teacherAttendance) ? data.teacherAttendance : null;

    const gathered = [];
    const nextClasses = [];
    const absorbedClassNames = new Set();

    rawClasses.forEach(c => {
      const matched = [];
      const kept = [];
      (c.students || []).forEach(s => {
        if (isIcse10OneToOneCandidate(s, c)) matched.push({stu: s, cls: c});
        else kept.push(s);
      });
      if (!matched.length) {
        nextClasses.push(c);
        return;
      }
      matched.forEach(x => gathered.push(x));
      if (kept.length > 0) {
        const actSubs = (c.subjects || []).filter(sub => kept.some(s => (s.subjects || []).indexOf(sub) !== -1));
        nextClasses.push(Object.assign({}, c, {
          students: kept,
          subjects: data.role === 'admin' ? c.subjects : (actSubs.length ? actSubs : c.subjects)
        }));
      } else {
        absorbedClassNames.add(c.name);
      }
    });

    if (!gathered.length) {
      data._rawClasses = rawClasses;
      data._rawRecords = rawRecords;
      data._rawMarks = rawMarks;
      data._icse10UnifiedApplied = true;
      return data;
    }

    // Group duplicate Jenifer Gayen entries (e.g. S0049 in "Jenifer ICSE 10 · 1-to-1 Course" + S0042 in "One-to-One Tuition · 1-to-1 Course")
    const jenEntries = [];
    const otherEntries = [];
    gathered.forEach(entry => {
      if (/^(?:jenif+er|jenifa)\b/i.test(String(entry.stu.name || '').trim())) jenEntries.push(entry);
      else otherEntries.push(entry);
    });

    const unifiedStudents = [];
    const stuIdRemap = new Map(); // rawStudentId -> canonicalStudentId

    // 1. Build non-Jenifer students (Bhavika, Sayamee Rai, etc.)
    otherEntries.forEach(({stu, cls}) => {
      const rawSubs = Array.isArray(stu.subjects) && stu.subjects.length ? stu.subjects.slice() : [DAILY_ATT_SUBJECT];
      const realSubs = rawSubs.filter(sub => !isDailyOnlySubjectName(sub));
      const opted = String(stu.optedSubjects || '').trim() || (realSubs.length ? realSubs.join(', ') : '');
      const primarySub = realSubs.length ? realSubs[0] : (rawSubs[0] || DAILY_ATT_SUBJECT);

      // Build exact personal attendance records from this student's own backend class & subjects!
      const personalRecs = rawRecords
        .filter(r => r.className === cls.name && rawSubs.indexOf(r.subject) !== -1)
        .map(r => {
          const isRealSub = r.subject && !isDailyOnlySubjectName(r.subject);
          const cleanNote = String(r.note || '').trim();
          const displayNote = (isRealSub && cleanNote.toLowerCase().indexOf(r.subject.toLowerCase()) === -1)
            ? (r.subject + ' \u00b7 ' + (cleanNote || 'Class held'))
            : cleanNote;
          return Object.assign({}, r, {
            _rawClassName: r.className,
            _rawSubject: r.subject,
            className: UNIFIED_ICSE10_1TO1_NAME,
            subject: DAILY_ATT_SUBJECT,
            note: displayNote
          });
        });

      stuIdRemap.set(stu.id, stu.id);
      unifiedStudents.push(Object.assign({}, stu, {
        gradeLabel: 'ICSE Class 10',
        optedSubjects: opted,
        subjects: [DAILY_ATT_SUBJECT],
        _isUnified1to1: true,
        _aliasIds: [stu.id],
        _personalRecords: personalRecs,
        _backendTarget: {
          studentId: stu.id,
          className: cls.name,
          subject: primarySub,
          rawSubjects: rawSubs
        }
      }));
    });

    // 2. Build single deduplicated Jenifer Gayen record (preserving all marks, attendance, teachers, ID No., phones & PIN!)
    if (jenEntries.length > 0) {
      const dedicated = jenEntries.find(e => e.cls.name === JENIFER_LEGACY_1TO1_NAME) || null;
      const shared = jenEntries.find(e => e.cls.name !== JENIFER_LEGACY_1TO1_NAME) || null;
      const pri = dedicated || shared || jenEntries[0];
      const sec = (dedicated && shared) ? shared : null;

      const canonicalId = pri.stu.id;
      const aliasIds = [];
      jenEntries.forEach(e => {
        if (aliasIds.indexOf(e.stu.id) === -1) aliasIds.push(e.stu.id);
        stuIdRemap.set(e.stu.id, canonicalId);
      });

      // Merge assigned teachers cleanly (preferring dedicated S0049 teachers Mani Sir + Pratik Sir)
      const mergedTeachers = [];
      const seenTids = new Set();
      [pri, sec].concat(jenEntries).filter(Boolean).forEach(e => {
        (e.stu.studentTeachers || []).forEach(st => {
          if (!st || !st.teacherId || seenTids.has(st.teacherId)) return;
          seenTids.add(st.teacherId);
          mergedTeachers.push(Object.assign({}, st, {
            subjects: String(st.subjects || '').replace(/\s*,\s*/g, ', ').trim()
          }));
        });
      });

      // Merge phones & select active PIN / inviteToken (prefer whichever record already has registered phones, else S0042 ASC-26-IND02)
      const mergedPhones = parsePhoneList(
        jenEntries.reduce((acc, e) => acc.concat(Array.isArray(e.stu.phones) ? e.stu.phones : []), [])
      );
      const orderedJen = [pri, sec].concat(jenEntries).filter(Boolean);
      const credSource = orderedJen.find(e => Array.isArray(e.stu.phones) && e.stu.phones.length > 0)
        || (sec && sec.stu.idNo ? sec : pri);

      // Build Jenifer's exact personal attendance records without double-counting dates or absorbing Bhavika-only days!
      const dedicatedRecs = rawRecords.filter(r => r.className === JENIFER_LEGACY_1TO1_NAME);
      const dedicatedDates = new Set(dedicatedRecs.map(r => r.date));
      const sharedClassNames = new Set(jenEntries.filter(e => e.cls.name !== JENIFER_LEGACY_1TO1_NAME).map(e => e.cls.name));
      const sharedIds = new Set(jenEntries.filter(e => e.cls.name !== JENIFER_LEGACY_1TO1_NAME).map(e => e.stu.id));

      const extraSharedRecs = rawRecords.filter(r => {
        if (!sharedClassNames.has(r.className) || dedicatedDates.has(r.date)) return false;
        // If scoped student login sent only S0042's class, keep those records; otherwise filter to Pratik Sir / explicit S0042 absence
        if (data.scopedStudent && !dedicatedRecs.length) return true;
        if ((r.absentIds || []).some(id => sharedIds.has(id))) return true;
        if (r.teacherId === 'T11' || /pratik/i.test(String(r.note || ''))) return true;
        return false;
      });

      const jenPersonalRecs = dedicatedRecs.concat(extraSharedRecs)
        .map(r => {
          const isAbs = (r.absentIds || []).some(id => aliasIds.indexOf(id) !== -1);
          return Object.assign({}, r, {
            _rawClassName: r.className,
            _rawSubject: r.subject,
            className: UNIFIED_ICSE10_1TO1_NAME,
            subject: DAILY_ATT_SUBJECT,
            absentIds: isAbs ? [canonicalId] : []
          });
        })
        .sort((a, b) => a.date.localeCompare(b.date));

      const myAssigned = [pri, sec].concat(jenEntries).filter(Boolean)
        .map(e => String(e.stu.myAssignedSubjects || '').replace(/\s*,\s*/g, ', ').trim())
        .find(Boolean) || '';
      const mergedIdNo = jenEntries.map(e => String(e.stu.idNo || '').trim()).find(Boolean) || '';
      const mergedOpted = jenEntries.map(e => String(e.stu.optedSubjects || '').trim()).find(Boolean)
        || 'Physics, Chemistry, Mathematics, Biology';

      const unifiedJen = Object.assign({}, pri.stu, {
        id: canonicalId,
        idNo: mergedIdNo,
        name: 'Jenifer Gayen',
        gradeLabel: 'ICSE Class 10',
        optedSubjects: mergedOpted,
        subjects: [DAILY_ATT_SUBJECT],
        studentTeachers: mergedTeachers,
        myAssignedSubjects: myAssigned,
        _isUnified1to1: true,
        _aliasIds: aliasIds,
        _personalRecords: jenPersonalRecs,
        _backendTarget: {
          studentId: pri.stu.id,
          className: pri.cls.name,
          subject: (pri.stu.subjects && pri.stu.subjects[0]) || DAILY_ATT_SUBJECT,
          rawSubjects: Array.isArray(pri.stu.subjects) && pri.stu.subjects.length ? pri.stu.subjects.slice() : [DAILY_ATT_SUBJECT]
        },
        _secondaryBackend: sec ? {
          studentId: sec.stu.id,
          className: sec.cls.name,
          subject: (sec.stu.subjects && sec.stu.subjects[0]) || DAILY_ATT_SUBJECT,
          rawSubjects: Array.isArray(sec.stu.subjects) && sec.stu.subjects.length ? sec.stu.subjects.slice() : [DAILY_ATT_SUBJECT]
        } : null
      });
      if (data.role === 'admin') {
        unifiedJen.phones = mergedPhones;
        if (credSource && credSource.stu) {
          unifiedJen.pin = credSource.stu.pin || pri.stu.pin || '';
          unifiedJen.inviteToken = credSource.stu.inviteToken || pri.stu.inviteToken || '';
        }
      }
      unifiedStudents.push(unifiedJen);
    }

    // Order cleanly: Bhavika, Jenifer Gayen, Sayamee Rai, then any additional ICSE 10 1-to-1 students
    function rankStu(s) {
      const nm = String(s.name || '').trim().toLowerCase();
      if (nm.indexOf('bhavika') === 0) return 1;
      if (nm.indexOf('jenif') === 0) return 2;
      if (nm.indexOf('sayamee') === 0 || nm.indexOf('siami') === 0) return 3;
      return 10;
    }
    unifiedStudents.sort((a, b) => rankStu(a) - rankStu(b) || a.name.localeCompare(b.name));

    const unifiedClassObj = {
      name: UNIFIED_ICSE10_1TO1_NAME,
      classGroup: 'ICSE Class 10',
      batchName: 'One-to-One Tuition',
      programme: 'One-to-One',
      unassignedPool: false,
      startDate: '',
      endDate: '',
      allSubjects: [DAILY_ATT_SUBJECT],
      subjects: [DAILY_ATT_SUBJECT],
      students: unifiedStudents,
      _isUnifiedIcse10OneToOne: true
    };

    // Place unified One-to-One batch right where the first 1-to-1 / ICSE 10 batch stood
    const insertIdx = Math.min(3, nextClasses.length);
    nextClasses.splice(insertIdx, 0, unifiedClassObj);

    // Remap marks for unified students while preserving _rawClassName, _rawSubject, _rawStudentId & _displaySubject!
    const nextMarks = rawMarks.map(m => {
      if (!stuIdRemap.has(m.studentId)) return m;
      const canonId = stuIdRemap.get(m.studentId);
      const canonStu = unifiedStudents.find(s => s.id === canonId);
      const realSub = (m.subject && !isDailyOnlySubjectName(m.subject)) ? m.subject : '';
      return Object.assign({}, m, {
        _rawClassName: m.className,
        _rawSubject: m.subject,
        _rawStudentId: m.studentId,
        _displaySubject: realSub,
        className: UNIFIED_ICSE10_1TO1_NAME,
        subject: DAILY_ATT_SUBJECT,
        studentId: canonId,
        studentName: canonStu ? canonStu.name : m.studentName
      });
    });

    // Remap feedback items for unified students if present
    const nextFeedbacks = Array.isArray(data.feedbacks)
      ? data.feedbacks.map(f => stuIdRemap.has(f.studentId)
          ? Object.assign({}, f, {studentId: stuIdRemap.get(f.studentId), className: UNIFIED_ICSE10_1TO1_NAME})
          : f)
      : data.feedbacks;

    // Remap teacherAttendance display rows for absorbed 1-to-1 ICSE 10 classes while keeping _rawClassName & _rawSubject!
    const nextTA = rawTA
      ? rawTA.map(ta => {
          if (!absorbedClassNames.has(ta.className)) return ta;
          let detail = ta.subjectDetail || '';
          if (!detail && ta.className === ICSE10_WCC_LEGACY_NAME && ta.subject && !isDailyOnlySubjectName(ta.subject)) {
            detail = 'Sayamee Rai (' + ta.subject + ')';
          }
          return Object.assign({}, ta, {
            _rawClassName: ta.className,
            _rawSubject: ta.subject,
            className: UNIFIED_ICSE10_1TO1_NAME,
            subject: DAILY_ATT_SUBJECT,
            subjectDetail: detail
          });
        })
      : rawTA;

    // Build combined date-wise summary records on UNIFIED_ICSE10_1TO1_NAME for quick calendar helpers
    const allDatesMap = new Map();
    unifiedStudents.forEach(stu => {
      (stu._personalRecords || []).forEach(r => {
        if (!allDatesMap.has(r.date)) {
          allDatesMap.set(r.date, {
            date: r.date,
            className: UNIFIED_ICSE10_1TO1_NAME,
            subject: DAILY_ATT_SUBJECT,
            absentIds: [],
            presentIds: [],
            notes: []
          });
        }
        const bucket = allDatesMap.get(r.date);
        if ((r.absentIds || []).indexOf(stu.id) !== -1) {
          if (bucket.absentIds.indexOf(stu.id) === -1) bucket.absentIds.push(stu.id);
        } else {
          if (bucket.presentIds.indexOf(stu.id) === -1) bucket.presentIds.push(stu.id);
        }
        if (r.note && bucket.notes.indexOf(r.note) === -1) bucket.notes.push(r.note);
      });
    });
    const unifiedDateRecords = Array.from(allDatesMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(b => ({
        date: b.date,
        className: UNIFIED_ICSE10_1TO1_NAME,
        subject: DAILY_ATT_SUBJECT,
        absentIds: b.absentIds,
        _presentIds: b.presentIds,
        note: b.notes.join(' \u00b7 ')
      }));

    const keptRecords = rawRecords.filter(r => !absorbedClassNames.has(r.className)).concat(unifiedDateRecords);

    // Deduplicate activeStudents on private student login if both S0042 and S0049 matched
    let nextActiveStudents = data.activeStudents;
    if (Array.isArray(data.activeStudents)) {
      const seenCanon = new Set();
      nextActiveStudents = [];
      data.activeStudents.forEach(as => {
        const cid = stuIdRemap.get(as.id) || as.id;
        if (seenCanon.has(cid)) return;
        seenCanon.add(cid);
        const hitStu = unifiedStudents.find(u => u.id === cid);
        nextActiveStudents.push(hitStu
          ? {id: cid, idNo: hitStu.idNo || as.idNo || '', name: hitStu.name, className: UNIFIED_ICSE10_1TO1_NAME}
          : as);
      });
    }

    return Object.assign({}, data, {
      classes: nextClasses,
      records: keptRecords,
      marks: nextMarks,
      feedbacks: nextFeedbacks,
      teacherAttendance: nextTA,
      activeStudents: nextActiveStudents,
      _rawClasses: rawClasses,
      _rawRecords: rawRecords,
      _rawMarks: rawMarks,
      _icse10UnifiedApplied: true
    });
  }

  function applyPortalData(rawData, initial) {
    const data = unifyIcse10OneToOnePortalData(rawData);
    portalData = data;
    const sess = 'SESSION ' + (data.sessionLabel || '2026–27');
    $('attTeacherSession').textContent = sess;
    $('attParentSession').textContent = sess;

    const allCls = data.classes || [];
    const activeCls = activeClassesForTeaching();
    const teachCls = classesForTeacherPortal();
    let savedSel = {};
    try { savedSel = JSON.parse(localStorage.getItem(STORAGE_LAST_SEL) || '{}') || {}; } catch (e) {}

    if (initial || !allCls.some(c => c.name === admClass)) {
      admClass = allCls[0] ? allCls[0].name : '';
    }
    if (initial || !activeCls.some(c => c.name === pClass)) {
      if (data.scopedStudent && activeCls[0]) {
        pClass = activeCls[0].name;
        pSubject = '__ALL__';
        pStudentId = activeCls[0].students[0] ? activeCls[0].students[0].id : '';
        pProfileSub = '__ALL__';
      } else {
        pClass = activeCls.some(c => c.name === savedSel.className) ? savedSel.className : (activeCls[0] ? activeCls[0].name : '');
        pSubject = '__ALL__';
        pStudentId = '';
        pProfileSub = '__ALL__';
      }
    } else {
      const curParentCls = activeCls.find(c => c.name === pClass);
      if (data.scopedStudent) {
        if (!pStudentId || !curParentCls || !curParentCls.students.some(s => s.id === pStudentId)) {
          pStudentId = (curParentCls && curParentCls.students[0]) ? curParentCls.students[0].id : '';
        }
      } else if (pStudentId && (!curParentCls || !curParentCls.students.some(s => s.id === pStudentId))) {
        pStudentId = '';
      }
    }
    if (initial || !tDate) {
      tDate = data.today || localTodayIso();
    }
    if (initial) {
      tTab = 'attendance';
      tAttDirty = false;
      resetMarksEditorState(tMkState);
      resetMarksEditorState(admMkState);
    }
    if (initial || !teachCls.some(c => c.name === tClass)) {
      if (data.activeTeacher) {
        tClass = teachCls[0] ? teachCls[0].name : '';
      } else {
        tClass = teachCls.some(c => c.name === savedSel.className) ? savedSel.className : (teachCls[0] ? teachCls[0].name : '');
      }
    }
    const tObj = teachCls.find(c => c.name === tClass);
    if (tObj && (!tSubject || tObj.subjects.indexOf(tSubject) === -1)) {
      if (data.activeTeacher) {
        tSubject = tObj.subjects[0] || '';
      } else {
        tSubject = tObj.subjects.indexOf(savedSel.subject) !== -1 ? savedSel.subject : (tObj.subjects[0] || '');
      }
    }

    $('attDataTabs').hidden = Boolean(data.scopedStudent);
    updateAdminFeedbackBadge();

    if (!initial) {
      if (activeScreen === 'admin') renderAdminView();
      else if (activeScreen === 'teacher') renderTeacherView();
      else renderParentView();
    }
  }

  function rememberSelection(className, subject) {
    try { localStorage.setItem(STORAGE_LAST_SEL, JSON.stringify({className, subject})); } catch (e) {}
  }

  function activeClassesForTeaching() {
    return (portalData && portalData.classes || []).filter(c =>
      !isUnassignedPoolBatch(c) &&
      c.students && c.students.length > 0 &&
      c.students.some(s => s.subjects && s.subjects.length > 0)
    ).map(c => ({
      ...c,
      subjects: (c.allSubjects || c.subjects || []).filter(sub => c.students.some(s => s.subjects.indexOf(sub) !== -1))
    }));
  }

  function classesForTeacherPortal() {
    if (portalData && portalData.activeTeacher) {
      return (portalData.classes || []).filter(c => !isUnassignedPoolBatch(c) && (c.subjects || []).length > 0);
    }
    return activeClassesForTeaching();
  }

  // -------------------------------------------------------------------------
  // ADMIN CONTROL PANEL (1. Students & Batches First!)
  // -------------------------------------------------------------------------
  document.querySelectorAll('#attAdminTabs [data-admin-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      admTab = btn.dataset.adminTab;
      showAlert($('attAdminAlert'), '', '');
      renderAdminView();
    });
  });

  document.querySelectorAll('#admProgFilter [data-prog-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      admProgFilter = btn.dataset.progFilter;
      document.querySelectorAll('#admProgFilter [data-prog-filter]').forEach(b => {
        b.classList.toggle('is-active', b.dataset.progFilter === admProgFilter);
      });
      renderAdminStudents();
    });
  });

  function portalBaseUrl() {
    return location.origin + location.pathname.replace(/index\.html$/, '');
  }

  function loadLocalStudentNotes(stuId) {
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_LOCAL_NOTES) || '{}');
      return Array.isArray(all[stuId]) ? all[stuId] : [];
    } catch (e) {
      return [];
    }
  }

  function saveLocalStudentNote(stuId, entry) {
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_LOCAL_NOTES) || '{}');
      const list = Array.isArray(all[stuId]) ? all[stuId] : [];
      list.unshift(entry);
      all[stuId] = list.slice(0, 10);
      localStorage.setItem(STORAGE_LOCAL_NOTES, JSON.stringify(all));
    } catch (e) {}
  }

  function hasCloudFeedbackSupport() {
    return demoMode || Boolean(portalData && Number(portalData.apiVersion) >= 8);
  }

  function updateAdminFeedbackBadge() {
    const tabBtn = $('admFeedbackTabBtn');
    const badge = $('admFeedbackBadge');
    const cloudSupported = hasCloudFeedbackSupport();
    if (tabBtn) tabBtn.hidden = !cloudSupported;
    if (!cloudSupported && admTab === 'feedback') admTab = 'students';
    if (!badge) return;
    const list = (portalData && Array.isArray(portalData.feedbacks)) ? portalData.feedbacks : [];
    const unreadCnt = cloudSupported ? list.filter(f => f.status === 'unread').length : 0;
    badge.textContent = String(unreadCnt);
    badge.hidden = unreadCnt === 0;
  }

  function renderCeoExecutiveChrome() {
    const isCeo = isCeoUnlocked();
    const headingEl = $('attAdminHeading');
    const subEl = $('attAdminSubheading');
    const overviewEl = $('ceoOverviewStrip');
    const setupCard = $('ceoFirstSetupCard');
    const codesTabBtn = $('admCodesTabBtn');

    if (headingEl) {
      headingEl.textContent = isCeo ? 'CEO / Director Control Panel' : 'Admin Panel — Students & Attendance';
    }
    if (subEl) {
      subEl.hidden = false;
      subEl.textContent = isCeo
        ? 'Full institute authority: faculty codes, student deletions, PIN resets, test deletions, batches, and security PINs.'
        : 'Day-to-day operations: manage classes & batches, add or update students, mobile numbers, attendance, holidays, and test marks.';
    }
    if (codesTabBtn) {
      codesTabBtn.textContent = isCeo ? '3. Codes & Security' : '3. Login Directory';
    }

    if (!isCeo) {
      if (overviewEl) overviewEl.hidden = true;
      if (setupCard) setupCard.hidden = true;
      return;
    }

    const ac = (portalData && portalData.adminConfig) || {};
    const separatePinActive = isCeoCloudMarker(ac.parentCode);
    if (setupCard) setupCard.hidden = separatePinActive;

    if (overviewEl) {
      overviewEl.hidden = false;
      overviewEl.replaceChildren();
      const activeClasses = (portalData.classes || []).filter(c => !isUnassignedPoolBatch(c));
      const activeStu = activeClasses.reduce((s, c) => s + ((c.students || []).length), 0);
      const totalPhones = activeClasses.reduce((s, c) => s + (c.students || []).reduce((n, st) => n + ((st.phones || []).length), 0), 0);
      const tchrCount = getTeachers().length;
      const conductedCount = Array.isArray(portalData.teacherAttendance) ? portalData.teacherAttendance.length : 0;

      const makeCell = (lbl, val, sub) => {
        const d = el('div', 'att-ceo-cell');
        d.append(el('span', '', lbl), el('strong', '', val), el('small', '', sub));
        return d;
      };

      overviewEl.append(
        makeCell('Active Students', String(activeStu), activeClasses.filter(c => (c.students || []).length > 0).length + ' active batches'),
        makeCell('Registered Phones', String(totalPhones), 'Parent & student mobile numbers'),
        makeCell('Faculty & Classes', tchrCount + ' Teachers', conductedCount + (conductedCount === 1 ? ' class session logged' : ' class sessions logged')),
        makeCell('Security Mode', separatePinActive ? 'CEO PIN Active' : 'Setup Pending', separatePinActive ? 'Office Admin restricted' : 'Set separate PINs below')
      );
    }
  }

  function renderAdminView() {
    if (!portalData) return;
    renderCeoExecutiveChrome();
    updateAdminFeedbackBadge();
    if ($('admBackendUpgradeNotice')) {
      $('admBackendUpgradeNotice').hidden = demoMode || (Number(portalData.apiVersion) >= 7);
    }
    document.querySelectorAll('#attAdminTabs [data-admin-tab]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.adminTab === admTab);
    });
    $('adminTabStudents').hidden = admTab !== 'students';
    $('adminTabTeachers').hidden = admTab !== 'teachers';
    $('adminTabCodes').hidden = admTab !== 'codes';
    $('adminTabHolidays').hidden = admTab !== 'holidays';
    $('adminTabMarks').hidden = admTab !== 'marks';
    if ($('adminTabFeedback')) $('adminTabFeedback').hidden = admTab !== 'feedback';

    if (admTab === 'students') renderAdminStudents();
    else if (admTab === 'teachers') renderAdminTeachers();
    else if (admTab === 'codes') renderAdminCodes();
    else if (admTab === 'holidays') renderAdminHolidays();
    else if (admTab === 'marks') renderAdminMarks();
    else if (admTab === 'feedback') renderAdminFeedback();
  }

  function applyLocalTeacherMutation(payload) {
    const list = getTeachers().slice();
    if (payload.action === 'save_teacher') {
      const nm = String(payload.name || '').trim();
      const subTxt = String(payload.subjectsText || '').trim();
      const tCode = String(payload.teacherCode || '').trim().toUpperCase();
      if (!nm || !subTxt) return {ok: false, message: 'Enter teacher name and subject(s) taught.'};
      const ql = cleanQualification(payload.qualification);
      const assigns = Array.isArray(payload.assignments) ? payload.assignments : [];
      const ex = payload.teacherId ? list.find(t => t.id === payload.teacherId) : null;
      if (ex) {
        ex.name = nm;
        if (tCode) ex.code = tCode;
        ex.qualification = ql;
        ex.subjectsText = subTxt;
        ex.assignments = assigns;
      } else {
        list.push({id: 'T' + String(Date.now()).slice(-6), code: tCode, name: nm, qualification: ql, subjectsText: subTxt, assignments: assigns});
      }
      saveLocalTeachers(list);
      if (portalData) portalData.teachers = list;
      return {ok: true, localApplied: true, notice: 'Saved teacher: ' + nm + '.'};
    }
    if (payload.action === 'remove_teacher') {
      const filtered = list.filter(t => t.id !== payload.teacherId);
      saveLocalTeachers(filtered);
      if (portalData) portalData.teachers = filtered;
      return {ok: true, localApplied: true, notice: 'Removed teacher.'};
    }
    return null;
  }

  const CEO_ONLY_MUTATIONS = new Set([
    'remove_student',
    'reset_student_pin',
    'save_teacher',
    'remove_teacher',
    'remove_teacher_attendance',
    'remove_holiday',
    'delete_test_marks',
    'update_codes'
  ]);

  async function runAdminMutation(payload) {
    if (busy) return null;
    if (CEO_ONLY_MUTATIONS.has(payload.action) && !isCeoUnlocked()) {
      showAlert($('attAdminAlert'), 'error', 'This critical action is restricted to CEO / Director Login.');
      return {ok: false, message: 'CEO Login required.'};
    }
    if (payload.action === 'delete_class' && !isCeoUnlocked()) {
      const targetCls = ((portalData && portalData.classes) || []).find(c => c.name === payload.className);
      const stuCount = targetCls && Array.isArray(targetCls.students) ? targetCls.students.length : 0;
      if (stuCount > 0) {
        showAlert($('attAdminAlert'), 'error', 'Cannot delete "' + payload.className + '" in Office Admin because it has ' + stuCount + (stuCount === 1 ? ' enrolled student' : ' enrolled students') + '. Reassign its students first, or use CEO / Director Login.');
        return {ok: false, message: 'Batch is not empty.'};
      }
    }
    const wasCeo = isCeoUnlocked();
    busy = true;
    showAlert($('attAdminAlert'), '', '');
    let res = await apiPost({...payload, code: activeCode});
    busy = false;
    if ((!res || !res.ok) && res && /unknown admin action/i.test(String(res.message || '')) &&
        (payload.action === 'save_teacher' || payload.action === 'remove_teacher')) {
      const localRes = applyLocalTeacherMutation(payload);
      if (localRes && localRes.ok) {
        if (wasCeo) unlockedRole = 'ceo';
        renderAdminView();
        showAlert($('attAdminAlert'), 'ok', localRes.notice);
        return localRes;
      }
    }
    if (!res || !res.ok) {
      showAlert($('attAdminAlert'), 'error', (res && res.message) || 'Could not save changes.');
      return res;
    }
    if (wasCeo) unlockedRole = 'ceo';
    if (res.teachers && Array.isArray(res.teachers)) saveLocalTeachers(res.teachers);
    if (res.savedClassName) admClass = res.savedClassName;
    applyPortalData(res, false);
    if (res.notice) showAlert($('attAdminAlert'), 'ok', res.notice);
    return res;
  }

  // Admin Tab 1: Students & Batches (with Per-Student Batch, Subject & Teacher Assignment)
  function buildStudentTeachersPicker(containerEl, selectedList) {
    if (!containerEl) return;
    containerEl.replaceChildren();
    const selArr = Array.isArray(selectedList) ? selectedList : [];
    const teachers = getTeachers();
    if (!teachers.length) {
      containerEl.append(el('div', 'att-help-line', 'Add teachers in "2. Teachers & Codes" first.'));
      return;
    }
    teachers.forEach(t => {
      const hit = selArr.find(x => x.teacherId === t.id) || null;
      const item = el('div', 'att-stu-tchr-item' + (hit ? ' is-checked' : ''));
      item.dataset.teacherId = t.id;
      item.dataset.teacherName = t.name;

      const top = el('label', 'att-stu-tchr-top');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(hit);
      const tDom = makeTeacherDom(t);
      top.append(cb, tDom);

      const subInp = document.createElement('input');
      subInp.type = 'text';
      subInp.className = 'att-stu-tchr-sub';
      subInp.maxLength = 140;
      subInp.placeholder = t.subjectsText
        ? ('Subject(s) taught (e.g. ' + t.subjectsText + ')')
        : 'Subject(s) taught to this student';
      subInp.value = hit ? (hit.subjects || '') : '';

      cb.addEventListener('change', () => {
        item.classList.toggle('is-checked', cb.checked);
        if (cb.checked && !subInp.value.trim() && t.subjectsText) {
          subInp.value = t.subjectsText;
        }
      });
      subInp.addEventListener('input', () => {
        if (subInp.value.trim() && !cb.checked) {
          cb.checked = true;
          item.classList.add('is-checked');
        }
      });

      item.append(top, subInp);
      containerEl.append(item);
    });
  }

  function readStudentTeachersPicker(containerEl) {
    if (!containerEl) return [];
    const out = [];
    containerEl.querySelectorAll('.att-stu-tchr-item').forEach(item => {
      const cb = item.querySelector('input[type="checkbox"]');
      const subInp = item.querySelector('.att-stu-tchr-sub');
      if (cb && cb.checked) {
        out.push({
          teacherId: item.dataset.teacherId,
          teacherName: item.dataset.teacherName || '',
          subjects: subInp ? subInp.value.trim() : ''
        });
      }
    });
    return out;
  }

  function buildStudentAssignedTeachersCell(stu, cls) {
    const td = el('td', 'col-left');
    const stuTchrs = stu && Array.isArray(stu.studentTeachers) ? stu.studentTeachers : [];
    if (stuTchrs.length > 0) {
      stuTchrs.forEach((st, i) => {
        if (i > 0) td.append(document.createTextNode(' · '));
        const tObj = getTeachers().find(x => x.id === st.teacherId);
        const nm = (tObj && tObj.name) || st.teacherName || 'Teacher';
        const b = el('strong', '', nm);
        b.style.fontWeight = '700';
        td.append(b);
        if (st.subjects) {
          const sp = el('span', '', ' (' + st.subjects + ')');
          sp.style.color = '#111827';
          sp.style.fontSize = '13.5px';
          td.append(sp);
        }
      });
      return td;
    }
    if (isStudentPendingAssignment(stu, cls)) {
      td.append(el('span', 'att-pending-pill', 'Pending Assignment'));
      return td;
    }
    const seenNames = [];
    (stu.subjects || []).forEach(sub => {
      teachersForClassSubject(cls, sub).forEach(m => {
        if (m.teacher && seenNames.indexOf(m.teacher.name) === -1) {
          seenNames.push(m.teacher.name);
        }
      });
    });
    if (seenNames.length) {
      const sp = el('span', '', seenNames.join(', '));
      sp.style.fontSize = '13.5px';
      sp.style.color = '#111827';
      td.append(sp);
    } else {
      td.append(el('span', 'badge-na', '—'));
    }
    return td;
  }

  function filteredAdminClasses() {
    const all = portalData.classes || [];
    if (admProgFilter === 'ALL') return all;
    return all.filter(c => (c.programme || 'Regular') === admProgFilter);
  }

  function renderAdminStudents() {
    const allClasses = portalData.classes || [];
    const totalStudents = allClasses.reduce((sum, c) => sum + ((c.students || []).length), 0);
    const pendingStudents = allClasses.reduce((sum, c) =>
      sum + (c.students || []).filter(s => isStudentPendingAssignment(s, c)).length, 0);

    $('admTotalSummary').textContent = allClasses.length + ' Classes / Batches configured · ' +
      totalStudents + (totalStudents === 1 ? ' Student enrolled' : ' Students enrolled') +
      (pendingStudents ? (' · ' + pendingStudents + ' pending teacher/batch assignment') : '');

    if ($('admUnassignedScopeBtn')) {
      $('admUnassignedScopeBtn').textContent = 'Pending Assignment (' + pendingStudents + ')';
    }

    const visibleClasses = filteredAdminClasses();
    const pills = $('admClassPills');
    pills.replaceChildren();

    if (!visibleClasses.some(c => c.name === admClass)) {
      admClass = visibleClasses[0] ? visibleClasses[0].name : '';
    }

    visibleClasses.forEach(c => {
      const count = (c.students || []).length;
      const b = el('button', 'att-pill' + (c.name === admClass ? ' is-active' : ''), c.name + ' (' + count + ')');
      b.type = 'button';
      b.addEventListener('click', () => {
        const changed = admClass !== c.name;
        admClass = c.name;
        if (admRosterScope === 'unassigned') admRosterScope = 'batch';
        editingStudentId = '';
        if (changed) {
          if ($('admStuNames')) $('admStuNames').value = '';
          if ($('admStuPhone')) $('admStuPhone').value = '';
          if ($('admStuGrade')) $('admStuGrade').value = '';
          if ($('admStuOptedSubs')) $('admStuOptedSubs').value = '';
        }
        $('admClassForm').hidden = true;
        renderAdminStudents();
      });
      pills.append(b);
    });

    const isCeo = isCeoUnlocked();
    const cObj = allClasses.find(c => c.name === admClass);
    if ($('admNewClassBtn')) $('admNewClassBtn').hidden = false;
    $('admEditClassBtn').hidden = !cObj || Boolean(cObj._isUnifiedIcse10OneToOne);
    $('admAddStuCard').hidden = !cObj;
    $('admRosterCard').hidden = !allClasses.length;
    renderFacultyStrip($('admBatchFacultyBar'), cObj, '__ALL__', isCeo);

    const addSel = $('admAddClassSelect');
    if (addSel) {
      addSel.replaceChildren();
      allClasses.forEach(c => {
        const count = (c.students || []).length;
        addSel.append(new Option(c.name + ' (' + count + ' enrolled)', c.name, c.name === admClass, c.name === admClass));
      });
    }

    if (!cObj) {
      pills.append(el('div', 'att-empty', 'No batches in this filter. Click "+ Add New Class / Batch" above.'));
      if (allClasses.length) renderAdminBatchRoster(null);
      return;
    }

    $('admAddStuHeading').textContent = 'Add Student Names to ' + cObj.name;
    const dailyOnly = isDailyOnlyBatch(cObj);
    const unassignedPool = isUnassignedPoolBatch(cObj);
    if ($('admStuSubjectsField')) $('admStuSubjectsField').hidden = dailyOnly;
    if ($('admStuDailyNote')) $('admStuDailyNote').hidden = !dailyOnly;
    if ($('admCheckAllSubsBtn')) $('admCheckAllSubsBtn').hidden = dailyOnly;
    if ($('admStuIndividualMeta')) $('admStuIndividualMeta').hidden = !dailyOnly;
    if ($('admAddStuTeacherField')) {
      $('admAddStuTeacherField').hidden = !(dailyOnly && !unassignedPool);
      if (dailyOnly && !unassignedPool && $('admAddStuTeacherRows')) {
        buildStudentTeachersPicker($('admAddStuTeacherRows'), []);
      }
    }

    const checks = $('admStuSubjectChecks');
    checks.replaceChildren();
    (cObj.allSubjects || cObj.subjects || []).forEach(sub => {
      const lbl = el('label', 'att-check-chip');
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.value = sub;
      inp.checked = true;
      lbl.append(inp, document.createTextNode(sub));
      checks.append(lbl);
    });

    renderAdminBatchRoster(cObj);
  }

  function buildStudentInviteUrl(stu) {
    const base = portalBaseUrl();
    const q = new URLSearchParams();
    if (stu && stu.inviteToken) q.set('s', stu.inviteToken);
    if (!demoMode && !GAS_URL_RE.test(String(cfg.ATTENDANCE_API_URL || '').trim())) {
      const m = resolveEndpoint().match(GAS_URL_RE);
      if (m && m[1]) q.set('sync', m[1]);
    }
    const qs = q.toString();
    return base + (qs ? '?' + qs : '');
  }

  function buildStudentParentWhatsappMsg(stu, clsName) {
    const phones = Array.isArray(stu.phones) ? stu.phones : [];
    const pin = String(stu.pin || '').trim();
    const manualUrl = buildManualUrl('parent');
    const oneTapUrl = stu.inviteToken ? buildStudentInviteUrl(stu) : '';
    const lines = [
      'Ascend Coaching Institute — My Ascend (Student Progress, Attendance & Learning Portal)',
      'Student: ' + stu.name + (stu.idNo ? (' (' + stu.idNo + ')') : '') + (clsName ? (' · ' + clsName) : '')
    ];
    if (oneTapUrl) {
      lines.push('', '1-Tap Direct Login (remembers your phone automatically):', oneTapUrl);
    }
    lines.push('', 'Or sign in anytime at ' + manualUrl);
    if (phones.length) {
      lines.push('Registered Mobile: ' + phones.map(formatPhoneDisplay).join(', '));
    }
    if (pin) {
      lines.push('4-Digit Student PIN: ' + pin);
    }
    return lines.join('\n');
  }

  function buildStudentLoginCredentialsCell(stu, cObj) {
    const td = el('td', 'col-left');
    const phones = Array.isArray(stu.phones) ? stu.phones : [];
    const topWrap = el('div', '');
    topWrap.style.display = 'flex';
    topWrap.style.alignItems = 'center';
    topWrap.style.gap = '5px';
    topWrap.style.flexWrap = 'wrap';

    if (phones.length) {
      phones.forEach(ph => {
        topWrap.append(el('span', 'att-phone-chip', formatPhoneDisplay(ph)));
      });
    } else {
      const addPhBtn = el('button', 'att-pending-pill', '+ Add Mobile');
      addPhBtn.type = 'button';
      addPhBtn.style.cursor = 'pointer';
      addPhBtn.title = 'Click to add Parent / Student mobile number(s)';
      addPhBtn.addEventListener('click', () => {
        editingStudentId = stu.id;
        focusPhonesOnOpenId = stu.id;
        renderAdminBatchRoster(cObj);
      });
      topWrap.append(addPhBtn);
    }

    if (stu.pin) {
      topWrap.append(el('span', 'att-pin-pill', 'PIN: ' + stu.pin));
    }
    td.append(topWrap);
    return td;
  }

  function renderAdminBatchRoster(cObj) {
    const allClasses = portalData.classes || [];
    const effectiveScope = (!cObj && admRosterScope === 'batch') ? 'all' : admRosterScope;
    document.querySelectorAll('#admRosterScopeBar [data-roster-scope]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.rosterScope === effectiveScope);
    });

    const rawEntries = [];
    if (effectiveScope === 'unassigned') {
      allClasses.forEach(c => {
        (c.students || []).forEach(s => {
          if (isStudentPendingAssignment(s, c)) rawEntries.push({stu: s, cls: c});
        });
      });
    } else if (effectiveScope === 'all') {
      allClasses.forEach(c => {
        (c.students || []).forEach(s => rawEntries.push({stu: s, cls: c}));
      });
    } else if (cObj) {
      (cObj.students || []).forEach(s => rawEntries.push({stu: s, cls: cObj}));
    }

    const qDigits = admRosterQuery.replace(/\D+/g, '');
    const entries = rawEntries.filter(({stu, cls}) =>
      !admRosterQuery ||
      stu.name.toLowerCase().indexOf(admRosterQuery) !== -1 ||
      cls.name.toLowerCase().indexOf(admRosterQuery) !== -1 ||
      String(stu.idNo || '').toLowerCase().indexOf(admRosterQuery) !== -1 ||
      String(stu.gradeLabel || '').toLowerCase().indexOf(admRosterQuery) !== -1 ||
      (qDigits.length >= 3 && (stu.phones || []).some(p => p.indexOf(qDigits) !== -1))
    );

    const scopeLabel = effectiveScope === 'unassigned'
      ? 'Pending Batch / Teacher Assignment'
      : (effectiveScope === 'all' ? 'All Classes & Batches' : cObj.name);
    $('admRosterHeading').textContent = 'Student List — ' + scopeLabel + ' (' + rawEntries.length + (rawEntries.length === 1 ? ' Student)' : ' Students)');

    const box = $('admRosterList');
    box.replaceChildren();
    if (!rawEntries.length) {
      box.append(el('div', 'att-empty', effectiveScope === 'unassigned'
        ? 'All students currently have a batch and teacher assignment.'
        : (effectiveScope === 'all'
          ? 'No students enrolled in any batch yet. Select a Class & Batch above, write or paste student names, and click "+ Add Student(s) to Batch".'
          : 'No students listed in ' + cObj.name + ' yet. Write or paste student names in the box above and click "+ Add Student(s) to Batch".')));
      return;
    }
    if (!entries.length) {
      box.append(el('div', 'att-empty', 'No student matching "' + admRosterQuery + '" in ' + scopeLabel + '.'));
      return;
    }

    const wrap = el('div', 'att-table-wrap');
    const table = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student Name'),
      el('th', 'col-left', 'Class / Batch'),
      el('th', 'col-left', (effectiveScope === 'batch' && cObj && isDailyOnlyBatch(cObj)) ? 'Mode / Opted Subjects' : 'Subjects / Mode'),
      el('th', 'col-left', 'Assigned Teacher(s)'),
      el('th', 'col-left', 'Mobile(s) & 4-Digit PIN'),
      el('th', '', 'Actions')
    );
    thead.append(hr);

    const tbody = el('tbody');
    entries.forEach(({stu, cls}, idx) => {
      const parsed = splitClassBatch(cls.name);
      const classLabel = cls.classGroup || parsed.classGroup || cls.name;
      const batchLabel = (cls.batchName !== undefined ? cls.batchName : parsed.batchName) || '';
      const pending = isStudentPendingAssignment(stu, cls);

      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(document.createTextNode(stu.name));
      if (stu.idNo) {
        nameTd.append(el('span', 'att-grade-tag', stu.idNo));
      }
      if (stu.gradeLabel) {
        nameTd.append(el('span', 'att-grade-tag', stu.gradeLabel));
      }

      const clsTd = el('td', 'col-left');
      clsTd.append(el('strong', '', classLabel));
      if (batchLabel) {
        const bSub = el('div', '', batchLabel);
        bSub.style.fontSize = '13.5px';
        bSub.style.color = '#111827';
        clsTd.append(bSub);
      }

      const subTd = el('td', 'col-left');
      subTd.append(document.createTextNode(formatStudentSubjectsLabel(stu, cls)));
      if (isDailyOnlyBatch(cls) && stu.optedSubjects) {
        const optLine = el('div', '', 'Opted: ' + stu.optedSubjects);
        optLine.style.fontSize = '13.5px';
        optLine.style.color = '#111827';
        optLine.style.marginTop = '2px';
        subTd.append(optLine);
      }

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        nameTd,
        clsTd,
        subTd,
        buildStudentAssignedTeachersCell(stu, cls),
        buildStudentLoginCredentialsCell(stu, cObj)
      );

      const actTd = el('td');
      const actWrap = el('div', 'att-roster-actions');
      const phones = Array.isArray(stu.phones) ? stu.phones : [];

      if (!isUnassignedPoolBatch(cls)) {
        if (phones.length && /^\d{10}$/.test(phones[0])) {
          const waLink = document.createElement('a');
          waLink.className = 'att-wa-btn';
          waLink.href = 'https://wa.me/91' + phones[0] + '?text=' + encodeURIComponent(buildStudentParentWhatsappMsg(stu, cls.name));
          waLink.target = '_blank';
          waLink.rel = 'noopener';
          waLink.textContent = 'WhatsApp';
          waLink.title = 'Send private login link & PIN to ' + formatPhoneDisplay(phones[0]) + ' on WhatsApp';
          actWrap.append(waLink);
        } else if (stu.pin || stu.inviteToken) {
          const cpBtn = el('button', 'att-sm-btn', 'Copy Login');
          cpBtn.type = 'button';
          cpBtn.addEventListener('click', ev => copyText(buildStudentParentWhatsappMsg(stu, cls.name), ev.currentTarget));
          actWrap.append(cpBtn);
        }
      }

      const editLabel = editingStudentId === stu.id ? 'Close' : (pending ? 'Assign' : 'Edit');
      const editBtn = el('button', pending && editingStudentId !== stu.id ? 'btn btn-primary att-compact-btn' : 'att-sm-btn', editLabel);
      editBtn.type = 'button';
      if (pending && editingStudentId !== stu.id) {
        editBtn.style.height = '30px';
        editBtn.style.padding = '0 10px';
        editBtn.style.fontSize = '12px';
      }
      editBtn.addEventListener('click', () => {
        editingStudentId = editingStudentId === stu.id ? '' : stu.id;
        renderAdminBatchRoster(cObj);
      });

      actWrap.append(editBtn);
      if (isCeoUnlocked()) {
        const delBtn = el('button', 'att-sm-btn', 'Remove');
        delBtn.type = 'button';
        delBtn.style.color = '#b91c1c';
        delBtn.addEventListener('click', () => {
          if (window.confirm('Permanently remove ' + stu.name + ' from ' + cls.name + '?')) {
            runAdminMutation({action: 'remove_student', studentId: stu.id});
          }
        });
        actWrap.append(delBtn);
      }
      actTd.append(actWrap);
      tr.append(actTd);
      tbody.append(tr);

      // Inline Edit / Assign Panel Row
      if (editingStudentId === stu.id) {
        const editTr = el('tr');
        const editTd = document.createElement('td');
        editTd.colSpan = 7;
        editTd.style.textAlign = 'left';
        editTd.style.background = '#f9fafc';
        editTd.append(buildStudentEditBox(stu, cls));
        editTr.append(editTd);
        tbody.append(editTr);
      }
    });

    table.append(thead, tbody);
    wrap.append(table);
    box.append(wrap);
  }

  function buildStudentEditBox(stu, currentClassObj) {
    const panel = el('div', 'att-stu-edit-box');
    const grid = el('div', 'att-controls-grid');
    grid.style.gridTemplateColumns = '1.15fr 1.3fr .85fr .75fr';

    const nameCtrl = el('div', 'att-control');
    const nameLbl = el('label', '', 'Student Name');
    const nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.value = stu.name;
    nameCtrl.append(nameLbl, nameInp);

    const clsCtrl = el('div', 'att-control');
    const clsLbl = el('label', '', 'Assign to Class & Batch');
    const clsSel = document.createElement('select');
    (portalData.classes || []).forEach(c => {
      const opt = new Option(c.name, c.name, c.name === currentClassObj.name, c.name === currentClassObj.name);
      clsSel.append(opt);
    });
    clsCtrl.append(clsLbl, clsSel);

    const idNoCtrl = el('div', 'att-control');
    idNoCtrl.append(el('label', '', 'Student ID No. (optional)'));
    const idNoInp = document.createElement('input');
    idNoInp.type = 'text';
    idNoInp.maxLength = 28;
    idNoInp.placeholder = 'e.g. ASC-26-1014';
    idNoInp.value = stu.idNo || '';
    idNoCtrl.append(idNoInp);

    const gradeCtrl = el('div', 'att-control');
    const gradeLbl = el('label', '', 'Class / Board Tag (opt.)');
    const gradeInp = document.createElement('input');
    gradeInp.type = 'text';
    gradeInp.maxLength = 60;
    gradeInp.placeholder = 'e.g. ICSE Class 10';
    gradeInp.value = stu.gradeLabel || '';
    gradeCtrl.append(gradeLbl, gradeInp);

    grid.append(nameCtrl, clsCtrl, idNoCtrl, gradeCtrl);

    const isCeo = isCeoUnlocked();
    const loginGrid = el('div', 'att-controls-grid');
    loginGrid.style.gridTemplateColumns = isCeo ? '1.6fr .7fr auto' : '1.7fr .6fr';
    loginGrid.style.marginTop = '10px';

    const phonesCtrl = el('div', 'att-control');
    phonesCtrl.append(el('label', '', 'Registered Mobile Number(s) — Parent, Student, Alternate (comma-separated)'));
    const phonesInp = document.createElement('input');
    phonesInp.type = 'text';
    phonesInp.maxLength = 120;
    phonesInp.placeholder = 'e.g. 9832803362, 7908482822';
    phonesInp.value = Array.isArray(stu.phones) ? stu.phones.join(', ') : '';
    phonesCtrl.append(phonesInp);

    const pinCtrl = el('div', 'att-control');
    pinCtrl.append(el('label', '', isCeo ? '4-Digit Student PIN' : '4-Digit PIN (CEO-managed)'));
    const pinInp = document.createElement('input');
    pinInp.type = 'text';
    pinInp.inputMode = 'numeric';
    pinInp.maxLength = 8;
    pinInp.placeholder = '4 digits';
    pinInp.value = stu.pin || '';
    if (!isCeo) {
      pinInp.readOnly = true;
      pinInp.style.background = '#f3f4f6';
    }
    pinCtrl.append(pinInp);

    loginGrid.append(phonesCtrl, pinCtrl);
    if (isCeo) {
      const resetPinWrap = el('div', 'att-control');
      const resetPinBtn = el('button', 'att-sm-btn', 'New PIN & Reset Devices');
      resetPinBtn.type = 'button';
      resetPinBtn.style.height = '48px';
      resetPinBtn.title = 'Generate a fresh 4-digit PIN and sign out any previously remembered phones for this student';
      resetPinBtn.addEventListener('click', async () => {
        if (!window.confirm('Generate a new 4-digit PIN for ' + stu.name + ' and sign out previously remembered phones?')) return;
        const priId = (stu._backendTarget && stu._backendTarget.studentId) ? stu._backendTarget.studentId : stu.id;
        const rRes = await runAdminMutation({action: 'reset_student_pin', studentId: priId});
        if (rRes && rRes.ok && stu._secondaryBackend && stu._secondaryBackend.studentId) {
          let freshPin = '';
          ((portalData && portalData._rawClasses) || []).forEach(rc => {
            (rc.students || []).forEach(rs => { if (rs.id === priId && rs.pin) freshPin = rs.pin; });
          });
          if (/^\d{4,8}$/.test(freshPin)) {
            await runAdminMutation({
              action: 'update_student',
              studentId: stu._secondaryBackend.studentId,
              idNo: stu.idNo || '',
              name: stu.name,
              className: stu._secondaryBackend.className,
              subjects: stu._secondaryBackend.rawSubjects || [DAILY_ATT_SUBJECT],
              phones: Array.isArray(stu.phones) ? stu.phones : [],
              gradeLabel: stu.gradeLabel || 'ICSE Class 10',
              optedSubjects: stu.optedSubjects || '',
              pin: freshPin
            });
          }
        }
      });
      resetPinWrap.append(resetPinBtn);
      loginGrid.append(resetPinWrap);
    }

    if (focusPhonesOnOpenId === stu.id) {
      focusPhonesOnOpenId = '';
      setTimeout(() => phonesInp.focus(), 40);
    }

    const optedCtrl = el('div', 'att-control');
    optedCtrl.style.marginTop = '10px';
    optedCtrl.append(el('label', '', 'Opted Subjects (for reference — attendance stays Daily-Only for 1-to-1)'));
    const optedInp = document.createElement('input');
    optedInp.type = 'text';
    optedInp.maxLength = 160;
    optedInp.placeholder = 'e.g. Physics, Chemistry, Mathematics, Biology';
    optedInp.value = stu.optedSubjects || '';
    optedCtrl.append(optedInp);

    const subField = el('div', 'att-field');
    subField.style.marginTop = '10px';
    subField.style.marginBottom = '10px';
    subField.append(el('span', '', 'Enrolled Subjects:'));
    const subRow = el('div', 'att-check-row');
    subField.append(subRow);

    const tchrField = el('div', 'att-field');
    tchrField.style.marginTop = '12px';
    tchrField.style.marginBottom = '12px';
    const tchrLabel = el('span', '', 'Assign Teacher(s) & Subject(s) for This Student:');
    const tchrGrid = el('div', 'att-stu-tchr-grid');
    tchrGrid.style.marginTop = '6px';
    buildStudentTeachersPicker(tchrGrid, stu.studentTeachers || []);
    tchrField.append(tchrLabel, tchrGrid);

    function populateEditSubjects(targetClassName, keepSelected) {
      subRow.replaceChildren();
      const targetObj = (portalData.classes || []).find(c => c.name === targetClassName) || currentClassObj;
      const avail = targetObj.allSubjects || targetObj.subjects || [];
      const dailyOnly = isDailyOnlyBatch(targetObj);
      const unassignedPool = isUnassignedPoolBatch(targetObj);
      subField.hidden = dailyOnly;
      optedCtrl.hidden = !dailyOnly;
      tchrLabel.textContent = dailyOnly
        ? (unassignedPool
          ? 'Assign Teacher(s) & Subject(s) (remember to also switch "Assign to Class & Batch" above out of Unassigned):'
          : 'Assign 1-to-1 Teacher(s) & Their Subject(s) for This Student:')
        : 'Optional Per-Student Teacher Override (leave unticked to use standard batch subject teachers):';
      avail.forEach(sub => {
        const chip = el('label', 'att-check-chip');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = sub;
        cb.checked = dailyOnly ? true : (keepSelected ? keepSelected.indexOf(sub) !== -1 : true);
        chip.append(cb, document.createTextNode(sub));
        subRow.append(chip);
      });
    }

    populateEditSubjects(currentClassObj.name, stu.subjects || []);
    clsSel.addEventListener('change', () => {
      populateEditSubjects(clsSel.value, null);
    });

    const btnRow = el('div', 'att-btn-group');
    btnRow.style.justifyContent = 'flex-end';
    const cancelBtn = el('button', 'att-sm-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      editingStudentId = '';
      renderAdminBatchRoster(currentClassObj);
    });
    const saveBtn = el('button', 'btn btn-primary att-compact-btn', 'Save Student & Login Access');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', async () => {
      const targetObj = (portalData.classes || []).find(c => c.name === clsSel.value) || currentClassObj;
      const chosenTeachers = readStudentTeachersPicker(tchrGrid);
      if (isUnassignedPoolBatch(targetObj) && chosenTeachers.length > 0) {
        showAlert($('attAdminAlert'), 'error', 'Please also change "Assign to Class & Batch" from "' + UNASSIGNED_CLASS_NAME + '" to the student\'s active course (e.g. "' + ONE_TO_ONE_CLASS_NAME + '" or a batch) so their assigned teacher(s) can see them.');
        clsSel.focus();
        return;
      }
      const cleanPinVal = pinInp.value.replace(/\s+/g, '');
      if (cleanPinVal && !/^\d{4,8}$/.test(cleanPinVal)) {
        showAlert($('attAdminAlert'), 'error', 'Student PIN must be 4 to 8 digits (e.g. 4827).');
        pinInp.focus();
        return;
      }
      const chosen = Array.from(subRow.querySelectorAll('input:checked')).map(i => i.value);
      const stayingInUnified = Boolean(currentClassObj && currentClassObj._isUnifiedIcse10OneToOne && clsSel.value === UNIFIED_ICSE10_1TO1_NAME && stu._backendTarget);
      const backendClsName = stayingInUnified ? stu._backendTarget.className : clsSel.value;
      const backendSubs = stayingInUnified
        ? (Array.isArray(stu._backendTarget.rawSubjects) && stu._backendTarget.rawSubjects.length ? stu._backendTarget.rawSubjects : [DAILY_ATT_SUBJECT])
        : chosen;
      const backendStuId = (stu._backendTarget && stu._backendTarget.studentId) ? stu._backendTarget.studentId : stu.id;
      const parsedPhones = parsePhoneList(phonesInp.value);

      const updatePayload = {
        action: 'update_student',
        studentId: backendStuId,
        idNo: idNoInp.value.trim(),
        name: nameInp.value,
        className: backendClsName,
        subjects: backendSubs,
        phones: parsedPhones,
        gradeLabel: gradeInp.value.trim() || (stayingInUnified ? 'ICSE Class 10' : ''),
        optedSubjects: optedInp.value.trim(),
        studentTeachers: chosenTeachers
      };
      const syncDualBackend = Boolean(stayingInUnified && stu._secondaryBackend && stu._secondaryBackend.studentId);
      const syncPin = (isCeo && cleanPinVal) ? cleanPinVal : String(stu.pin || '').trim();
      if (isCeo && cleanPinVal) {
        updatePayload.pin = cleanPinVal;
      } else if (syncDualBackend && /^\d{4,8}$/.test(syncPin)) {
        updatePayload.pin = syncPin;
      }
      const res = await runAdminMutation(updatePayload);
      // Keep Jenifer's legacy secondary record (S0042) phone/PIN/ID synced if present so parent phone+PIN login returns both!
      if (res && res.ok && syncDualBackend) {
        const secPayload = {
          action: 'update_student',
          studentId: stu._secondaryBackend.studentId,
          idNo: idNoInp.value.trim(),
          name: nameInp.value,
          className: stu._secondaryBackend.className,
          subjects: stu._secondaryBackend.rawSubjects || [DAILY_ATT_SUBJECT],
          phones: parsedPhones,
          gradeLabel: gradeInp.value.trim() || 'ICSE Class 10',
          optedSubjects: optedInp.value.trim()
        };
        if (/^\d{4,8}$/.test(syncPin)) secPayload.pin = syncPin;
        await runAdminMutation(secPayload);
      }
      if (res && res.ok) {
        editingStudentId = '';
        renderAdminStudents();
      }
    });

    btnRow.append(cancelBtn, saveBtn);
    panel.append(grid, loginGrid, optedCtrl, subField, tchrField, btnRow);
    return panel;
  }

  $('admAddClassSelect').addEventListener('change', e => {
    admClass = e.target.value;
    editingStudentId = '';
    $('admClassForm').hidden = true;
    const chosen = (portalData && portalData.classes || []).find(c => c.name === admClass);
    if (chosen && admProgFilter !== 'ALL' && (chosen.programme || 'Regular') !== admProgFilter) {
      admProgFilter = 'ALL';
      document.querySelectorAll('#admProgFilter [data-prog-filter]').forEach(b => {
        b.classList.toggle('is-active', b.dataset.progFilter === 'ALL');
      });
    }
    renderAdminStudents();
  });

  document.querySelectorAll('#admRosterScopeBar [data-roster-scope]').forEach(btn => {
    btn.addEventListener('click', () => {
      admRosterScope = btn.dataset.rosterScope;
      const cObj = (portalData && portalData.classes || []).find(c => c.name === admClass) || null;
      renderAdminBatchRoster(cObj);
    });
  });

  $('admPrintRosterBtn').addEventListener('click', () => window.print());

  $('admRosterSearch').addEventListener('input', e => {
    admRosterQuery = e.target.value.trim().toLowerCase();
    const cObj = (portalData && portalData.classes || []).find(c => c.name === admClass) || null;
    renderAdminBatchRoster(cObj);
  });

  $('admCheckAllSubsBtn').addEventListener('click', () => {
    document.querySelectorAll('#admStuSubjectChecks input[type="checkbox"]').forEach(cb => { cb.checked = true; });
  });

  function syncClassDailyModeToggle(isDaily) {
    const cb = $('admClsDailyOnly');
    const wrap = $('admClsSubjectsWrap');
    const grid = $('admClsFieldsGrid');
    const inp = $('admClsSubjects');
    if (cb) cb.checked = Boolean(isDaily);
    if (wrap) wrap.hidden = Boolean(isDaily);
    if (grid) grid.classList.toggle('is-two', Boolean(isDaily));
    if (inp) {
      if (isDaily) {
        inp.value = DAILY_ATT_SUBJECT;
      } else if (isDailyOnlySubjectName(inp.value)) {
        inp.value = '';
      }
    }
  }

  if ($('admClsDailyOnly')) {
    $('admClsDailyOnly').addEventListener('change', e => {
      syncClassDailyModeToggle(e.target.checked);
    });
  }

  // Separate "+ Add New Class / Batch" vs "Edit Selected Batch" buttons!
  $('admNewClassBtn').addEventListener('click', () => {
    const form = $('admClassForm');
    $('admClassFormTitle').textContent = 'Add New Class / Batch';
    if ($('admBatchQuickPresets')) $('admBatchQuickPresets').hidden = false;
    $('admClsOriginalName').value = '';
    $('admClsGroup').value = '';
    const isOneToOneFilter = admProgFilter === 'One-to-One';
    $('admClsBatch').value = isOneToOneFilter ? '1-to-1 Course' : (admProgFilter === 'Regular' ? 'Regular Batch' : 'Winter Crash Course');
    $('admClsSubjects').value = '';
    syncClassDailyModeToggle(isOneToOneFilter);
    $('admDeleteClassBtn').hidden = true;
    form.hidden = false;
    $('admClsGroup').focus();
  });

  if ($('admBatchQuickPresets')) {
    $('admBatchQuickPresets').querySelectorAll('[data-batch-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-batch-preset');
        if (key === 'home') {
          syncClassDailyModeToggle(true);
          $('admClsGroup').value = 'Home Tuition';
          $('admClsBatch').value = '1-to-1 Home Tuition';
        } else if (key === 'onemonth') {
          syncClassDailyModeToggle(true);
          $('admClsGroup').value = '1-Month Tuition';
          $('admClsBatch').value = '1-to-1 Short Course';
        } else if (key === 'icse7' || key === 'icse8' || key === 'icse9') {
          const gNum = key.replace('icse', '');
          syncClassDailyModeToggle(false);
          $('admClsGroup').value = 'ICSE Class ' + gNum;
          $('admClsBatch').value = 'Regular Batch';
          $('admClsSubjects').value = 'Mathematics, Physics, Chemistry';
        }
      });
    });
  }

  if ($('admStuGradeQuickChips')) {
    $('admStuGradeQuickChips').querySelectorAll('[data-grade-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        if ($('admStuGrade')) $('admStuGrade').value = btn.getAttribute('data-grade-preset') || '';
        if ($('admStuOptedSubs') && !$('admStuOptedSubs').value.trim()) {
          $('admStuOptedSubs').value = 'Mathematics, Physics, Chemistry';
        }
      });
    });
  }

  $('admEditClassBtn').addEventListener('click', () => {
    const cObj = (portalData.classes || []).find(c => c.name === admClass);
    if (!cObj) return;
    const parsed = splitClassBatch(cObj.name);
    const dailyOnly = isDailyOnlyBatch(cObj);
    $('admClassFormTitle').textContent = 'Edit Class / Batch — ' + cObj.name;
    if ($('admBatchQuickPresets')) $('admBatchQuickPresets').hidden = true;
    $('admClsOriginalName').value = cObj.name;
    $('admClsGroup').value = cObj.classGroup || parsed.classGroup;
    $('admClsBatch').value = cObj.batchName !== undefined ? cObj.batchName : parsed.batchName;
    $('admClsSubjects').value = (cObj.allSubjects || cObj.subjects || []).join(', ');
    syncClassDailyModeToggle(dailyOnly);
    $('admDeleteClassBtn').hidden = isUnassignedPoolBatch(cObj);
    $('admClassForm').hidden = false;
  });

  $('admCancelClassBtn').addEventListener('click', () => { $('admClassForm').hidden = true; });

  $('admClassForm').addEventListener('submit', async e => {
    e.preventDefault();
    const cg = $('admClsGroup').value.trim();
    const bn = $('admClsBatch').value.trim();
    const fullName = composeClassLabel(cg, bn, cg);
    const origName = $('admClsOriginalName').value.trim();
    if (!origName && ((portalData && portalData.classes) || []).some(c => String(c.name || '').trim().toLowerCase() === fullName.toLowerCase())) {
      showAlert($('attAdminAlert'), 'error', 'A batch named "' + fullName + '" already exists. Select it from the batch pills above (or click Edit Selected Batch), or give this new batch a distinct name (for example, adding the student name or time slot).');
      return;
    }
    const subsVal = ($('admClsDailyOnly') && $('admClsDailyOnly').checked)
      ? DAILY_ATT_SUBJECT
      : $('admClsSubjects').value;
    const res = await runAdminMutation({
      action: 'save_class',
      originalName: origName,
      classGroup: cg,
      batchName: bn,
      className: fullName,
      subjects: subsVal
    });
    if (res && res.ok) {
      admProgFilter = 'ALL';
      document.querySelectorAll('#admProgFilter [data-prog-filter]').forEach(b => {
        b.classList.toggle('is-active', b.dataset.progFilter === 'ALL');
      });
      admClass = res.savedClassName || fullName;
      $('admClassForm').hidden = true;
      renderAdminStudents();
    }
  });

  $('admDeleteClassBtn').addEventListener('click', async () => {
    if (!admClass) return;
    const cObj = ((portalData && portalData.classes) || []).find(c => c.name === admClass);
    const stuCount = cObj && Array.isArray(cObj.students) ? cObj.students.length : 0;
    if (stuCount > 0 && !isCeoUnlocked()) {
      showAlert($('attAdminAlert'), 'error', 'Cannot delete "' + admClass + '" in Office Admin while ' + stuCount + (stuCount === 1 ? ' student is' : ' students are') + ' enrolled inside it. Reassign the students to another batch first, or use CEO / Director Login.');
      return;
    }
    const confirmMsg = stuCount > 0
      ? ('Permanently delete "' + admClass + '" along with all ' + stuCount + ' enrolled student(s), their attendance, and test marks?')
      : ('Delete empty batch "' + admClass + '"?');
    if (!window.confirm(confirmMsg)) return;
    const res = await runAdminMutation({action: 'delete_class', className: admClass});
    if (res && res.ok) {
      $('admClassForm').hidden = true;
      renderAdminStudents();
    }
  });

  $('admAddStudentsForm').addEventListener('submit', async e => {
    e.preventDefault();
    const names = $('admStuNames').value.split(/\r?\n/).map(cleanStudentName).filter(Boolean);
    if (!names.length) {
      showAlert($('attAdminAlert'), 'error', 'Please enter at least one student name.');
      return;
    }
    const cObj = (portalData && portalData.classes || []).find(c => c.name === admClass);
    const dailyOnly = isDailyOnlyBatch(cObj);
    const unassignedPool = isUnassignedPoolBatch(cObj);
    const subjects = Array.from(document.querySelectorAll('#admStuSubjectChecks input:checked')).map(i => i.value);
    if (!dailyOnly && !subjects.length) {
      showAlert($('attAdminAlert'), 'error', 'Please tick at least one subject for these students.');
      return;
    }
    const gradeLabel = (dailyOnly && $('admStuGrade')) ? $('admStuGrade').value.trim() : '';
    const optedSubjects = (dailyOnly && $('admStuOptedSubs')) ? $('admStuOptedSubs').value.trim() : '';
    const studentTeachers = (dailyOnly && !unassignedPool && $('admAddStuTeacherRows'))
      ? readStudentTeachersPicker($('admAddStuTeacherRows'))
      : [];
    const stuPhones = $('admStuPhones') ? parsePhoneList($('admStuPhones').value) : [];
    const targetAddClass = (cObj && cObj._isUnifiedIcse10OneToOne) ? ONE_TO_ONE_CLASS_NAME : admClass;
    const effectiveGrade = gradeLabel || ((cObj && cObj._isUnifiedIcse10OneToOne) ? 'ICSE Class 10' : '');
    const res = await runAdminMutation({
      action: 'add_students',
      className: targetAddClass,
      names: names,
      phones: names.length === 1 ? stuPhones : undefined,
      subjects: subjects.length ? subjects : [DAILY_ATT_SUBJECT],
      gradeLabel: effectiveGrade,
      optedSubjects: optedSubjects,
      studentTeachers: studentTeachers
    });
    if (res && res.ok) {
      $('admStuNames').value = '';
      if ($('admStuPhones')) $('admStuPhones').value = '';
      if ($('admStuGrade')) $('admStuGrade').value = '';
      if ($('admStuOptedSubs')) $('admStuOptedSubs').value = '';
      if ($('admAddStuTeacherRows')) buildStudentTeachersPicker($('admAddStuTeacherRows'), []);
    }
  });

  // Admin Tab 2: Teachers & Subject Allocation
  function populateTeacherAssignGrid(selectedAssignments) {
    const grid = $('admTchrAssignChecks');
    if (!grid) return;
    grid.replaceChildren();
    const selList = Array.isArray(selectedAssignments) ? selectedAssignments : [];
    const allClasses = (portalData && portalData.classes) || [];

    // Group unique Class/Batches cleanly: show every configured Class & Batch so per-batch teachers work too
    const seenGroups = [];
    allClasses.forEach(c => {
      if (isDailyOnlyBatch(c)) return;
      const subs = c.allSubjects || c.subjects || [];
      if (!subs.length) return;
      seenGroups.push({target: c.name, classObj: c, subjects: subs});
    });

    seenGroups.forEach(g => {
      const box = el('div', 'att-tchr-assign-box');
      box.append(el('strong', '', g.target));
      const row = el('div', 'att-check-row');
      g.subjects.forEach(sub => {
        const isChecked = selList.some(a =>
          matchesClassTarget(a.classMatch, g.classObj) &&
          String(a.subject || '').trim().toLowerCase() === sub.toLowerCase()
        );
        const chip = el('label', 'att-check-chip');
        chip.style.height = '34px';
        chip.style.padding = '0 11px';
        chip.style.fontSize = '13.5px';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.dataset.classMatch = g.target;
        cb.dataset.subject = sub;
        cb.checked = isChecked;
        cb.addEventListener('change', maybeAutoFillTeacherCode);
        chip.append(cb, document.createTextNode(sub));
        row.append(chip);
      });
      box.append(row);
      grid.append(box);
    });
  }

  function currentCheckedTeacherAssignments() {
    return Array.from(document.querySelectorAll('#admTchrAssignChecks input:checked')).map(cb => ({
      classMatch: cb.dataset.classMatch,
      subject: cb.dataset.subject
    }));
  }

  function maybeAutoFillTeacherCode() {
    if (admCodeManuallyEdited || $('admTchrId').value) return;
    const nm = $('admTchrName').value.trim();
    if (!nm) return;
    $('admTchrCode').value = suggestSevenCharTeacherCode(nm, currentCheckedTeacherAssignments(), getTeachers(), '');
  }

  $('admTchrName').addEventListener('input', maybeAutoFillTeacherCode);
  $('admTchrCode').addEventListener('input', () => { admCodeManuallyEdited = true; });

  function openTeacherForm(teacherObj) {
    const form = $('admTeacherForm');
    if (!form) return;
    admCodeManuallyEdited = Boolean(teacherObj && teacherObj.code);
    $('admTeacherFormTitle').textContent = teacherObj ? ('Edit Teacher — ' + teacherObj.name) : 'Add Teacher';
    $('admTchrId').value = teacherObj ? teacherObj.id : '';
    $('admTchrName').value = teacherObj ? teacherObj.name : '';
    $('admTchrCode').value = teacherObj
      ? (teacherObj.code || suggestSevenCharTeacherCode(teacherObj.name, teacherObj.assignments, getTeachers(), teacherObj.id))
      : '';
    $('admTchrQual').value = teacherObj ? cleanQualification(teacherObj.qualification) : '';
    $('admTchrSubjects').value = teacherObj ? (teacherObj.subjectsText || '') : '';
    populateTeacherAssignGrid(teacherObj ? teacherObj.assignments : []);
    form.hidden = false;
    $('admTchrName').focus();
  }

  function summarizeTeacherAssignments(t) {
    const assigns = t.assignments || [];
    const byClass = new Map();
    assigns.forEach(a => {
      const key = String(a.classMatch || '').trim();
      if (!key) return;
      if (!byClass.has(key)) byClass.set(key, []);
      const subLabel = a.detail ? (a.subject + ' [' + a.detail + ']') : a.subject;
      if (byClass.get(key).indexOf(subLabel) === -1) byClass.get(key).push(subLabel);
    });
    const parts = [];
    byClass.forEach((subs, cls) => {
      parts.push(cls + ': ' + subs.join(', '));
    });

    // Also include 1-to-1 / individual student assignments dynamically
    const stuParts = [];
    ((portalData && portalData.classes) || []).forEach(c => {
      if (isUnassignedPoolBatch(c)) return;
      (c.students || []).forEach(s => {
        const hit = (s.studentTeachers || []).find(st => st.teacherId === t.id);
        if (hit) {
          stuParts.push(s.name + (hit.subjects ? (' [' + hit.subjects + ']') : ''));
        }
      });
    });
    if (stuParts.length) {
      parts.push('1-to-1: ' + stuParts.join(', '));
    }
    return parts.length ? parts.join(' · ') : '—';
  }

  function buildPersonalTeacherWhatsappMsg(t) {
    const code = String(t.code || '').trim().toUpperCase();
    const oneTap = buildShareUrl('teacher', code);
    const manual = buildManualUrl('teacher');
    return 'Ascend Coaching Institute — My Ascend Faculty Portal\n' +
      'Teacher: ' + formatTeacherLabel(t) + (t.subjectsText ? ' (' + t.subjectsText + ')' : '') + '\n' +
      '1-Tap Direct Link: ' + oneTap + '\n' +
      '(Or open ' + manual + ' and enter your 7-digit Teacher Code: ' + code + ')\n' +
      'Mark daily student attendance (your teacher attendance is marked automatically), post test marks, or add/remove students in your subject.';
  }

  function renderAdminTeachers() {
    const isCeo = isCeoUnlocked();
    if ($('admNewTeacherBtn')) $('admNewTeacherBtn').hidden = !isCeo;
    if (!isCeo && $('admTeacherForm')) $('admTeacherForm').hidden = true;
    const teachers = getTeachers();
    const attLog = Array.isArray(portalData.teacherAttendance) ? portalData.teacherAttendance : [];
    $('admTeacherSummary').textContent = teachers.length + (teachers.length === 1 ? ' Teacher' : ' Teachers') +
      ' configured · ' + attLog.length + (attLog.length === 1 ? ' class session' : ' total class sessions') + ' recorded automatically.';

    const box = $('admTeachersList');
    box.replaceChildren();
    if (!teachers.length) {
      box.append(el('div', 'att-empty', 'No teachers added yet.'));
    } else {
      const wrap = el('div', 'att-table-wrap');
      const table = el('table', 'att-table');
      const thead = el('thead');
      const hr = el('tr');
      hr.append(
        el('th', 'col-idx', '#'),
        el('th', 'col-name', 'Teacher'),
        el('th', '', '7-Digit Code'),
        el('th', 'col-left', 'Subject(s) & Batches'),
        el('th', '', 'Classes Taken'),
        el('th', '', 'WhatsApp Share')
      );
      if (isCeo) hr.append(el('th', '', 'Actions'));
      thead.append(hr);

      const tbody = el('tbody');
      teachers.forEach((t, idx) => {
        const tr = el('tr');
        const nameTd = el('td', 'col-name');
        nameTd.append(makeTeacherDom(t));

        const codeTd = el('td');
        if (t.code) {
          codeTd.append(el('span', 'att-code-pill', t.code));
        } else {
          codeTd.append(el('span', 'badge-na', '—'));
        }

        const subTd = el('td', 'col-left');
        subTd.append(el('strong', '', t.subjectsText || '—'));
        const subAssign = el('div', '', summarizeTeacherAssignments(t));
        subAssign.style.fontSize = '13.5px';
        subAssign.style.color = '#111827';
        subAssign.style.marginTop = '2px';
        subTd.append(subAssign);

        const tSessions = attLog.filter(x => x.teacherId === t.id || x.teacherName === t.name);
        const countTd = el('td');
        const cntBtn = el('button', tSessions.length ? 'pct-pill good' : 'pct-pill', tSessions.length + (tSessions.length === 1 ? ' class' : ' classes'));
        cntBtn.type = 'button';
        cntBtn.style.border = '0';
        cntBtn.style.cursor = 'pointer';
        cntBtn.title = 'Filter Teacher Attendance Register below for ' + t.name;
        cntBtn.addEventListener('click', () => {
          admTchrFilterId = t.id;
          renderAdminTeacherAttendanceLog();
        });
        countTd.append(cntBtn);

        const shareTd = el('td');
        if (t.code) {
          const sWrap = el('div', 'att-roster-actions');
          const lnkBtn = el('button', 'att-sm-btn', 'Copy Link');
          lnkBtn.type = 'button';
          lnkBtn.addEventListener('click', e => copyText(buildShareUrl('teacher', t.code), e.currentTarget));
          const msgBtn = el('button', 'att-sm-btn', 'WhatsApp Msg');
          msgBtn.type = 'button';
          msgBtn.addEventListener('click', e => copyText(buildPersonalTeacherWhatsappMsg(t), e.currentTarget));
          sWrap.append(lnkBtn, msgBtn);
          shareTd.append(sWrap);
        } else {
          shareTd.append(el('span', 'att-help-line', 'Update Code.gs'));
        }

        tr.append(
          el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
          nameTd,
          codeTd,
          subTd,
          countTd,
          shareTd
        );
        if (isCeo) {
          const actTd = el('td');
          const actWrap = el('div', 'att-roster-actions');
          const editBtn = el('button', 'att-sm-btn', 'Edit');
          editBtn.type = 'button';
          editBtn.addEventListener('click', () => openTeacherForm(t));

          const delBtn = el('button', 'att-sm-btn', 'Remove');
          delBtn.type = 'button';
          delBtn.style.color = '#b91c1c';
          delBtn.addEventListener('click', () => {
            if (window.confirm('Remove ' + t.name + ' from the teachers list?')) {
              runAdminMutation({action: 'remove_teacher', teacherId: t.id});
            }
          });
          actWrap.append(editBtn, delBtn);
          actTd.append(actWrap);
          tr.append(actTd);
        }
        tbody.append(tr);
      });

      table.append(thead, tbody);
      wrap.append(table);
      box.append(wrap);
    }

    renderAdminTeacherAttendanceLog();
  }

  function renderAdminTeacherAttendanceLog() {
    const teachers = getTeachers();
    const allLogs = (portalData && Array.isArray(portalData.teacherAttendance) ? portalData.teacherAttendance : [])
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || String(a.teacherName || '').localeCompare(String(b.teacherName || '')));

    const filterSel = $('admTchrAttFilter');
    if (filterSel) {
      filterSel.replaceChildren();
      filterSel.append(new Option('All Teachers (' + allLogs.length + ')', 'ALL', admTchrFilterId === 'ALL', admTchrFilterId === 'ALL'));
      teachers.forEach(t => {
        const cnt = allLogs.filter(x => x.teacherId === t.id || x.teacherName === t.name).length;
        filterSel.append(new Option(t.name + ' (' + cnt + ')', t.id, admTchrFilterId === t.id, admTchrFilterId === t.id));
      });
    }
    if ($('admTchrAttMonth')) {
      $('admTchrAttMonth').value = admTchrMonth;
    }

    const filtered = allLogs.filter(item => {
      if (admTchrFilterId !== 'ALL') {
        const tObj = teachers.find(t => t.id === admTchrFilterId);
        const matchId = item.teacherId === admTchrFilterId || (tObj && item.teacherName === tObj.name);
        if (!matchId) return false;
      }
      if (admTchrMonth && String(item.date || '').slice(0, 7) !== admTchrMonth) return false;
      return true;
    });

    const box = $('admTeacherAttLog');
    if (!box) return;
    box.replaceChildren();

    if (!filtered.length) {
      box.append(el('div', 'att-empty', allLogs.length
        ? 'No teacher attendance records match this filter.'
        : 'No teacher attendance recorded yet. Whenever a teacher logs in with their 7-digit code and saves daily class attendance, their attendance appears here automatically.'));
      return;
    }

    const isCeo = isCeoUnlocked();
    const wrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-left', 'Date'),
      el('th', 'col-left', 'Teacher'),
      el('th', 'col-left', 'Class / Batch'),
      el('th', 'col-left', 'Subject'),
      el('th', '', 'Students Present'),
      el('th', 'col-left', 'Topic Covered')
    );
    if (isCeo) hr.append(el('th', '', 'Action'));
    thead.append(hr);

    const tbody = el('tbody');
    filtered.forEach(row => {
      const tr = el('tr');
      const dtTd = el('td', 'col-left');
      dtTd.style.whiteSpace = 'nowrap';
      dtTd.textContent = humanDate(row.date);

      const presTd = el('td');
      presTd.append(makePctBadge(Number(row.presentCount) || 0, Number(row.totalCount) || 0));

      tr.append(
        dtTd,
        el('td', 'col-left', row.teacherName || '—'),
        el('td', 'col-left', row.className || '—'),
        el('td', 'col-left', formatTeacherLogSubject(row)),
        presTd,
        el('td', 'col-left', row.topic || '—')
      );
      if (isCeo) {
        const actTd = el('td');
        const delBtn = el('button', 'att-sm-btn', 'Remove');
        delBtn.type = 'button';
        delBtn.style.color = '#b91c1c';
        delBtn.addEventListener('click', () => {
          if (window.confirm('Remove teacher attendance entry for ' + row.teacherName + ' on ' + humanDate(row.date) + '?')) {
            runAdminMutation({
              action: 'remove_teacher_attendance',
              date: row.date,
              teacherId: row.teacherId,
              className: row._rawClassName || row.className,
              subject: row._rawSubject || row.subject
            });
          }
        });
        actTd.append(delBtn);
        tr.append(actTd);
      }
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    wrap.append(tbl);
    box.append(wrap);
  }

  if ($('admTchrAttFilter')) {
    $('admTchrAttFilter').addEventListener('change', e => {
      admTchrFilterId = e.target.value;
      renderAdminTeacherAttendanceLog();
    });
  }
  if ($('admTchrAttMonth')) {
    $('admTchrAttMonth').addEventListener('change', e => {
      admTchrMonth = e.target.value;
      renderAdminTeacherAttendanceLog();
    });
  }

  $('admNewTeacherBtn').addEventListener('click', () => openTeacherForm(null));
  $('admCancelTeacherBtn').addEventListener('click', () => { $('admTeacherForm').hidden = true; });
  $('admPrintTeachersBtn').addEventListener('click', () => window.print());

  $('admTeacherForm').addEventListener('submit', async e => {
    e.preventDefault();
    const assignments = currentCheckedTeacherAssignments();
    const res = await runAdminMutation({
      action: 'save_teacher',
      teacherId: $('admTchrId').value.trim(),
      teacherCode: $('admTchrCode').value.trim().toUpperCase(),
      name: $('admTchrName').value.trim(),
      qualification: cleanQualification($('admTchrQual').value),
      subjectsText: $('admTchrSubjects').value.trim(),
      assignments: assignments
    });
    if (res && res.ok) {
      $('admTeacherForm').hidden = true;
      renderAdminTeachers();
    }
  });

  // Admin Tab 3: Codes & WhatsApp Share Links
  function buildShareUrl(mode, codeVal) {
    const base = portalBaseUrl();
    const q = new URLSearchParams();
    if (mode === 'teacher') q.set('mode', 'teacher');
    if (codeVal) q.set('code', codeVal);
    if (!demoMode && !GAS_URL_RE.test(String(cfg.ATTENDANCE_API_URL || '').trim())) {
      const m = resolveEndpoint().match(GAS_URL_RE);
      if (m && m[1]) q.set('sync', m[1]);
    }
    const qs = q.toString();
    return base + (qs ? '?' + qs : '');
  }

  function buildManualUrl(mode) {
    const base = portalBaseUrl();
    const q = new URLSearchParams();
    if (mode === 'teacher') q.set('mode', 'teacher');
    if (!demoMode && !GAS_URL_RE.test(String(cfg.ATTENDANCE_API_URL || '').trim())) {
      const m = resolveEndpoint().match(GAS_URL_RE);
      if (m && m[1]) q.set('sync', m[1]);
    }
    const qs = q.toString();
    return base + (qs ? '?' + qs : '');
  }

  function renderAdminStudentAccessDirectory() {
    const listBox = $('admStudentAccessList');
    const batchSel = $('admStuAccessBatchFilter');
    const summaryEl = $('admStudentPinSummary');
    if (!listBox) return;

    const activeClasses = (portalData.classes || []).filter(c => !isUnassignedPoolBatch(c) && (c.students || []).length > 0);
    const allEntries = [];
    let withPhoneCount = 0;
    let totalPhonesCount = 0;
    activeClasses.forEach(c => {
      (c.students || []).forEach(s => {
        const phs = Array.isArray(s.phones) ? s.phones : [];
        if (phs.length) {
          withPhoneCount++;
          totalPhonesCount += phs.length;
        }
        allEntries.push({stu: s, cls: c});
      });
    });

    if (summaryEl) {
      summaryEl.textContent = allEntries.length + ' Active Students · ' + withPhoneCount + ' with registered mobile numbers (' + totalPhonesCount + ' total Parent/Student/Alternate numbers active). Parents & students only ever see their own child\'s records.';
    }

    if (batchSel) {
      batchSel.replaceChildren();
      batchSel.append(new Option('All Active Batches (' + allEntries.length + ')', 'ALL', admStuAccessBatch === 'ALL', admStuAccessBatch === 'ALL'));
      activeClasses.forEach(c => {
        batchSel.append(new Option(c.name + ' (' + c.students.length + ')', c.name, admStuAccessBatch === c.name, admStuAccessBatch === c.name));
      });
      if (admStuAccessBatch !== 'ALL' && !activeClasses.some(c => c.name === admStuAccessBatch)) {
        admStuAccessBatch = 'ALL';
      }
    }

    const q = admStuAccessQuery;
    const qDigits = q.replace(/\D+/g, '');
    const filtered = allEntries.filter(({stu, cls}) => {
      if (admStuAccessBatch !== 'ALL' && cls.name !== admStuAccessBatch) return false;
      if (!q) return true;
      return stu.name.toLowerCase().indexOf(q) !== -1 ||
        cls.name.toLowerCase().indexOf(q) !== -1 ||
        String(stu.idNo || '').toLowerCase().indexOf(q) !== -1 ||
        String(stu.pin || '').indexOf(q) !== -1 ||
        (qDigits.length >= 3 && (stu.phones || []).some(p => p.indexOf(qDigits) !== -1));
    });

    listBox.replaceChildren();
    if (!filtered.length) {
      listBox.append(el('div', 'att-empty', allEntries.length ? 'No students match this search.' : 'No active students enrolled yet.'));
      return;
    }

    const wrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student'),
      el('th', 'col-left', 'Class / Batch'),
      el('th', 'col-left', 'Registered Mobile Number(s)'),
      el('th', '', '4-Digit PIN'),
      el('th', '', 'Share Private Login')
    );
    thead.append(hr);

    const tbody = el('tbody');
    filtered.forEach(({stu, cls}, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(document.createTextNode(stu.name));
      if (stu.idNo) nameTd.append(el('span', 'att-grade-tag', stu.idNo));

      const phTd = el('td', 'col-left');
      const phones = Array.isArray(stu.phones) ? stu.phones : [];
      if (phones.length) {
        const phWrap = el('div', '');
        phWrap.style.display = 'flex';
        phWrap.style.gap = '5px';
        phWrap.style.flexWrap = 'wrap';
        phones.forEach(p => phWrap.append(el('span', 'att-phone-chip', formatPhoneDisplay(p))));
        phTd.append(phWrap);
      } else {
        const editJump = el('button', 'att-pending-pill', '+ Add Mobile in Tab 1');
        editJump.type = 'button';
        editJump.style.cursor = 'pointer';
        editJump.addEventListener('click', () => {
          admTab = 'students';
          admProgFilter = 'ALL';
          admClass = cls.name;
          admRosterScope = 'batch';
          editingStudentId = stu.id;
          focusPhonesOnOpenId = stu.id;
          renderAdminView();
        });
        phTd.append(editJump);
      }

      const pinTd = el('td');
      pinTd.append(stu.pin ? el('span', 'att-pin-pill', stu.pin) : el('span', 'badge-na', '—'));

      const shareTd = el('td');
      const sBtns = el('div', 'att-roster-actions');
      if (phones.length && /^\d{10}$/.test(phones[0])) {
        const waA = document.createElement('a');
        waA.className = 'att-wa-btn';
        waA.href = 'https://wa.me/91' + phones[0] + '?text=' + encodeURIComponent(buildStudentParentWhatsappMsg(stu, cls.name));
        waA.target = '_blank';
        waA.rel = 'noopener';
        waA.textContent = 'Send WhatsApp';
        sBtns.append(waA);
      }
      if (stu.inviteToken) {
        const lnkB = el('button', 'att-sm-btn', 'Copy 1-Tap Link');
        lnkB.type = 'button';
        lnkB.addEventListener('click', ev => copyText(buildStudentInviteUrl(stu), ev.currentTarget));
        sBtns.append(lnkB);
      }
      const msgB = el('button', 'att-sm-btn', 'Copy Msg');
      msgB.type = 'button';
      msgB.addEventListener('click', ev => copyText(buildStudentParentWhatsappMsg(stu, cls.name), ev.currentTarget));
      sBtns.append(msgB);
      shareTd.append(sBtns);

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        nameTd,
        el('td', 'col-left', cls.name),
        phTd,
        pinTd,
        shareTd
      );
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    wrap.append(tbl);
    listBox.append(wrap);
  }

  if ($('admStuAccessBatchFilter')) {
    $('admStuAccessBatchFilter').addEventListener('change', e => {
      admStuAccessBatch = e.target.value;
      renderAdminStudentAccessDirectory();
    });
  }
  if ($('admStuAccessSearch')) {
    $('admStuAccessSearch').addEventListener('input', e => {
      admStuAccessQuery = e.target.value.trim().toLowerCase();
      renderAdminStudentAccessDirectory();
    });
  }
  if ($('admPrintStudentPinsBtn')) {
    $('admPrintStudentPinsBtn').addEventListener('click', () => window.print());
  }

  function renderAdminCodes() {
    const isCeo = isCeoUnlocked();
    const ac = portalData.adminConfig || {parentCode: 'WCC2627', teacherPin: ''};
    $('admPreviewShareWarn').hidden = !demoMode;
    if ($('admCoordinatorLinkCard')) $('admCoordinatorLinkCard').hidden = !isCeo;
    if ($('ceoSecurityCodesCard')) $('ceoSecurityCodesCard').hidden = !isCeo;
    if ($('shareParentCodeDisplay')) $('shareParentCodeDisplay').textContent = 'Code: ' + ac.parentCode;
    if ($('shareParentUrlDisplay')) $('shareParentUrlDisplay').textContent = buildShareUrl('parent', ac.parentCode || '');
    $('shareTeacherPinDisplay').textContent = 'Code: ' + ac.teacherPin;
    $('shareTeacherUrlDisplay').textContent = buildShareUrl('teacher', ac.teacherPin || '');
    if ($('admParentCode')) $('admParentCode').value = ac.parentCode || 'WCC2627';
    $('admTeacherPin').value = ac.teacherPin;
    if ($('admNewCeoPin')) $('admNewCeoPin').value = '';
    $('admNewAdminPin').value = '';

    renderAdminStudentAccessDirectory();

    const pBox = $('admPersonalTeacherLinks');
    if (pBox) {
      pBox.replaceChildren();
      const teachers = getTeachers();
      teachers.forEach(t => {
        const row = el('div', 'att-share-row');
        const info = el('div', 'att-share-info');
        info.append(
          el('span', 'att-tag is-red', (t.subjectsText || 'FACULTY').toUpperCase()),
          el('strong', '', formatTeacherLabel(t) + (t.code ? '  ·  ' + t.code : '')),
          el('small', '', t.code ? buildShareUrl('teacher', t.code) : 'Update Code.gs on script.google.com to activate 7-digit personal login code')
        );
        const btns = el('div', 'att-share-btns');
        if (t.code) {
          const b1 = el('button', 'att-sm-btn', 'Copy 1-Tap Link');
          b1.type = 'button';
          b1.addEventListener('click', e => copyText(buildShareUrl('teacher', t.code), e.currentTarget));
          const b2 = el('button', 'btn btn-primary att-compact-btn', 'Copy WhatsApp Message');
          b2.type = 'button';
          b2.addEventListener('click', e => copyText(buildPersonalTeacherWhatsappMsg(t), e.currentTarget));
          btns.append(b1, b2);
        }
        row.append(info, btns);
        pBox.append(row);
      });
    }
  }

  $('copyTeacherLinkBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    copyText(buildShareUrl('teacher', ac.teacherPin || ''), e.currentTarget);
  });

  $('copyTeacherMsgBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    const oneTap = buildShareUrl('teacher', ac.teacherPin || '');
    const manual = buildManualUrl('teacher');
    const msg = 'Ascend Coaching Institute — Mark Attendance\n' +
      '1-Tap Direct Link: ' + oneTap + '\n' +
      '(Or open ' + manual + ' and enter Teacher Code: ' + (ac.teacherPin || '') + ')\n' +
      'All students start Present by default — tap any absent student and press Save Attendance.';
    copyText(msg, e.currentTarget);
  });

  if ($('copyParentLinkBtn')) {
    $('copyParentLinkBtn').addEventListener('click', e => {
      const ac = portalData.adminConfig || {};
      copyText(buildShareUrl('parent', ac.parentCode || ''), e.currentTarget);
    });
  }

  if ($('copyParentMsgBtn')) {
    $('copyParentMsgBtn').addEventListener('click', e => {
      const ac = portalData.adminConfig || {};
      const oneTap = buildShareUrl('parent', ac.parentCode || '');
      const manual = buildManualUrl('parent');
      const msg = 'Ascend Coaching Institute — Student Attendance Portal\n' +
        '1-Tap Direct Link: ' + oneTap + '\n' +
        '(Or open ' + manual + ' and enter Access Code: ' + (ac.parentCode || '') + ')';
      copyText(msg, e.currentTarget);
    });
  }

  async function saveCeoAndSystemPins(nextCeoPinRaw, nextAdminPinRaw, nextTeacherPinRaw) {
    if (!isCeoUnlocked()) {
      showAlert($('attAdminAlert'), 'error', 'Only CEO / Director Login can update security PINs.');
      return false;
    }
    const ac = (portalData && portalData.adminConfig) || {};
    const newCeoPin = String(nextCeoPinRaw || '').replace(/\s+/g, '');
    const newAdminPin = String(nextAdminPinRaw || '').replace(/\s+/g, '');
    const teacherPin = String(nextTeacherPinRaw || ac.teacherPin || 'WCC202627').replace(/\s+/g, '');

    if (newCeoPin && newCeoPin.length < 4) {
      showAlert($('attAdminAlert'), 'error', 'CEO Master PIN must be at least 4 characters.');
      return false;
    }
    if (newAdminPin && newAdminPin.length < 4) {
      showAlert($('attAdminAlert'), 'error', 'Office Admin PIN must be at least 4 characters.');
      return false;
    }
    const effectiveCeoPin = newCeoPin || activeCeoPin;
    const effectiveAdminPin = newAdminPin || activeCode;
    if (newCeoPin && effectiveCeoPin.toLowerCase() === effectiveAdminPin.toLowerCase()) {
      showAlert($('attAdminAlert'), 'error', 'Keep your CEO Master PIN different from the Office Admin PIN.');
      return false;
    }

    let nextParentMarker = ac.parentCode || 'WCC2627';
    if (newCeoPin) {
      nextParentMarker = makeCeoCloudMarker(newCeoPin);
    } else if (!isCeoCloudMarker(nextParentMarker) && activeCeoPin && activeCeoPin.toLowerCase() !== effectiveAdminPin.toLowerCase()) {
      nextParentMarker = makeCeoCloudMarker(activeCeoPin);
    }

    const res = await runAdminMutation({
      action: 'update_codes',
      parentCode: nextParentMarker,
      teacherPin: teacherPin,
      newAdminPin: newAdminPin
    });
    if (res && res.ok) {
      if (newAdminPin) activeCode = newAdminPin;
      if (newCeoPin) activeCeoPin = newCeoPin;
      if (activeCeoPin && activeCode) {
        saveCeoLocalVault(activeCeoPin, activeCode);
        try { localStorage.setItem(STORAGE_CEO_PIN, activeCeoPin); } catch (e) {}
      }
      renderAdminView();
      showAlert($('attAdminAlert'), 'ok', newCeoPin
        ? 'Separate CEO Master PIN and Office Admin permissions are now active.'
        : 'Security PINs updated.');
      return true;
    }
    return false;
  }

  if ($('ceoFirstSetupForm')) {
    $('ceoFirstSetupForm').addEventListener('submit', async e => {
      e.preventDefault();
      const cPin = $('ceoSetupMasterPin').value.trim();
      const aPin = $('ceoSetupOfficePin').value.trim();
      if (cPin.toLowerCase() === aPin.toLowerCase()) {
        showAlert($('attAdminAlert'), 'error', 'Please make your CEO Master PIN different from the Office Admin PIN.');
        return;
      }
      const ok = await saveCeoAndSystemPins(cPin, aPin === activeCode ? '' : aPin, (portalData && portalData.adminConfig && portalData.adminConfig.teacherPin) || 'WCC202627');
      if (ok) {
        $('ceoSetupMasterPin').value = '';
        $('ceoSetupOfficePin').value = '';
      }
    });
  }

  $('adminCodesForm').addEventListener('submit', async e => {
    e.preventDefault();
    const newCeoPin = $('admNewCeoPin') ? $('admNewCeoPin').value.trim() : '';
    const newAdminPin = $('admNewAdminPin').value.trim();
    const nextTeacherPin = $('admTeacherPin').value.trim();
    await saveCeoAndSystemPins(newCeoPin, newAdminPin, nextTeacherPin);
  });

  // Admin Tab 4: Holidays
  function renderAdminHolidays() {
    const isCeo = isCeoUnlocked();
    const hols = portalData.holidays || [];
    const list = $('admHolidayList');
    list.replaceChildren();
    if (!hols.length) {
      list.append(el('div', 'att-empty', 'No custom holidays listed (Sundays are still excluded automatically).'));
      return;
    }
    hols.forEach(h => {
      const row = el('div', 'att-list-row');
      const main = el('div', 'att-list-main');
      main.append(el('b', '', humanDate(h.date)), el('span', '', h.name));
      row.append(main);
      if (isCeo) {
        const del = el('button', 'att-sm-btn', 'Remove');
        del.type = 'button';
        del.style.color = '#b91c1c';
        del.addEventListener('click', () => {
          runAdminMutation({action: 'remove_holiday', date: h.date, appliesTo: h.appliesTo || 'ALL'});
        });
        row.append(del);
      }
      list.append(row);
    });
  }

  $('admHolidayForm').addEventListener('submit', async e => {
    e.preventDefault();
    const res = await runAdminMutation({
      action: 'add_holiday',
      date: $('admHolDate').value,
      name: $('admHolName').value.trim(),
      appliesTo: 'ALL'
    });
    if (res && res.ok) {
      $('admHolDate').value = '';
      $('admHolName').value = '';
    }
  });

  // Admin Tab 6: Parent & Student Feedback / Notes Inbox
  document.querySelectorAll('#admFeedbackFilterBar [data-fb-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      admFbFilter = btn.dataset.fbFilter;
      renderAdminFeedback();
    });
  });

  if ($('admFeedbackSearch')) {
    $('admFeedbackSearch').addEventListener('input', e => {
      admFbQuery = e.target.value.trim().toLowerCase();
      renderAdminFeedback();
    });
  }

  function renderAdminFeedback() {
    const box = $('admFeedbackList');
    const summaryEl = $('admFeedbackSummary');
    if (!box) return;
    box.replaceChildren();

    if (!demoMode && portalData && Number(portalData.apiVersion) < 8) {
      box.append(el('div', 'att-alert warn', 'Paste the updated Code.gs (v8) on script.google.com (Manage deployments -> Edit -> New version) to enable cloud storage for Parent & Student feedback notes.'));
      return;
    }

    const allItems = (portalData && Array.isArray(portalData.feedbacks)) ? portalData.feedbacks : [];
    const unreadCnt = allItems.filter(f => f.status === 'unread').length;
    const repliedCnt = allItems.filter(f => Boolean(f.reply)).length;

    document.querySelectorAll('#admFeedbackFilterBar [data-fb-filter]').forEach(b => {
      const k = b.dataset.fbFilter;
      b.classList.toggle('is-active', k === admFbFilter);
      if (k === 'all') b.textContent = 'All (' + allItems.length + ')';
      else if (k === 'unread') b.textContent = 'Unread (' + unreadCnt + ')';
      else if (k === 'replied') b.textContent = 'Replied (' + repliedCnt + ')';
    });

    if (summaryEl) {
      summaryEl.textContent = allItems.length
        ? (allItems.length + (allItems.length === 1 ? ' message received' : ' messages received') + (unreadCnt ? (' · ' + unreadCnt + ' unread') : '') + '. Replies posted here appear directly on that student\'s portal.')
        : 'Messages, academic doubts, and absence notes sent from private student portals will appear here.';
    }

    const filtered = allItems.filter(f => {
      if (admFbFilter === 'unread' && f.status !== 'unread') return false;
      if (admFbFilter === 'replied' && !f.reply) return false;
      if (!admFbQuery) return true;
      return String(f.studentName || '').toLowerCase().indexOf(admFbQuery) !== -1 ||
        String(f.className || '').toLowerCase().indexOf(admFbQuery) !== -1 ||
        String(f.category || '').toLowerCase().indexOf(admFbQuery) !== -1 ||
        String(f.message || '').toLowerCase().indexOf(admFbQuery) !== -1 ||
        String(f.phone || '').indexOf(admFbQuery) !== -1;
    });

    if (!filtered.length) {
      box.append(el('div', 'att-empty', allItems.length ? 'No feedback messages match this filter.' : 'No feedback messages received yet.'));
      return;
    }

    const listWrap = el('div', '');
    listWrap.style.display = 'flex';
    listWrap.style.flexDirection = 'column';
    listWrap.style.gap = '12px';

    filtered.forEach(item => {
      const card = el('div', 'att-fb-item' + (item.status === 'unread' ? ' is-unread' : ''));
      const head = el('div', 'att-fb-item-head');
      const leftInfo = el('div', '');
      leftInfo.style.display = 'flex';
      leftInfo.style.alignItems = 'center';
      leftInfo.style.gap = '8px';
      leftInfo.style.flexWrap = 'wrap';

      const nmStrong = el('strong', '', item.studentName || 'Student');
      nmStrong.style.color = '#111827';
      nmStrong.style.fontSize = '15px';
      leftInfo.append(nmStrong);
      if (item.idNo) leftInfo.append(el('span', 'att-grade-tag', item.idNo));
      leftInfo.append(
        el('span', 'att-fb-cat-tag', item.category || 'Feedback'),
        el('span', '', 'From ' + (item.senderRole || 'Parent') + (item.className ? (' · ' + item.className) : ''))
      );
      if (item.phone && /^\d{10}$/.test(item.phone)) {
        leftInfo.append(el('span', 'att-phone-chip', formatPhoneDisplay(item.phone)));
      }

      const rightTime = el('span', '', item.createdAt || (item.date ? humanDate(item.date) : ''));
      head.append(leftInfo, rightTime);

      const msgP = el('p', 'att-fb-msg', item.message || '');
      card.append(head, msgP);

      if (item.reply) {
        const repBox = el('div', 'att-fb-reply');
        repBox.append(
          el('b', '', 'Ascend Reply' + (item.repliedAt ? (' · ' + item.repliedAt) : '')),
          document.createTextNode(item.reply)
        );
        card.append(repBox);
      }

      const actRow = el('div', 'att-btn-group');
      actRow.style.marginTop = '10px';

      const replyToggleBtn = el('button', 'att-sm-btn', admReplyOpenId === item.id ? 'Close' : (item.reply ? 'Edit Reply' : 'Reply in Portal'));
      replyToggleBtn.type = 'button';
      replyToggleBtn.addEventListener('click', () => {
        admReplyOpenId = admReplyOpenId === item.id ? '' : item.id;
        renderAdminFeedback();
      });
      actRow.append(replyToggleBtn);

      if (item.phone && /^\d{10}$/.test(item.phone)) {
        const waReply = document.createElement('a');
        waReply.className = 'att-wa-btn';
        const waText = 'Hello, regarding your note on the Ascend Student Portal for ' + (item.studentName || 'your child') + ': ';
        waReply.href = 'https://wa.me/91' + item.phone + '?text=' + encodeURIComponent(waText);
        waReply.target = '_blank';
        waReply.rel = 'noopener';
        waReply.textContent = 'Reply on WhatsApp';
        actRow.append(waReply);
      }

      if (!item.reply) {
        const readBtn = el('button', 'att-sm-btn', item.status === 'unread' ? 'Mark Read' : 'Mark Unread');
        readBtn.type = 'button';
        readBtn.addEventListener('click', () => {
          runAdminMutation({action: 'mark_feedback_read', feedbackId: item.id, unread: item.status !== 'unread'});
        });
        actRow.append(readBtn);
      }

      const delBtn = el('button', 'att-sm-btn', 'Delete');
      delBtn.type = 'button';
      delBtn.style.color = '#b91c1c';
      delBtn.addEventListener('click', () => {
        if (window.confirm('Delete this message from ' + (item.studentName || 'student') + '?')) {
          runAdminMutation({action: 'delete_feedback', feedbackId: item.id});
        }
      });
      actRow.append(delBtn);
      card.append(actRow);

      if (admReplyOpenId === item.id) {
        const rForm = el('form', 'att-fb-reply-form');
        const rInp = document.createElement('input');
        rInp.type = 'text';
        rInp.maxLength = 600;
        rInp.placeholder = 'Write a reply visible on ' + (item.studentName || 'this student') + '\'s portal...';
        rInp.value = item.reply || '';
        const rSave = el('button', 'btn btn-primary att-compact-btn', 'Send Reply');
        rSave.type = 'submit';
        rForm.append(rInp, rSave);
        rForm.addEventListener('submit', async ev => {
          ev.preventDefault();
          const res = await runAdminMutation({
            action: 'reply_feedback',
            feedbackId: item.id,
            reply: rInp.value.trim()
          });
          if (res && res.ok) {
            admReplyOpenId = '';
            renderAdminFeedback();
          }
        });
        card.append(rForm);
        setTimeout(() => rInp.focus(), 30);
      }

      listWrap.append(card);
    });

    box.append(listWrap);
  }

  // -------------------------------------------------------------------------
  // SHARED FOOLPROOF TEST MARKS EDITOR (Used by Teacher Tab 2 & Admin Tab 5)
  // -------------------------------------------------------------------------
  function makeMarksTestKey(testName, teacherId, dailyOnly) {
    return String(testName || '').trim().toLowerCase() + '||' + (dailyOnly ? String(teacherId || '').trim() : '');
  }

  function collectSavedTestsForScope(cObj, subject, viewerTeacher) {
    const dailyOnly = isDailyOnlyBatch(cObj);
    const enrolled = ((cObj && cObj.students) || []).filter(s => (s.subjects || []).indexOf(subject) !== -1);
    const enrolledIds = new Set(enrolled.map(s => s.id));
    const byKey = new Map();

    ((portalData && portalData.marks) || []).forEach(m => {
      if (!cObj || m.className !== cObj.name || m.subject !== subject) return;
      if (dailyOnly && viewerTeacher && m.teacherId && m.teacherId !== viewerTeacher.id) return;
      const key = makeMarksTestKey(m.testName, m.teacherId, dailyOnly);
      if (!byKey.has(key)) {
        byKey.set(key, {
          key: key,
          testName: m.testName,
          maxMarks: m.maxMarks || '',
          date: m.date || '',
          teacherId: m.teacherId || '',
          gradedIds: new Set(),
          byStudent: new Map()
        });
      }
      const item = byKey.get(key);
      if (!item.maxMarks && m.maxMarks) item.maxMarks = m.maxMarks;
      if (!item.date && m.date) item.date = m.date;
      if (!item.teacherId && m.teacherId) item.teacherId = m.teacherId;
      if (enrolledIds.has(m.studentId)) {
        item.byStudent.set(m.studentId, m);
        if (String(m.score == null ? '' : m.score).trim() !== '') {
          item.gradedIds.add(m.studentId);
        }
      }
    });

    const allTeachers = getTeachers();
    const tests = Array.from(byKey.values()).map(item => {
      const tObj = item.teacherId ? (allTeachers.find(t => t.id === item.teacherId) || null) : null;
      const ownedByOtherCoTeacher = Boolean(!dailyOnly && viewerTeacher && item.teacherId && item.teacherId !== viewerTeacher.id);
      return {
        key: item.key,
        testName: item.testName,
        maxMarks: item.maxMarks,
        date: item.date,
        teacherId: item.teacherId,
        teacherName: tObj ? tObj.name : '',
        gradedCount: item.gradedIds.size,
        enrolledCount: enrolled.length,
        byStudent: item.byStudent,
        ownedByOtherCoTeacher: ownedByOtherCoTeacher
      };
    });

    tests.sort((a, b) => {
      if (viewerTeacher && a.ownedByOtherCoTeacher !== b.ownedByOtherCoTeacher) {
        return a.ownedByOtherCoTeacher ? 1 : -1;
      }
      return (b.date || '').localeCompare(a.date || '') || a.testName.localeCompare(b.testName);
    });

    return {tests, enrolled, dailyOnly};
  }

  function teacherSubSubjectHints(cObj, subject, viewerTeacher, enrolled) {
    const hints = [];
    if (!viewerTeacher || !cObj) return hints;
    if (isDailyOnlyBatch(cObj)) {
      (enrolled || []).forEach(stu => {
        const raw = String(stu.myAssignedSubjects || '').trim();
        raw.split(',').map(x => x.trim()).filter(Boolean).forEach(sub => {
          if (hints.indexOf(sub) === -1) hints.push(sub);
        });
      });
      if (!hints.length && viewerTeacher.subjectsText) {
        viewerTeacher.subjectsText.split(/[,&]/).map(x => x.trim()).filter(Boolean).forEach(sub => {
          if (hints.indexOf(sub) === -1) hints.push(sub);
        });
      }
      return hints;
    }
    const assignHit = (viewerTeacher.assignments || []).find(a =>
      matchesClassTarget(a.classMatch, cObj) &&
      String(a.subject || '').trim().toLowerCase() === String(subject || '').trim().toLowerCase() &&
      a.detail
    );
    if (assignHit && assignHit.detail) {
      hints.push(assignHit.detail.trim());
    }
    return hints;
  }

  function nextUnusedTestName(basePrefix, existingNamesLower) {
    for (let n = 1; n <= 50; n++) {
      const candidate = basePrefix + ' ' + n;
      if (!existingNamesLower.has(candidate.toLowerCase())) return candidate;
    }
    return basePrefix + ' 1';
  }

  function buildSuggestedTestNames(cObj, subject, viewerTeacher, tests, enrolled) {
    const existingLower = new Set((tests || []).map(t => t.testName.toLowerCase()));
    const out = [];
    const hints = teacherSubSubjectHints(cObj, subject, viewerTeacher, enrolled);
    hints.forEach(h => {
      const shortH = h.replace(/Mathematics/i, 'Maths').replace(/Chemistry\s*&\s*Biology/i, 'Chem & Bio');
      const cand = nextUnusedTestName(shortH + ' Test', existingLower);
      if (out.indexOf(cand) === -1) out.push(cand);
    });
    ['Unit Test', 'Weekly Test', 'Chapter Test', 'Mock Test'].forEach(base => {
      const prefix = (isDailyOnlyBatch(cObj) && hints.length === 1) ? (hints[0] + ' · ' + base) : base;
      const cand = nextUnusedTestName(prefix, existingLower);
      if (out.indexOf(cand) === -1) out.push(cand);
    });
    return out.slice(0, 5);
  }

  function autoDefaultNewTestName(cObj, subject, dateVal, viewerTeacher, enrolled) {
    const dp = shortDateParts(dateVal);
    const hints = teacherSubSubjectHints(cObj, subject, viewerTeacher, enrolled);
    const prefix = hints.length === 1 ? (hints[0] + ' · ') : '';
    return prefix + 'Test (' + dp.dayMonth + ')';
  }

  function getMarksDomConfig(prefix) {
    if (prefix === 'adm') {
      return {
        prefix: 'adm',
        state: admMkState,
        pickerSection: $('admTestPickerSection'),
        pickerLabel: $('admTestPickerLabel'),
        testsBar: $('admExistingTestsBar'),
        modeBanner: $('admMarksModeBanner'),
        testInp: $('admMkTest'),
        maxInp: $('admMkMax'),
        dateInp: $('admMkDate'),
        presetsBar: $('admTestPresetsBar'),
        collisionBox: $('admMarksCollisionNotice'),
        toolbar: $('admMarksToolbar'),
        summaryCounts: $('admMarksSummaryCounts'),
        dirtyBadge: $('admMarksDirtyBadge'),
        toggleRemarksBtn: $('admToggleRemarksBtn'),
        entryList: $('admMarksEntryList'),
        mergeBox: $('admMergeTestBox'),
        deleteBtn: $('admDeleteTestBtn'),
        mergeOpenBtn: $('admMergeTestOpenBtn'),
        saveBtn: $('admSaveMarksBtn'),
        alertBox: $('admMarksSaveAlert') || $('attAdminAlert')
      };
    }
    return {
      prefix: 't',
      state: tMkState,
      pickerSection: $('tTestPickerSection'),
      pickerLabel: $('tTestPickerLabel'),
      testsBar: $('tExistingTestsBar'),
      modeBanner: $('tMarksModeBanner'),
      testInp: $('tMkTest'),
      maxInp: $('tMkMax'),
      dateInp: $('tMkDate'),
      presetsBar: $('tTestPresetsBar'),
      collisionBox: $('tMarksCollisionNotice'),
      toolbar: $('tMarksToolbar'),
      summaryCounts: $('tMarksSummaryCounts'),
      dirtyBadge: $('tMarksDirtyBadge'),
      toggleRemarksBtn: $('tToggleRemarksBtn'),
      entryList: $('tMarksEntryList'),
      mergeBox: $('tMergeTestBox'),
      deleteBtn: $('tDeleteTestBtn'),
      mergeOpenBtn: $('tMergeTestOpenBtn'),
      saveBtn: $('tSaveMarksBtn'),
      alertBox: $('tMarksSaveAlert') || $('attTeacherAlert')
    };
  }

  function loadTestIntoMarksDom(dom, testObj) {
    const st = dom.state;
    st.mode = 'edit';
    st.selectedKey = testObj.key;
    st.originalTestName = testObj.testName;
    st.originalTeacherId = testObj.teacherId || '';
    st.dirty = false;
    st.mergeOpen = false;
    dom.testInp.value = testObj.testName;
    dom.maxInp.value = testObj.maxMarks || '';
    dom.dateInp.value = testObj.date || currentTodayIso();
  }

  function switchMarksDomToNew(dom) {
    const st = dom.state;
    st.mode = 'new';
    st.selectedKey = '';
    st.originalTestName = '';
    st.originalTeacherId = '';
    st.dirty = false;
    st.mergeOpen = false;
    dom.testInp.value = '';
    dom.maxInp.value = '';
    dom.dateInp.value = currentTodayIso();
  }

  function syncMarksEditorContext(dom, cObj, subject, viewerTeacher) {
    const st = dom.state;
    const newCtx = cObj ? (cObj.name + '||' + subject) : '';
    const {tests, enrolled, dailyOnly} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
    const preferred = tests.find(t => !t.ownedByOtherCoTeacher) || null;

    if (st.contextKey !== newCtx) {
      st.contextKey = newCtx;
      st.showRemarks = false;
      if (preferred) loadTestIntoMarksDom(dom, preferred);
      else switchMarksDomToNew(dom);
      return {tests, enrolled, dailyOnly};
    }

    if (st.mode === 'edit') {
      let cur = tests.find(t => t.key === st.selectedKey) || null;
      if (!cur && st.originalTestName) {
        cur = tests.find(t => t.testName.toLowerCase() === st.originalTestName.toLowerCase()) || null;
      }
      if (cur) {
        st.selectedKey = cur.key;
        st.originalTestName = cur.testName;
        st.originalTeacherId = cur.teacherId || '';
        if (!st.dirty) {
          dom.testInp.value = cur.testName;
          dom.maxInp.value = cur.maxMarks || '';
          dom.dateInp.value = cur.date || currentTodayIso();
        }
      } else if (preferred) {
        loadTestIntoMarksDom(dom, preferred);
      } else {
        switchMarksDomToNew(dom);
      }
    } else if (!st.dirty) {
      if (!dom.dateInp.value) dom.dateInp.value = currentTodayIso();
    }

    return {tests, enrolled, dailyOnly};
  }

  function updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled) {
    const st = dom.state;
    const typedName = dom.testInp.value.trim();
    const dateVal = dom.dateInp.value || currentTodayIso();

    // 1. Mode Banner & Primary Save Button Label (Clean, Direct, No Emojis)
    dom.modeBanner.replaceChildren();
    if (st.mode === 'edit' && st.originalTestName) {
      dom.modeBanner.className = 'att-marks-mode-banner is-edit';
      dom.modeBanner.append(el('b', '', 'Updating Saved Test: "' + st.originalTestName + '"'));
      dom.saveBtn.textContent = 'Update Test Marks';
    } else {
      dom.modeBanner.className = 'att-marks-mode-banner is-new';
      dom.modeBanner.append(el('b', '', tests.length ? 'Creating a Brand-New Test' : 'Enter New Test Marks'));
      dom.saveBtn.textContent = 'Save New Test';
    }

    // 2. Dirty State Pill
    if (dom.dirtyBadge) {
      if (st.dirty) {
        dom.dirtyBadge.hidden = false;
        dom.dirtyBadge.className = 'att-state-pill is-dirty';
        dom.dirtyBadge.textContent = 'Unsaved changes';
      } else if (st.mode === 'edit' && st.originalTestName) {
        dom.dirtyBadge.hidden = false;
        dom.dirtyBadge.className = 'att-state-pill is-saved';
        dom.dirtyBadge.textContent = 'Saved';
      } else {
        dom.dirtyBadge.hidden = true;
        dom.dirtyBadge.textContent = '';
      }
    }

    // 3. Delete & Merge Buttons Visibility (Restricted from Office Admin across both Admin Tab 5 and Mark Attendance Tab 2!)
    const allowTestDestructive = unlockedRole !== 'admin';
    if (dom.deleteBtn) dom.deleteBtn.hidden = !(allowTestDestructive && st.mode === 'edit' && st.originalTestName);
    if (dom.mergeOpenBtn) dom.mergeOpenBtn.hidden = !(allowTestDestructive && !(cObj && cObj._isUnifiedIcse10OneToOne) && st.mode === 'edit' && st.originalTestName && tests.length >= 2);

    // 4. Quick Presets Bar (only in + New Test mode)
    if (dom.presetsBar) {
      dom.presetsBar.replaceChildren();
      if (st.mode === 'new' && enrolled.length > 0) {
        const suggestions = buildSuggestedTestNames(cObj, subject, viewerTeacher, tests, enrolled);
        if (suggestions.length) {
          dom.presetsBar.hidden = false;
          dom.presetsBar.append(el('span', 'att-presets-label', 'Quick Test Names:'));
          suggestions.forEach(sug => {
            const ch = el('button', 'att-preset-chip', sug);
            ch.type = 'button';
            ch.addEventListener('click', () => {
              dom.testInp.value = sug;
              st.dirty = true;
              updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
              if (!dom.maxInp.value.trim()) dom.maxInp.focus();
            });
            dom.presetsBar.append(ch);
          });
        } else {
          dom.presetsBar.hidden = true;
        }
      } else {
        dom.presetsBar.hidden = true;
      }
    }

    // 5. Duplicate / Same-Date Collision Guard
    if (dom.collisionBox) {
      dom.collisionBox.replaceChildren();
      let collidingTest = null;
      let collisionReason = '';
      if (st.mode === 'new' && tests.length) {
        const checkCandidate = typedName || autoDefaultNewTestName(cObj, subject, dateVal, viewerTeacher, enrolled);
        const exactHit = tests.find(t => t.testName.toLowerCase() === checkCandidate.toLowerCase());
        if (exactHit) {
          collidingTest = exactHit;
          collisionReason = typedName
            ? ('A saved test named "' + exactHit.testName + '" already exists (' + exactHit.gradedCount + '/' + exactHit.enrolledCount + ' graded).')
            : ('A saved test "' + exactHit.testName + '" already exists for ' + shortDateParts(dateVal).dayMonth + '.');
        } else if (!typedName) {
          const sameDateHit = tests.find(t => t.date === dateVal && !t.ownedByOtherCoTeacher);
          if (sameDateHit) {
            collidingTest = sameDateHit;
            collisionReason = 'Saved test "' + sameDateHit.testName + '" is already recorded on ' + shortDateParts(dateVal).dayMonth + '.';
          }
        }
      } else if (st.mode === 'edit' && typedName && st.originalTestName && typedName.toLowerCase() !== st.originalTestName.toLowerCase()) {
        const renameHit = tests.find(t => t.key !== st.selectedKey && t.testName.toLowerCase() === typedName.toLowerCase());
        if (renameHit) {
          collidingTest = renameHit;
          collisionReason = 'Another saved test is already named "' + renameHit.testName + '". Use Merge below to combine duplicate tests, or choose a different name.';
        }
      }

      if (collidingTest) {
        dom.collisionBox.hidden = false;
        dom.collisionBox.append(el('span', '', collisionReason));
        if (st.mode === 'new') {
          const loadBtn = el('button', 'btn btn-primary att-compact-btn', 'Load "' + collidingTest.testName + '"');
          loadBtn.type = 'button';
          loadBtn.addEventListener('click', () => {
            loadTestIntoMarksDom(dom, collidingTest);
            renderMarksEditorPanel(dom, cObj, subject, viewerTeacher);
          });
          dom.collisionBox.append(loadBtn);
        }
      } else {
        dom.collisionBox.hidden = true;
      }
    }
  }

  function refreshMarksLiveSummary(dom) {
    if (!dom.summaryCounts || !dom.entryList) return;
    const rows = Array.from(dom.entryList.querySelectorAll('.att-tmk-row'));
    if (!rows.length) {
      if (dom.toolbar) dom.toolbar.hidden = true;
      return;
    }
    if (dom.toolbar) dom.toolbar.hidden = false;
    const mxNum = Number(dom.maxInp.value.trim());
    const validMax = Number.isFinite(mxNum) && mxNum > 0;
    let graded = 0;
    let abCount = 0;
    let sumNum = 0;
    let numCount = 0;

    rows.forEach(r => {
      const scInp = r.querySelector('.tmk-score');
      const raw = scInp ? scInp.value.trim() : '';
      if (!raw) return;
      if (/^(ab|absent)$/i.test(raw)) {
        graded++;
        abCount++;
        return;
      }
      const n = Number(raw);
      if (Number.isFinite(n)) {
        graded++;
        if (n >= 0 && (!validMax || n <= mxNum)) {
          sumNum += n;
          numCount++;
        }
      }
    });

    const chips = [
      el('span', 'cnt-chip', rows.length + ' Students'),
      el('span', 'cnt-chip p', graded + ' Graded')
    ];
    if (abCount) chips.push(el('span', 'cnt-chip a', abCount + ' Absent (AB)'));
    if (numCount > 0 && validMax) {
      chips.push(el('span', 'cnt-chip', 'Avg: ' + (Math.round((sumNum / numCount) * 10) / 10) + '/' + dom.maxInp.value.trim() + ' (' + Math.round(((sumNum / numCount) / mxNum) * 100) + '%)'));
    }
    dom.summaryCounts.replaceChildren(...chips);
  }

  function renderMergeDuplicateBox(dom, cObj, subject, viewerTeacher, tests) {
    const box = dom.mergeBox;
    if (!box) return;
    box.replaceChildren();
    const st = dom.state;
    if (unlockedRole === 'admin' || !st.mergeOpen || st.mode !== 'edit' || tests.length < 2) {
      box.hidden = true;
      return;
    }
    const others = tests.filter(t => t.key !== st.selectedKey);
    if (!others.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const title = el('strong', '', 'Merge Duplicate Test "' + st.originalTestName + '" into Another Saved Test:');
    const help = el('div', 'att-help-line', 'All non-empty marks & remarks from "' + st.originalTestName + '" will update the selected target test (keeping all other students\' marks in the target test intact), and the duplicate "' + st.originalTestName + '" will be removed.');
    const ctrls = el('div', 'att-merge-controls');
    const sel = document.createElement('select');
    others.forEach(t => {
      const dt = t.date ? (' · ' + shortDateParts(t.date).dayMonth) : '';
      const mx = t.maxMarks ? (' · Max ' + t.maxMarks) : '';
      sel.append(new Option(t.testName + dt + mx + ' (' + t.gradedCount + '/' + t.enrolledCount + ' graded)', t.key));
    });
    const confirmBtn = el('button', 'btn btn-primary att-compact-btn', 'Merge Marks & Delete Duplicate');
    confirmBtn.type = 'button';
    confirmBtn.addEventListener('click', () => {
      const targetTest = others.find(t => t.key === sel.value);
      if (targetTest) submitMarksEditorMerge(dom, cObj, subject, viewerTeacher, targetTest);
    });
    const cancelBtn = el('button', 'att-sm-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => {
      st.mergeOpen = false;
      box.hidden = true;
    });
    ctrls.append(sel, confirmBtn, cancelBtn);
    box.append(title, help, ctrls);
  }

  function renderMarksEditorPanel(dom, cObj, subject, viewerTeacher) {
    if (!cObj || !subject) {
      dom.entryList.replaceChildren(el('div', 'att-empty', 'Select a Class / Batch and Subject with enrolled students first.'));
      if (dom.pickerSection) dom.pickerSection.hidden = true;
      if (dom.modeBanner) dom.modeBanner.hidden = true;
      if (dom.toolbar) dom.toolbar.hidden = true;
      if (dom.deleteBtn) dom.deleteBtn.hidden = true;
      if (dom.mergeOpenBtn) dom.mergeOpenBtn.hidden = true;
      if (dom.mergeBox) dom.mergeBox.hidden = true;
      return;
    }

    const {tests, enrolled, dailyOnly} = syncMarksEditorContext(dom, cObj, subject, viewerTeacher);
    const st = dom.state;

    // 1. Render Prominent Saved Test Cards + "+ Create New Test" Button
    if (dom.pickerSection && dom.testsBar) {
      dom.testsBar.replaceChildren();
      if (tests.length > 0) {
        dom.pickerSection.hidden = false;
        if (dom.pickerLabel) {
          dom.pickerLabel.textContent = 'Saved Tests (' + tests.length + ')';
        }
        tests.forEach(t => {
          const isCurrent = st.mode === 'edit' && st.selectedKey === t.key;
          const cardBtn = el('button', 'att-test-card-btn' + (isCurrent ? ' is-active' : ''));
          cardBtn.type = 'button';
          const topLine = el('span', 'att-test-card-top');
          topLine.append(el('span', '', t.testName));
          if (isCurrent) {
            topLine.append(el('span', 'att-test-card-tag', 'Editing'));
          }
          const metaParts = [];
          if (t.date) metaParts.push(shortDateParts(t.date).dayMonth);
          if (t.maxMarks) metaParts.push('Max ' + t.maxMarks);
          metaParts.push(t.gradedCount + '/' + t.enrolledCount + ' graded');
          if ((dailyOnly && !viewerTeacher && t.teacherName) || t.ownedByOtherCoTeacher) {
            metaParts.push(t.teacherName);
          }
          const metaLine = el('span', 'att-test-card-meta', metaParts.join(' · '));
          cardBtn.append(topLine, metaLine);
          cardBtn.addEventListener('click', () => {
            if (st.mode === 'edit' && st.selectedKey === t.key) return;
            if (st.dirty && !window.confirm('Discard unsaved mark changes and load "' + t.testName + '"?')) return;
            if (dom.alertBox) showAlert(dom.alertBox, '', '');
            loadTestIntoMarksDom(dom, t);
            renderMarksEditorPanel(dom, cObj, subject, viewerTeacher);
          });
          dom.testsBar.append(cardBtn);
        });

        const newBtn = el('button', 'att-new-test-card-btn' + (st.mode === 'new' ? ' is-active' : ''), '+ Create New Test');
        newBtn.type = 'button';
        newBtn.addEventListener('click', () => {
          if (st.mode === 'new' && !st.dirty) {
            dom.testInp.focus();
            return;
          }
          if (st.dirty && !window.confirm('Discard unsaved mark changes and start a brand-new test?')) return;
          if (dom.alertBox) showAlert(dom.alertBox, '', '');
          switchMarksDomToNew(dom);
          renderMarksEditorPanel(dom, cObj, subject, viewerTeacher);
          dom.testInp.focus();
        });
        dom.testsBar.append(newBtn);
      } else {
        dom.pickerSection.hidden = true;
      }
    }

    if (dom.modeBanner) dom.modeBanner.hidden = !enrolled.length;

    const box = dom.entryList;
    box.replaceChildren();
    if (!enrolled.length) {
      box.append(el('div', 'att-empty', 'No students enrolled in ' + (dailyOnly ? cObj.name : (cObj.name + ' · ' + subject)) + ' yet.'));
      if (dom.toolbar) dom.toolbar.hidden = true;
      if (dom.presetsBar) dom.presetsBar.hidden = true;
      if (dom.collisionBox) dom.collisionBox.hidden = true;
      if (dom.deleteBtn) dom.deleteBtn.hidden = true;
      if (dom.mergeOpenBtn) dom.mergeOpenBtn.hidden = true;
      if (dom.mergeBox) dom.mergeBox.hidden = true;
      return;
    }

    const activeSavedTest = (st.mode === 'edit' && st.selectedKey)
      ? (tests.find(t => t.key === st.selectedKey) || null)
      : null;

    // Auto-expand mobile remarks if any loaded student already has a remark
    const anyExistingRemark = Boolean(activeSavedTest && enrolled.some(stu => {
      const rec = activeSavedTest.byStudent.get(stu.id);
      return rec && String(rec.remarks || '').trim() !== '';
    }));
    if (anyExistingRemark) st.showRemarks = true;
    box.classList.toggle('att-marks-show-remarks', Boolean(st.showRemarks));
    if (dom.toggleRemarksBtn) {
      dom.toggleRemarksBtn.textContent = st.showRemarks ? 'Hide Remarks' : '+ Add Remarks';
    }

    // 1-Tap Teacher Quick-Remark Chips (Pure input helper — zero change to save payload!)
    let activeRemTarget = null;
    const quickRemList = (window.ASCEND_LEARNING_CATALOG && Array.isArray(window.ASCEND_LEARNING_CATALOG.TEACHER_QUICK_REMARKS))
      ? window.ASCEND_LEARNING_CATALOG.TEACHER_QUICK_REMARKS
      : ['Good improvement', 'Strong conceptual clarity', 'Revise formulas & units', 'Show intermediate steps', 'Practise numericals daily'];
    const quickRemBar = el('div', 'att-quick-rem-bar no-print');
    quickRemBar.hidden = !st.showRemarks;
    const quickRemTop = el('div', 'att-quick-rem-top');
    const quickRemTargetLabel = el('span', '', '1-Tap Coaching Remarks — tap a student\'s Remark box, then tap a phrase:');
    quickRemTop.append(quickRemTargetLabel);
    const quickRemChips = el('div', 'att-quick-rem-chips');
    quickRemList.forEach(phrase => {
      const chip = el('button', 'att-qrem-chip', '+ ' + phrase);
      chip.type = 'button';
      chip.addEventListener('mousedown', ev => ev.preventDefault());
      chip.addEventListener('click', () => {
        if (!activeRemTarget) {
          const firstRem = box.querySelector('.tmk-rem');
          if (firstRem) activeRemTarget = {inp: firstRem, name: (firstRem.closest('.att-tmk-row') && firstRem.closest('.att-tmk-row').dataset.studentName) || 'Student'};
        }
        if (!activeRemTarget || !activeRemTarget.inp) return;
        const inp = activeRemTarget.inp;
        const cur = inp.value.trim();
        let next = cur;
        if (!cur) {
          next = phrase;
        } else if (cur.toLowerCase().indexOf(phrase.toLowerCase()) === -1) {
          const cand = cur + ' · ' + phrase;
          next = cand.length <= 80 ? cand : phrase;
        }
        inp.value = next.slice(0, 80);
        inp.dispatchEvent(new Event('input', {bubbles: true}));
        inp.focus();
      });
      quickRemChips.append(chip);
    });
    quickRemBar.append(quickRemTop, quickRemChips);
    box.append(quickRemBar);

    const head = el('div', 'att-tmk-head');
    head.append(
      el('span', '', '#'),
      el('span', '', 'Student Name'),
      el('span', '', 'Marks'),
      el('span', '', 'Remark')
    );
    box.append(head);

    const curMaxStr = dom.maxInp.value.trim();
    const scoreInputs = [];

    enrolled.forEach((stu, idx) => {
      const existing = activeSavedTest ? (activeSavedTest.byStudent.get(stu.id) || null) : null;
      const initScore = existing ? String(existing.score == null ? '' : existing.score) : '';
      const initRem = existing ? String(existing.remarks || '') : '';

      const row = el('div', 'att-tmk-row' + (initRem.trim() ? ' has-remark' : ''));
      row.dataset.studentId = stu.id;
      row.dataset.studentName = stu.name;

      const numSpan = el('span', 'att-tap-num', String(idx + 1).padStart(2, '0'));
      const nmStrong = el('div', 'att-tmk-name', stu.name);
      const ctxTag = studentContextTagText(stu);
      if (ctxTag) nmStrong.append(el('span', 'att-grade-tag', ctxTag));

      const scoreWrap = el('div', 'att-tmk-score-wrap');
      const scInp = document.createElement('input');
      scInp.type = 'text';
      scInp.inputMode = 'decimal';
      scInp.className = 'tmk-score';
      scInp.placeholder = '—';
      scInp.setAttribute('aria-label', 'Marks for ' + stu.name);
      scInp.value = initScore;
      scoreInputs.push(scInp);

      const ofSpan = el('span', 'att-tmk-of', curMaxStr ? ('/ ' + curMaxStr) : '');
      const abBtn = el('button', 'att-ab-btn', 'AB');
      abBtn.type = 'button';
      abBtn.title = 'Mark ' + stu.name + ' Absent (AB) for this test';
      const liveBadgeWrap = el('span');

      function syncRowVisualState() {
        const mxVal = dom.maxInp.value.trim();
        ofSpan.textContent = mxVal ? ('/ ' + mxVal) : '';
        liveBadgeWrap.replaceChildren();
        scInp.classList.remove('is-over', 'is-ab');
        row.classList.remove('is-ab-row');
        const raw = scInp.value.trim();
        const isAb = /^(ab|absent)$/i.test(raw);
        abBtn.classList.toggle('is-active', isAb);
        if (!raw) return;
        if (isAb) {
          scInp.classList.add('is-ab');
          row.classList.add('is-ab-row');
          return;
        }
        const sNum = Number(raw);
        const mNum = Number(mxVal);
        if (!Number.isFinite(sNum) || sNum < 0 || (Number.isFinite(mNum) && mNum > 0 && sNum > mNum)) {
          scInp.classList.add('is-over');
        } else if (Number.isFinite(mNum) && mNum > 0) {
          const pct = Math.round((sNum / mNum) * 100);
          const cls = pct >= 80 ? 'pct-pill good' : pct < 50 ? 'pct-pill low' : 'pct-pill';
          liveBadgeWrap.append(el('span', cls, pct + '%'));
        }
      }

      scInp.addEventListener('focus', () => {
        if (/^(ab|absent)$/i.test(scInp.value.trim())) scInp.select();
      });

      scInp.addEventListener('input', () => {
        if (/^(?:ab|absent)(\d.*)$/i.test(scInp.value.trim())) {
          scInp.value = scInp.value.trim().replace(/^(?:ab|absent)/i, '');
        }
        st.dirty = true;
        if (dom.alertBox) showAlert(dom.alertBox, '', '');
        syncRowVisualState();
        refreshMarksLiveSummary(dom);
        updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
      });

      scInp.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === 'ArrowDown') {
          ev.preventDefault();
          const nextInp = scoreInputs[idx + 1];
          if (nextInp) { nextInp.focus(); nextInp.select(); }
        } else if (ev.key === 'ArrowUp') {
          ev.preventDefault();
          const prevInp = scoreInputs[idx - 1];
          if (prevInp) { prevInp.focus(); prevInp.select(); }
        }
      });

      abBtn.addEventListener('click', () => {
        const wasAb = /^(ab|absent)$/i.test(scInp.value.trim());
        scInp.value = wasAb ? '' : 'AB';
        st.dirty = true;
        if (dom.alertBox) showAlert(dom.alertBox, '', '');
        syncRowVisualState();
        refreshMarksLiveSummary(dom);
        updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
        if (wasAb) scInp.focus();
      });

      syncRowVisualState();
      scoreWrap.append(scInp, ofSpan, abBtn, liveBadgeWrap);

      const rmInp = document.createElement('input');
      rmInp.type = 'text';
      rmInp.className = 'att-tmk-rem tmk-rem';
      rmInp.maxLength = 80;
      rmInp.placeholder = 'Remark (optional)';
      rmInp.value = initRem;
      rmInp.addEventListener('focus', () => {
        activeRemTarget = {inp: rmInp, name: stu.name};
        quickRemBar.hidden = false;
        quickRemTargetLabel.textContent = '1-Tap Coaching Remark for ' + stu.name + ':';
      });
      rmInp.addEventListener('input', () => {
        st.dirty = true;
        row.classList.toggle('has-remark', Boolean(rmInp.value.trim()));
        if (dom.alertBox) showAlert(dom.alertBox, '', '');
        updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
      });

      row.append(numSpan, nmStrong, scoreWrap, rmInp);
      box.append(row);
    });

    updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
    refreshMarksLiveSummary(dom);
    renderMergeDuplicateBox(dom, cObj, subject, viewerTeacher, tests);
  }

  async function submitMarksEditorSave(dom, cObj, subject, viewerTeacher) {
    if (busy || !portalData || !cObj || !subject) return;
    const st = dom.state;
    const alertBox = dom.alertBox;
    const maxMarks = dom.maxInp.value.trim();
    const numMax = Number(maxMarks);
    const dateVal = dom.dateInp.value || currentTodayIso();

    if (!maxMarks || !Number.isFinite(numMax) || numMax <= 0) {
      showAlert(alertBox, 'error', 'Please enter Total Marks (e.g. 20, 50, 80) before saving.');
      dom.maxInp.focus();
      return;
    }

    const {tests, enrolled, dailyOnly} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
    let testName = dom.testInp.value.trim();

    if (!testName) {
      if (st.mode === 'edit' && st.originalTestName) {
        testName = st.originalTestName;
        dom.testInp.value = testName;
      } else {
        const autoName = autoDefaultNewTestName(cObj, subject, dateVal, viewerTeacher, enrolled);
        const existingAuto = tests.find(t => t.testName.toLowerCase() === autoName.toLowerCase());
        if (existingAuto) {
          const sug = buildSuggestedTestNames(cObj, subject, viewerTeacher, tests, enrolled)[0] || 'Unit Test 2';
          showAlert(alertBox, 'error', 'A saved test named "' + existingAuto.testName + '" already exists. Tap "' + existingAuto.testName + '" at the top to update its marks, or type a new Test Name (e.g. ' + sug + ').');
          dom.testInp.focus();
          return;
        }
        testName = autoName;
        dom.testInp.value = testName;
      }
    }

    if (st.mode === 'new') {
      const clash = tests.find(t => t.testName.toLowerCase() === testName.toLowerCase());
      if (clash) {
        showAlert(alertBox, 'error', 'A saved test named "' + clash.testName + '" already exists! Tap "' + clash.testName + '" at the top (or the Load & Update button above) to update its marks instead of creating a duplicate.');
        updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
        return;
      }
    } else if (st.originalTestName && testName.toLowerCase() !== st.originalTestName.toLowerCase()) {
      const renameClash = tests.find(t => t.key !== st.selectedKey && t.testName.toLowerCase() === testName.toLowerCase());
      if (renameClash) {
        showAlert(alertBox, 'error', 'Another saved test is already named "' + renameClash.testName + '". Use "Merge Duplicate into Another Test..." below to combine them, or pick a different Test Name.');
        return;
      }
    }

    const rows = Array.from(dom.entryList.querySelectorAll('.att-tmk-row'));
    const entries = [];
    let nonEmptyCount = 0;
    for (const r of rows) {
      let sc = r.querySelector('.tmk-score').value.trim();
      const rm = r.querySelector('.tmk-rem').value.trim();
      if (sc) {
        if (/^(ab|absent)$/i.test(sc)) {
          sc = 'AB';
        } else {
          const sNum = Number(sc);
          if (!Number.isFinite(sNum) || sNum < 0 || sNum > numMax) {
            showAlert(alertBox, 'error', 'Check marks for ' + r.dataset.studentName + ': "' + sc + '" must be between 0 and Total Marks (' + maxMarks + '), or AB.');
            r.querySelector('.tmk-score').focus();
            return;
          }
        }
        nonEmptyCount++;
      }
      entries.push({studentId: r.dataset.studentId, score: sc, remarks: rm});
    }

    if (st.mode === 'new' && nonEmptyCount === 0) {
      showAlert(alertBox, 'error', 'Enter marks (or tap AB) for at least one student before saving a new test.');
      const firstScore = dom.entryList.querySelector('.tmk-score');
      if (firstScore) firstScore.focus();
      return;
    }

    if (st.mode === 'edit' && nonEmptyCount === 0) {
      if (!window.confirm('All student boxes are empty — clear all saved marks for "' + testName + '"?')) return;
    }

    const wasEdit = st.mode === 'edit';
    const prevOriginalName = wasEdit ? st.originalTestName : '';
    const effectiveTeacherId = st.originalTeacherId || (viewerTeacher ? viewerTeacher.id : '');

    busy = true;
    dom.saveBtn.disabled = true;
    dom.saveBtn.textContent = wasEdit ? 'Updating...' : 'Saving...';
    if (dom.prefix === 't') clearTeacherAlerts();
    else showAlert(alertBox, '', '');

    let res = null;
    if (cObj._isUnifiedIcse10OneToOne) {
      const curTestObj = wasEdit
        ? (tests.find(t => t.key === st.selectedKey) || tests.find(t => t.testName.toLowerCase() === prevOriginalName.toLowerCase()) || null)
        : null;
      const chosenTchrObj = viewerTeacher || (effectiveTeacherId ? (getTeachers().find(t => t.id === effectiveTeacherId) || null) : null);
      const groups = new Map();

      enrolled.forEach(stu => {
        const entryHit = entries.find(e => e.studentId === stu.id);
        const scVal = entryHit ? entryHit.score : '';
        const rmVal = entryHit ? entryHit.remarks : '';
        const existingMark = (curTestObj && curTestObj.byStudent) ? curTestObj.byStudent.get(stu.id) : null;
        if (!scVal && !existingMark) return;

        const targetCls = (existingMark && existingMark._rawClassName)
          || (stu._backendTarget && stu._backendTarget.className)
          || ONE_TO_ONE_CLASS_NAME;
        const targetSub = (existingMark && existingMark._rawSubject)
          || resolveSayameeBackendSubject(stu, viewerTeacher, chosenTchrObj);
        const targetStuId = (existingMark && existingMark._rawStudentId)
          || (stu._backendTarget && stu._backendTarget.studentId)
          || stu.id;

        const gKey = targetCls + '||' + targetSub;
        if (!groups.has(gKey)) {
          groups.set(gKey, {className: targetCls, subject: targetSub, entries: []});
        }
        groups.get(gKey).entries.push({studentId: targetStuId, score: scVal, remarks: rmVal});
      });

      for (const grp of groups.values()) {
        res = await apiPost({
          action: 'save_marks',
          code: activeCode,
          className: grp.className,
          subject: grp.subject,
          date: dateVal,
          maxMarks: maxMarks,
          testName: testName,
          originalTestName: prevOriginalName,
          createNew: !wasEdit,
          teacherId: effectiveTeacherId,
          entries: grp.entries
        });
        if (!res || !res.ok) break;
      }
    } else {
      res = await apiPost({
        action: 'save_marks',
        code: activeCode,
        className: cObj.name,
        subject: subject,
        date: dateVal,
        maxMarks: maxMarks,
        testName: testName,
        originalTestName: prevOriginalName,
        createNew: !wasEdit,
        teacherId: effectiveTeacherId,
        entries: entries
      });

      // Seamless fallback if live backend is still Code.gs v5 (apiVersion < 6) and teacher renamed an existing test!
      if (res && res.ok && wasEdit && prevOriginalName && prevOriginalName.toLowerCase() !== testName.toLowerCase() && (!res.apiVersion || Number(res.apiVersion) < 6)) {
        const cleanupRes = await apiPost({
          action: 'delete_test_marks',
          code: activeCode,
          className: cObj.name,
          subject: subject,
          testName: prevOriginalName,
          teacherId: effectiveTeacherId
        });
        if (cleanupRes && cleanupRes.ok) {
          cleanupRes.savedTestName = testName;
          cleanupRes.notice = 'Updated existing test "' + testName + '" (renamed from "' + prevOriginalName + '") — ' + nonEmptyCount + (nonEmptyCount === 1 ? ' student' : ' students') + ' (Total Marks: ' + maxMarks + ').';
          res = cleanupRes;
        }
      }
    }

    busy = false;
    dom.saveBtn.disabled = false;

    if (!res || !res.ok) {
      dom.saveBtn.textContent = wasEdit ? 'Update Test Marks' : 'Save New Test';
      showAlert(alertBox, 'error', (res && res.message) || 'Could not save marks.');
      return;
    }

    const finalTestName = res.savedTestName || testName;
    st.mode = 'edit';
    st.originalTestName = finalTestName;
    st.originalTeacherId = effectiveTeacherId;
    st.selectedKey = makeMarksTestKey(finalTestName, effectiveTeacherId, dailyOnly);
    st.dirty = false;
    st.mergeOpen = false;
    dom.testInp.value = finalTestName;

    applyPortalData(res, false);
    const fallbackNotice = wasEdit
      ? ('✓ Updated existing test "' + finalTestName + '" — ' + nonEmptyCount + ' student(s) graded.')
      : ('✓ Saved new test "' + finalTestName + '" — ' + nonEmptyCount + ' student(s) graded.');
    showAlert(alertBox, 'ok', res.notice || fallbackNotice);
  }

  async function submitMarksEditorDelete(dom, cObj, subject) {
    const st = dom.state;
    if (busy || !cObj || !subject || st.mode !== 'edit' || !st.originalTestName) return;
    if (unlockedRole === 'admin') {
      showAlert(dom.alertBox, 'error', 'Deleting an entire saved test is restricted to CEO / Director or the Subject Teacher.');
      return;
    }
    if (!window.confirm('Delete all saved marks for "' + st.originalTestName + '"?')) return;
    const deletedName = st.originalTestName;
    const deletedTeacherId = st.originalTeacherId;
    const alertBox = dom.alertBox;

    busy = true;
    if (dom.prefix === 't') clearTeacherAlerts();
    else showAlert(alertBox, '', '');

    let res = null;
    if (cObj._isUnifiedIcse10OneToOne) {
      const matchingMarks = ((portalData && portalData.marks) || []).filter(m =>
        m.className === cObj.name &&
        String(m.testName || '').toLowerCase() === deletedName.toLowerCase() &&
        (!deletedTeacherId || !m.teacherId || m.teacherId === deletedTeacherId)
      );
      const targets = new Map();
      matchingMarks.forEach(m => {
        const rCls = m._rawClassName || cObj.name;
        const rSub = m._rawSubject || subject;
        targets.set(rCls + '||' + rSub, {className: rCls, subject: rSub});
      });
      for (const tgt of targets.values()) {
        res = await apiPost({
          action: 'delete_test_marks',
          code: activeCode,
          className: tgt.className,
          subject: tgt.subject,
          testName: deletedName,
          teacherId: deletedTeacherId
        });
        if (!res || !res.ok) break;
      }
    } else {
      res = await apiPost({
        action: 'delete_test_marks',
        code: activeCode,
        className: cObj.name,
        subject: subject,
        testName: deletedName,
        teacherId: deletedTeacherId
      });
    }
    busy = false;

    if (!res || !res.ok) {
      showAlert(alertBox, 'error', (res && res.message) || 'Could not delete test.');
      return;
    }

    st.contextKey = '';
    st.dirty = false;
    st.mergeOpen = false;
    applyPortalData(res, false);
    showAlert(alertBox, 'ok', res.notice || ('Deleted test marks: ' + deletedName + '.'));
  }

  async function submitMarksEditorMerge(dom, cObj, subject, viewerTeacher, targetTest) {
    const st = dom.state;
    if (busy || !cObj || !subject || st.mode !== 'edit' || !st.originalTestName || !targetTest) return;
    if (unlockedRole === 'admin') {
      showAlert(dom.alertBox, 'error', 'Merging or deleting tests is restricted to CEO / Director or the Subject Teacher.');
      return;
    }
    const sourceName = st.originalTestName;
    const alertBox = dom.alertBox;

    const targetMaxStr = String(targetTest.maxMarks || dom.maxInp.value || '').trim();
    const targetMaxNum = Number(targetMaxStr);
    if (!targetMaxStr || !Number.isFinite(targetMaxNum) || targetMaxNum <= 0) {
      showAlert(alertBox, 'error', 'Target test "' + targetTest.testName + '" does not have valid Total Marks.');
      return;
    }

    // Start from targetTest's saved marks and overlay every non-empty score/remark currently on screen from source test!
    const rows = Array.from(dom.entryList.querySelectorAll('.att-tmk-row'));
    const mergedEntries = [];
    let count = 0;
    for (const r of rows) {
      const sid = r.dataset.studentId;
      const targetRec = targetTest.byStudent.get(sid) || null;
      let curSc = r.querySelector('.tmk-score').value.trim();
      const curRm = r.querySelector('.tmk-rem').value.trim();
      const finalSc = curSc !== '' ? curSc : (targetRec ? String(targetRec.score || '').trim() : '');
      const finalRm = curRm !== '' ? curRm : (targetRec ? String(targetRec.remarks || '').trim() : '');
      if (finalSc) {
        if (!/^(ab|absent)$/i.test(finalSc)) {
          const sNum = Number(finalSc);
          if (!Number.isFinite(sNum) || sNum < 0 || sNum > targetMaxNum) {
            showAlert(alertBox, 'error', 'Cannot merge: ' + r.dataset.studentName + ' has marks "' + finalSc + '" exceeding target Total Marks (' + targetMaxStr + ').');
            return;
          }
        }
        count++;
      }
      mergedEntries.push({studentId: sid, score: /^(ab|absent)$/i.test(finalSc) ? 'AB' : finalSc, remarks: finalRm});
    }

    if (!window.confirm('Merge marks from "' + sourceName + '" into "' + targetTest.testName + '" and remove duplicate "' + sourceName + '"?')) {
      return;
    }

    busy = true;
    if (dom.prefix === 't') clearTeacherAlerts();
    else showAlert(alertBox, '', '');

    let res = await apiPost({
      action: 'save_marks',
      code: activeCode,
      className: cObj.name,
      subject: subject,
      date: targetTest.date || dom.dateInp.value || currentTodayIso(),
      maxMarks: targetMaxStr,
      testName: targetTest.testName,
      originalTestName: targetTest.testName,
      mergeFromTestName: sourceName,
      allowOverwrite: true,
      teacherId: targetTest.teacherId || st.originalTeacherId || (viewerTeacher ? viewerTeacher.id : ''),
      entries: mergedEntries
    });

    // Fallback cleanup if live backend is Code.gs v5
    if (res && res.ok && sourceName.toLowerCase() !== targetTest.testName.toLowerCase() && (!res.apiVersion || Number(res.apiVersion) < 6)) {
      const delRes = await apiPost({
        action: 'delete_test_marks',
        code: activeCode,
        className: cObj.name,
        subject: subject,
        testName: sourceName,
        teacherId: st.originalTeacherId || ''
      });
      if (delRes && delRes.ok) {
        delRes.savedTestName = targetTest.testName;
        delRes.notice = 'Merged duplicate "' + sourceName + '" into "' + targetTest.testName + '" (' + count + ' students).';
        res = delRes;
      }
    }

    busy = false;
    if (!res || !res.ok) {
      showAlert(alertBox, 'error', (res && res.message) || 'Could not merge duplicate test.');
      return;
    }

    const dailyOnly = isDailyOnlyBatch(cObj);
    st.mode = 'edit';
    st.originalTestName = targetTest.testName;
    st.originalTeacherId = targetTest.teacherId || '';
    st.selectedKey = makeMarksTestKey(targetTest.testName, st.originalTeacherId, dailyOnly);
    st.dirty = false;
    st.mergeOpen = false;

    applyPortalData(res, false);
    showAlert(alertBox, 'ok', res.notice || ('✓ Merged "' + sourceName + '" into "' + targetTest.testName + '".'));
  }

  function wireMarksEditorDomEvents(prefix, getScopeFn) {
    const dom = getMarksDomConfig(prefix);
    const st = dom.state;

    dom.testInp.addEventListener('input', () => {
      st.dirty = true;
      if (dom.alertBox) showAlert(dom.alertBox, '', '');
      const {cObj, subject, viewerTeacher} = getScopeFn();
      if (!cObj) return;
      const {tests, enrolled} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
      updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
    });

    dom.maxInp.addEventListener('input', () => {
      st.dirty = true;
      if (dom.alertBox) showAlert(dom.alertBox, '', '');
      const mxVal = dom.maxInp.value.trim();
      dom.entryList.querySelectorAll('.att-tmk-row').forEach(r => {
        const ofEl = r.querySelector('.att-tmk-of');
        if (ofEl) ofEl.textContent = mxVal ? ('/ ' + mxVal) : '';
        const scInp = r.querySelector('.tmk-score');
        if (scInp) {
          scInp.classList.remove('is-over');
          const raw = scInp.value.trim();
          const badgeBox = r.querySelector('.att-tmk-score-wrap > span:last-child');
          if (badgeBox) badgeBox.replaceChildren();
          if (raw && !/^(ab|absent)$/i.test(raw)) {
            const sNum = Number(raw);
            const mNum = Number(mxVal);
            if (!Number.isFinite(sNum) || sNum < 0 || (Number.isFinite(mNum) && mNum > 0 && sNum > mNum)) {
              scInp.classList.add('is-over');
            } else if (Number.isFinite(mNum) && mNum > 0 && badgeBox) {
              const pct = Math.round((sNum / mNum) * 100);
              const cls = pct >= 80 ? 'pct-pill good' : pct < 50 ? 'pct-pill low' : 'pct-pill';
              badgeBox.append(el('span', cls, pct + '%'));
            }
          }
        }
      });
      refreshMarksLiveSummary(dom);
      const {cObj, subject, viewerTeacher} = getScopeFn();
      if (cObj) {
        const {tests, enrolled} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
        updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
      }
    });

    dom.dateInp.addEventListener('change', () => {
      st.dirty = true;
      if (dom.alertBox) showAlert(dom.alertBox, '', '');
      const {cObj, subject, viewerTeacher} = getScopeFn();
      if (!cObj) return;
      const {tests, enrolled} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
      updateMarksModeChrome(dom, cObj, subject, viewerTeacher, tests, enrolled);
    });

    if (dom.toggleRemarksBtn) {
      dom.toggleRemarksBtn.addEventListener('click', () => {
        st.showRemarks = !st.showRemarks;
        dom.entryList.classList.toggle('att-marks-show-remarks', st.showRemarks);
        dom.toggleRemarksBtn.textContent = st.showRemarks ? 'Hide Remarks' : '+ Add Remarks';
        const qBar = dom.entryList.querySelector('.att-quick-rem-bar');
        if (qBar) qBar.hidden = !st.showRemarks;
      });
    }

    if (dom.mergeOpenBtn) {
      dom.mergeOpenBtn.addEventListener('click', () => {
        st.mergeOpen = !st.mergeOpen;
        const {cObj, subject, viewerTeacher} = getScopeFn();
        if (!cObj) return;
        const {tests} = collectSavedTestsForScope(cObj, subject, viewerTeacher);
        renderMergeDuplicateBox(dom, cObj, subject, viewerTeacher, tests);
      });
    }

    dom.saveBtn.addEventListener('click', () => {
      const {cObj, subject, viewerTeacher} = getScopeFn();
      submitMarksEditorSave(dom, cObj, subject, viewerTeacher);
    });

    if (dom.deleteBtn) {
      dom.deleteBtn.addEventListener('click', () => {
        const {cObj, subject} = getScopeFn();
        submitMarksEditorDelete(dom, cObj, subject);
      });
    }
  }

  // Admin Tab 5: Test Marks
  function currentAdminMarksScope() {
    const classes = activeClassesForTeaching();
    const clsSel = $('admMkClass');
    const subSel = $('admMkSubject');
    const cObj = classes.find(c => c.name === (clsSel ? clsSel.value : '')) || null;
    const subject = cObj ? ((subSel && subSel.value) || cObj.subjects[0] || '') : '';
    return {cObj, subject, viewerTeacher: null};
  }

  function renderAdminMarks() {
    const classes = activeClassesForTeaching();
    const clsSel = $('admMkClass');
    const subSel = $('admMkSubject');
    const dom = getMarksDomConfig('adm');
    clsSel.replaceChildren();
    if (!classes.length) {
      clsSel.append(new Option('Add students first', ''));
      subSel.replaceChildren(new Option('—', ''));
      renderMarksEditorPanel(dom, null, '', null);
      return;
    }
    classes.forEach(c => clsSel.append(new Option(c.name, c.name)));
    if (!classes.some(c => c.name === clsSel.dataset.cur)) clsSel.dataset.cur = classes[0].name;
    clsSel.value = clsSel.dataset.cur;

    const cObj = classes.find(c => c.name === clsSel.value);
    const dailyOnly = isDailyOnlyBatch(cObj);
    subSel.replaceChildren();
    cObj.subjects.forEach(s => subSel.append(new Option(s, s)));
    if (cObj.subjects.indexOf(subSel.dataset.cur) === -1) subSel.dataset.cur = cObj.subjects[0] || '';
    subSel.value = subSel.dataset.cur;
    if ($('admMkSubjectWrap')) $('admMkSubjectWrap').hidden = dailyOnly;

    renderMarksEditorPanel(dom, cObj, subSel.value, null);
  }

  $('admMkClass').addEventListener('change', e => {
    if (admMkState.dirty && !window.confirm('Discard unsaved mark changes and switch Class / Batch?')) {
      e.target.value = e.target.dataset.cur || e.target.value;
      return;
    }
    e.target.dataset.cur = e.target.value;
    if ($('admMarksSaveAlert')) showAlert($('admMarksSaveAlert'), '', '');
    renderAdminMarks();
  });
  $('admMkSubject').addEventListener('change', e => {
    if (admMkState.dirty && !window.confirm('Discard unsaved mark changes and switch Subject?')) {
      e.target.value = e.target.dataset.cur || e.target.value;
      return;
    }
    e.target.dataset.cur = e.target.value;
    if ($('admMarksSaveAlert')) showAlert($('admMarksSaveAlert'), '', '');
    renderAdminMarks();
  });

  wireMarksEditorDomEvents('adm', currentAdminMarksScope);

  // -------------------------------------------------------------------------
  // TEACHER PORTAL (Attendance + Auto Teacher Attendance + Marks + Manage Students)
  // -------------------------------------------------------------------------
  function clearTeacherAlerts() {
    showAlert($('attTeacherAlert'), '', '');
    if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
    if ($('tMarksSaveAlert')) showAlert($('tMarksSaveAlert'), '', '');
    if ($('tStuSaveAlert')) showAlert($('tStuSaveAlert'), '', '');
  }

  document.querySelectorAll('#attTeacherTabs [data-teacher-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.teacherTab;
      if (nextTab === tTab) return;
      if (!confirmDiscardIfDirty('switch tabs')) return;
      tAttDirty = false;
      tMkState.dirty = false;
      tTab = nextTab;
      clearTeacherAlerts();
      renderTeacherView();
    });
  });

  function findRecord(date, className, subject) {
    if (!portalData || !Array.isArray(portalData.records)) return null;
    return portalData.records.find(r => r.date === date && r.className === className && r.subject === subject) || null;
  }

  function parseRecordTeacherAndTopic(rawNote) {
    const note = String(rawNote || '').trim();
    if (!note) return {teacherName: '', topic: ''};
    const teachers = getTeachers();
    for (const t of teachers) {
      const fullLbl = formatTeacherLabel(t);
      const candidates = [fullLbl, t.name].filter(Boolean);
      for (const prefix of candidates) {
        if (note.toLowerCase() === prefix.toLowerCase()) {
          return {teacherName: t.name, topic: ''};
        }
        const seps = [' · ', ' — ', ' - ', ': '];
        for (const sep of seps) {
          const head = (prefix + sep).toLowerCase();
          if (note.toLowerCase().indexOf(head) === 0) {
            return {teacherName: t.name, topic: note.slice(head.length).trim()};
          }
        }
      }
    }
    return {teacherName: '', topic: note};
  }

  function composeTeacherNote(teacherName, topicText) {
    const tName = String(teacherName || '').trim();
    const topic = String(topicText || '').trim();
    if (tName && topic) return (tName + ' · ' + topic).slice(0, 80);
    if (tName) return tName.slice(0, 80);
    return topic.slice(0, 80);
  }

  function populateTeacherSelector(cObj, subject, savedTeacherName) {
    const tSel = $('attMarkTeacher');
    if (!tSel) return;
    tSel.replaceChildren();
    const me = portalData && portalData.activeTeacher ? portalData.activeTeacher : null;
    if (me) {
      tSel.append(new Option(formatTeacherLabel(me), me.name, true, true));
      tSel.disabled = true;
      return;
    }

    tSel.disabled = false;
    const allTeachers = getTeachers();
    const assigned = teachersForClassSubject(cObj, subject).map(m => m.teacher);
    const assignedIds = new Set(assigned.map(t => t.id));

    if (assigned.length) {
      const grp = document.createElement('optgroup');
      grp.label = 'Subject Teacher';
      assigned.forEach(t => {
        grp.append(new Option(formatTeacherLabel(t), t.name));
      });
      tSel.append(grp);
    }

    const others = allTeachers.filter(t => !assignedIds.has(t.id));
    if (others.length) {
      const oGrp = document.createElement('optgroup');
      oGrp.label = assigned.length ? 'Other Faculty' : 'Select Teacher';
      others.forEach(t => {
        oGrp.append(new Option(formatTeacherLabel(t) + (t.subjectsText ? ' — ' + t.subjectsText : ''), t.name));
      });
      tSel.append(oGrp);
    }

    tSel.append(new Option('— Not specified —', ''));

    if (savedTeacherName && allTeachers.some(t => t.name === savedTeacherName)) {
      tSel.value = savedTeacherName;
    } else if (assigned.length) {
      tSel.value = assigned[0].name;
    } else {
      tSel.value = '';
    }
  }

  function renderTeacherQuickSwitcher(classes) {
    const card = $('tQuickSwitchCard');
    const pills = $('tQuickAssignPills');
    const lblEl = $('tQuickSwitchLabel');
    if (!card || !pills) return;
    pills.replaceChildren();

    if (!portalData || !portalData.activeTeacher) {
      card.hidden = true;
      return;
    }

    const pairs = [];
    classes.forEach(c => {
      (c.subjects || []).forEach(sub => {
        const cnt = (c.students || []).filter(s => (s.subjects || []).indexOf(sub) !== -1).length;
        pairs.push({className: c.name, subject: sub, dailyOnly: isDailyOnlyBatch(c), count: cnt});
      });
    });

    if (!pairs.length) {
      card.hidden = true;
      return;
    }

    card.hidden = false;
    if (pairs.length === 1) {
      const p = pairs[0];
      if (lblEl) lblEl.hidden = true;
      const badge = el('div', 'att-single-class-badge');
      const titleText = p.dailyOnly ? p.className : (p.className + ' · ' + p.subject);
      badge.append(
        el('span', '', titleText),
        el('span', 'att-single-class-cnt', p.count + (p.count === 1 ? ' Student' : ' Students'))
      );
      pills.append(badge);
      return;
    }

    if (lblEl) {
      lblEl.hidden = false;
      lblEl.textContent = 'Class:';
    }
    pairs.forEach(p => {
      const active = p.className === tClass && p.subject === tSubject;
      const shortCls = p.className.replace(' · Winter Crash Course', '');
      const lbl = (p.dailyOnly ? shortCls : (shortCls + ' · ' + p.subject)) + ' (' + p.count + ')';
      const b = el('button', 'att-pill' + (active ? ' is-active' : ''), lbl);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (active) return;
        if (!confirmDiscardIfDirty('switch classes')) return;
        tAttDirty = false;
        tMkState.dirty = false;
        tClass = p.className;
        tSubject = p.subject;
        rememberSelection(tClass, tSubject);
        clearTeacherAlerts();
        renderTeacherView();
      });
      pills.append(b);
    });
  }

  function teacherTabSubheadingText(me) {
    return me && me.subjectsText ? ('Subject: ' + me.subjectsText) : '';
  }

  function renderTeacherView() {
    if (!portalData) return;
    const me = portalData.activeTeacher || null;
    const sess = 'FACULTY PORTAL · SESSION ' + (portalData.sessionLabel || '2026–27');
    $('attTeacherSession').textContent = sess;

    if (me) {
      $('attTeacherHeading').textContent = formatTeacherLabel(me);
    } else {
      $('attTeacherHeading').textContent = 'Attendance & Test Marks';
    }
    const subText = teacherTabSubheadingText(me);
    $('attTeacherSubheading').textContent = subText;
    $('attTeacherSubheading').hidden = !subText;

    const hasMyLog = Boolean(me) || unlockedRole === 'admin' || isCeoUnlocked();
    if ($('tMyLogTabBtn')) $('tMyLogTabBtn').hidden = !hasMyLog;
    if (!hasMyLog && tTab === 'mylog') tTab = 'attendance';

    document.querySelectorAll('#attTeacherTabs [data-teacher-tab]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.teacherTab === tTab);
    });
    $('tTabAttendance').hidden = tTab !== 'attendance';
    $('tTabMarks').hidden = tTab !== 'marks';
    $('tTabStudents').hidden = tTab !== 'students';
    $('tTabMyLog').hidden = tTab !== 'mylog';

    const classes = tTab === 'students' && !me
      ? (portalData.classes || []).filter(c => !isUnassignedPoolBatch(c) && (c.allSubjects || c.subjects || []).length > 0)
      : classesForTeacherPortal();

    if (classes.length) {
      if (!classes.some(c => c.name === tClass)) tClass = classes[0].name;
      const curObj = classes.find(c => c.name === tClass);
      const availSubs = (tTab === 'students' && !me ? (curObj.allSubjects || curObj.subjects) : curObj.subjects) || [];
      if (isDailyOnlyBatch(curObj)) {
        tSubject = availSubs[0] || DAILY_ATT_SUBJECT;
      } else if (availSubs.indexOf(tSubject) === -1) {
        tSubject = availSubs[0] || '';
      }
    }

    renderTeacherQuickSwitcher(classesForTeacherPortal());

    if (tTab === 'attendance') renderTeacherAttendanceTab(classes);
    else if (tTab === 'marks') renderTeacherMarksTab(classes);
    else if (tTab === 'students') renderTeacherStudentsTab(classes);
    else if (tTab === 'mylog') renderTeacherMyLogTab();
  }

  function isAttendanceDateSavedForViewer(iso, cObj, subject, me) {
    if (!portalData) return false;
    if (me) {
      return (portalData.teacherAttendance || []).some(ta =>
        ta.date === iso && ta.className === cObj.name && ta.subject === subject && ta.teacherId === me.id
      );
    }
    return Boolean(findRecord(iso, cObj.name, subject));
  }

  function renderQuickAttendanceDates(cObj, subject, me) {
    const bar = $('attQuickDateBar');
    if (!bar || !cObj) return;
    bar.replaceChildren();
    const dates = recentWorkingDates(cObj, 5);
    if (!dates.length) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const todayIso = currentTodayIso();
    bar.append(el('span', 'att-quick-dates-label', 'Date:'));
    dates.forEach(iso => {
      const active = iso === tDate;
      const saved = isAttendanceDateSavedForViewer(iso, cObj, subject, me);
      const sp = shortDateParts(iso);
      const label = iso === todayIso ? ('Today · ' + sp.dayMonth) : (sp.weekday + ' · ' + sp.dayMonth);
      const btn = el('button', 'att-qdate-chip' + (active ? ' is-active' : '') + (saved ? ' is-saved' : ''));
      btn.type = 'button';
      btn.append(el('span', '', label));
      if (saved) btn.append(el('span', 'q-chk', '✓'));
      btn.addEventListener('click', () => {
        if (iso === tDate) return;
        if (!confirmDiscardIfDirty('switch dates')) return;
        tAttDirty = false;
        tDate = iso;
        clearTeacherAlerts();
        renderTeacherView();
      });
      bar.append(btn);
    });
  }

  function renderTeacherAttendanceTab(classes) {
    const dateInput = $('attMarkDate');
    const classSel = $('attMarkClass');
    const subjSel = $('attMarkSubject');
    const tchrSel = $('attMarkTeacher');
    const me = portalData.activeTeacher || null;

    dateInput.value = tDate;
    classSel.replaceChildren();
    if (!classes.length) {
      classSel.append(new Option('No classes assigned yet', ''));
      subjSel.replaceChildren(new Option('—', ''));
      if (tchrSel) tchrSel.replaceChildren(new Option('—', ''));
      if ($('attQuickDateBar')) $('attQuickDateBar').hidden = true;
      $('attMarkRollWrap').hidden = true;
      showAlert($('attMarkHolidayNotice'), 'warn', 'No classes or students available yet. Open "3. Students" to add students.');
      return;
    }

    classes.forEach(c => classSel.append(new Option(c.name, c.name, c.name === tClass, c.name === tClass)));
    const cObj = classes.find(c => c.name === tClass) || classes[0];
    const dailyOnly = isDailyOnlyBatch(cObj);
    subjSel.replaceChildren();
    (cObj.subjects || []).forEach(s => subjSel.append(new Option(s, s, s === tSubject, s === tSubject)));

    // Hide redundant Class, Subject & disabled Teacher dropdowns when a personal teacher is logged in!
    const hideRedundantSelectors = Boolean(me);
    if ($('attMarkClassWrap')) $('attMarkClassWrap').hidden = hideRedundantSelectors;
    if ($('attMarkSubjectWrap')) $('attMarkSubjectWrap').hidden = hideRedundantSelectors || dailyOnly;
    if ($('attMarkTeacherWrap')) $('attMarkTeacherWrap').hidden = hideRedundantSelectors;
    if ($('attTeacherControlsGrid')) {
      $('attTeacherControlsGrid').classList.toggle('is-single', hideRedundantSelectors);
      $('attTeacherControlsGrid').classList.toggle('is-four', !hideRedundantSelectors && !dailyOnly);
    }

    renderQuickAttendanceDates(cObj, tSubject, me);

    const rec = findRecord(tDate, tClass, tSubject);
    const parsedNote = parseRecordTeacherAndTopic(rec && rec.note ? rec.note : '');
    populateTeacherSelector(cObj, tSubject, parsedNote.teacherName);

    const enrolled = (cObj.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
    if (!enrolled.length) {
      $('attMarkRollWrap').hidden = true;
      showAlert($('attMarkHolidayNotice'), 'warn', 'No students listed in ' + cObj.name + (dailyOnly ? '' : (' · ' + tSubject)) + ' yet. Tap "3. Students" above to add students.');
      return;
    }

    const blockMsg = dateBlockReason(tDate, cObj);
    if (blockMsg) {
      showAlert($('attMarkHolidayNotice'), 'warn', blockMsg);
      $('attMarkRollWrap').hidden = true;
      return;
    }

    showAlert($('attMarkHolidayNotice'), '', '');
    $('attMarkRollWrap').hidden = false;
    const myTeacherLogs = me
      ? ((portalData.teacherAttendance || []).filter(ta =>
          ta.date === tDate && ta.className === tClass && ta.subject === tSubject && ta.teacherId === me.id
        ))
      : [];
    const myTeacherLog = myTeacherLogs[0] || null;
    tHasSavedRecord = me ? Boolean(myTeacherLog) : Boolean(rec);
    if (!tAttDirty) {
      tSkippedSet = new Set();
      if (cObj._isUnifiedIcse10OneToOne) {
        const nextAbs = new Set();
        const savedByStu = new Map();
        enrolled.forEach(stu => {
          const bt = stu._backendTarget;
          if (!bt) return;
          const btSub = resolveSayameeBackendSubject(stu, me, null);
          const rawRec = findRawRecord(tDate, bt.className, btSub);
          const tchrSavedForStu = me
            ? myTeacherLogs.some(ta => (ta._rawClassName || ta.className) === bt.className)
            : Boolean(rawRec);
          if (rawRec && tchrSavedForStu) {
            const isAbs = (rawRec.absentIds || []).indexOf(bt.studentId) !== -1 ||
              (Array.isArray(stu._aliasIds) && stu._aliasIds.some(aid => (rawRec.absentIds || []).indexOf(aid) !== -1));
            savedByStu.set(stu.id, isAbs ? 'A' : 'P');
            if (isAbs) nextAbs.add(stu.id);
          }
        });
        if (savedByStu.size > 0 && enrolled.length > 1) {
          enrolled.forEach(stu => {
            if (!savedByStu.has(stu.id)) tSkippedSet.add(stu.id);
          });
        }
        tAbsentSet = nextAbs;
        $('attMarkNote').value = me
          ? (myTeacherLog ? (myTeacherLog.topic || '') : '')
          : (rec && rec.topic !== undefined ? rec.topic : parsedNote.topic);
      } else {
        tAbsentSet = new Set(rec ? rec.absentIds : []);
        $('attMarkNote').value = me
          ? (myTeacherLog ? (myTeacherLog.topic || '') : '')
          : (rec && rec.topic !== undefined ? rec.topic : parsedNote.topic);
      }
    }
    renderTeacherTapList(cObj);
  }

  function refreshTeacherAttStateBadge() {
    const badge = $('attSavedState');
    const saveBtn = $('attSaveBtn');
    if (badge) {
      if (tAttDirty) {
        badge.className = 'att-state-pill is-dirty';
        badge.textContent = '● Unsaved changes — press Save below';
      } else if (tHasSavedRecord) {
        badge.className = 'att-state-pill is-saved';
        badge.textContent = '✓ Attendance Saved';
      } else {
        badge.className = 'att-state-pill is-neutral';
        badge.textContent = 'Not saved for this date yet';
      }
    }
    if (saveBtn && !busy) {
      saveBtn.textContent = tHasSavedRecord ? 'Update Attendance' : 'Save Attendance';
    }
  }

  function renderTeacherTapList(cObj) {
    const classes = classesForTeacherPortal();
    const cls = cObj || classes.find(c => c.name === tClass);
    if (!cls) return;
    const enrolled = (cls.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
    const listEl = $('attTapList');
    listEl.replaceChildren();
    const allowSkip = Boolean(cls._isUnifiedIcse10OneToOne && enrolled.length > 1);

    const skippedCount = allowSkip ? enrolled.filter(s => tSkippedSet.has(s.id)).length : 0;
    const absentCount = enrolled.filter(s => !tSkippedSet.has(s.id) && tAbsentSet.has(s.id)).length;
    const presentCount = enrolled.length - skippedCount - absentCount;

    const chips = [
      el('span', 'cnt-chip', enrolled.length + ' Enrolled'),
      el('span', 'cnt-chip p', presentCount + ' Present'),
      el('span', 'cnt-chip a', absentCount + ' Absent')
    ];
    if (skippedCount > 0) chips.push(el('span', 'cnt-chip', skippedCount + ' No Session'));
    $('attMarkCounts').replaceChildren(...chips);

    refreshTeacherAttStateBadge();
    $('attResetPresentBtn').hidden = (absentCount === 0 && skippedCount === 0);
    $('attClearDateBtn').hidden = !tHasSavedRecord || unlockedRole === 'admin';

    enrolled.forEach((stu, idx) => {
      const isSkip = allowSkip && tSkippedSet.has(stu.id);
      const isAbs = !isSkip && tAbsentSet.has(stu.id);
      const row = el('div', 'att-tap-row' + (isAbs ? ' is-absent' : '') + (isSkip ? ' is-skipped' : ''));
      const left = el('div', 'att-tap-left');
      const nameSpan = el('span', 'att-tap-name', stu.name);
      const ctxTag = studentContextTagText(stu);
      if (ctxTag) nameSpan.append(el('span', 'att-grade-tag', ctxTag));
      left.append(el('span', 'att-tap-num', String(idx + 1).padStart(2, '0')), nameSpan);

      const paGroup = el('div', 'att-pa-group');
      paGroup.setAttribute('role', 'group');
      paGroup.setAttribute('aria-label', 'Attendance for ' + stu.name);

      const pBtn = el('button', 'att-pa-btn is-p' + (!isAbs && !isSkip ? ' is-selected' : ''), 'P');
      pBtn.type = 'button';
      pBtn.title = 'Mark Present';
      pBtn.setAttribute('aria-pressed', String(!isAbs && !isSkip));
      pBtn.addEventListener('click', () => {
        if (tAbsentSet.has(stu.id) || tSkippedSet.has(stu.id)) {
          tAbsentSet.delete(stu.id);
          tSkippedSet.delete(stu.id);
          tAttDirty = true;
          if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
          renderTeacherTapList(cls);
        }
      });

      const aBtn = el('button', 'att-pa-btn is-a' + (isAbs ? ' is-selected' : ''), 'A');
      aBtn.type = 'button';
      aBtn.title = 'Mark Absent';
      aBtn.setAttribute('aria-pressed', String(isAbs));
      aBtn.addEventListener('click', () => {
        if (!tAbsentSet.has(stu.id) || tSkippedSet.has(stu.id)) {
          tSkippedSet.delete(stu.id);
          tAbsentSet.add(stu.id);
          tAttDirty = true;
          if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
          renderTeacherTapList(cls);
        }
      });

      paGroup.append(pBtn, aBtn);

      if (allowSkip) {
        const sBtn = el('button', 'att-pa-btn is-skip' + (isSkip ? ' is-selected' : ''), '—');
        sBtn.type = 'button';
        sBtn.title = 'No session today for ' + stu.name;
        sBtn.setAttribute('aria-pressed', String(isSkip));
        sBtn.addEventListener('click', () => {
          if (!tSkippedSet.has(stu.id)) {
            tAbsentSet.delete(stu.id);
            tSkippedSet.add(stu.id);
            tAttDirty = true;
            if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
            renderTeacherTapList(cls);
          }
        });
        paGroup.append(sBtn);
      }

      row.append(left, paGroup);
      listEl.append(row);
    });
  }

  $('attMarkNote').addEventListener('input', () => {
    tAttDirty = true;
    if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
    refreshTeacherAttStateBadge();
  });

  $('attMarkDate').addEventListener('change', e => {
    if (!confirmDiscardIfDirty('change date')) {
      e.target.value = tDate;
      return;
    }
    tAttDirty = false;
    tDate = e.target.value;
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attMarkClass').addEventListener('change', e => {
    if (!confirmDiscardIfDirty('switch class')) {
      e.target.value = tClass;
      return;
    }
    tAttDirty = false;
    tClass = e.target.value;
    const cls = classesForTeacherPortal().find(c => c.name === tClass);
    tSubject = cls && cls.subjects[0] ? cls.subjects[0] : '';
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attMarkSubject').addEventListener('change', e => {
    if (!confirmDiscardIfDirty('switch subject')) {
      e.target.value = tSubject;
      return;
    }
    tAttDirty = false;
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attResetPresentBtn').addEventListener('click', () => {
    tAbsentSet.clear();
    tSkippedSet.clear();
    tAttDirty = true;
    if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
    renderTeacherTapList();
  });

  async function submitTeacherMark(clearFlag) {
    if (busy || !portalData) return;
    if (clearFlag && unlockedRole === 'admin') {
      showAlert($('tAttSaveAlert') || $('attTeacherAlert'), 'error', 'Clearing an entire saved attendance record is restricted to CEO / Director or the Subject Teacher.');
      return;
    }
    if (clearFlag && !window.confirm('Clear saved attendance record for ' + humanDate(tDate) + '?')) return;

    const curClsObj = classesForTeacherPortal().find(c => c.name === tClass) || null;
    const me = portalData.activeTeacher || null;
    const chosenTeacherName = me ? me.name : ($('attMarkTeacher') ? $('attMarkTeacher').value : '');
    const chosenTeacherObj = me || getTeachers().find(t => t.name === chosenTeacherName) || null;
    const rawTopic = $('attMarkNote').value.trim();
    const finalNote = composeTeacherNote(chosenTeacherName, rawTopic);
    const attAlertBox = $('tAttSaveAlert') || $('attTeacherAlert');

    if (curClsObj && curClsObj._isUnifiedIcse10OneToOne) {
      const enrolled = (curClsObj.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
      const activeStus = clearFlag
        ? enrolled
        : enrolled.filter(s => !(enrolled.length > 1 && tSkippedSet.has(s.id)));

      if (!clearFlag && !activeStus.length) {
        showAlert(attAlertBox, 'error', 'Select Present (P) or Absent (A) for at least one student before saving.');
        return;
      }

      const myLogsToday = me
        ? ((portalData.teacherAttendance || []).filter(ta => ta.date === tDate && ta.teacherId === me.id))
        : [];
      const rawClassesList = (portalData && portalData._rawClasses) || [];
      function viewerSavedBackendGroup(rawClsName, rawSubName) {
        if (me) {
          return myLogsToday.some(ta =>
            (ta._rawClassName || ta.className) === rawClsName &&
            (!ta._rawSubject || ta._rawSubject === rawSubName)
          );
        }
        return Boolean(findRawRecord(tDate, rawClsName, rawSubName));
      }
      function isSingleStudentDedicatedRawClass(stu, rawClsName) {
        const rawCls = rawClassesList.find(rc => rc.name === rawClsName);
        if (!rawCls || !Array.isArray(rawCls.students) || !rawCls.students.length) return false;
        const allowedIds = new Set([stu._backendTarget ? stu._backendTarget.studentId : stu.id].concat(stu._aliasIds || []));
        return rawCls.students.every(rs => allowedIds.has(rs.id));
      }
      function rawClassHasOnlyUnifiedStudents(rawClsName) {
        const rawCls = rawClassesList.find(rc => rc.name === rawClsName);
        if (!rawCls || !Array.isArray(rawCls.students)) return true;
        return rawCls.students.every(rs => isIcse10OneToOneCandidate(rs, rawCls));
      }

      const groups = new Map();
      activeStus.forEach(stu => {
        const bt = stu._backendTarget;
        if (!bt) return;
        const btSub = resolveSayameeBackendSubject(stu, me, chosenTeacherObj);
        if (clearFlag) {
          const rawRec = findRawRecord(tDate, bt.className, btSub);
          if (!rawRec || !viewerSavedBackendGroup(bt.className, btSub) || !rawClassHasOnlyUnifiedStudents(bt.className)) return;
        }
        const gKey = bt.className + '||' + btSub;
        if (!groups.has(gKey)) {
          groups.set(gKey, {className: bt.className, subject: btSub, absentIds: [], presentCount: 0, totalCount: 0, absentNames: []});
        }
        const grp = groups.get(gKey);
        grp.totalCount++;
        if (tAbsentSet.has(stu.id)) {
          grp.absentIds.push(bt.studentId);
          grp.absentNames.push(stu.name);
        } else {
          grp.presentCount++;
        }
      });

      // If a teacher previously saved a dedicated 1-student backend record today and now switches that student to "—" (No Session), clear that dedicated record cleanly
      const skippedClears = [];
      if (!clearFlag && unlockedRole !== 'admin' && enrolled.length > 1) {
        enrolled.forEach(stu => {
          if (!tSkippedSet.has(stu.id) || !stu._backendTarget) return;
          const bt = stu._backendTarget;
          const btSub = resolveSayameeBackendSubject(stu, me, chosenTeacherObj);
          const gKey = bt.className + '||' + btSub;
          if (groups.has(gKey)) return;
          if (isSingleStudentDedicatedRawClass(stu, bt.className) && findRawRecord(tDate, bt.className, btSub) && viewerSavedBackendGroup(bt.className, btSub)) {
            if (!skippedClears.some(x => x.className === bt.className && x.subject === btSub)) {
              skippedClears.push({className: bt.className, subject: btSub});
            }
          }
        });
      }

      if (clearFlag && !groups.size) {
        showAlert(attAlertBox, 'warn', 'No saved attendance record authored by you was found for ' + humanDate(tDate) + '.');
        return;
      }

      busy = true;
      const saveBtn = $('attSaveBtn');
      saveBtn.disabled = true;
      saveBtn.textContent = clearFlag ? 'Clearing...' : 'Saving...';
      clearTeacherAlerts();

      let res = null;
      let totalP = 0, totalT = 0;
      const allAbsNames = [];
      for (const grp of groups.values()) {
        res = await apiPost({
          action: 'mark',
          code: activeCode,
          date: tDate,
          className: grp.className,
          subject: grp.subject,
          teacherId: chosenTeacherObj ? chosenTeacherObj.id : '',
          teacherName: chosenTeacherName,
          topic: rawTopic,
          absentIds: grp.absentIds,
          note: finalNote,
          clear: clearFlag === true
        });
        if (!res || !res.ok) break;
        totalP += grp.presentCount;
        totalT += grp.totalCount;
        grp.absentNames.forEach(nm => allAbsNames.push(nm));
      }
      if ((!res || res.ok) && skippedClears.length > 0) {
        for (const sc of skippedClears) {
          res = await apiPost({
            action: 'mark',
            code: activeCode,
            date: tDate,
            className: sc.className,
            subject: sc.subject,
            teacherId: chosenTeacherObj ? chosenTeacherObj.id : '',
            teacherName: chosenTeacherName,
            topic: '',
            absentIds: [],
            note: '',
            clear: true
          });
          if (!res || !res.ok) break;
        }
      }

      busy = false;
      saveBtn.disabled = false;

      if (!res || !res.ok) {
        refreshTeacherAttStateBadge();
        showAlert(attAlertBox, 'error', (res && res.message) || 'Could not save attendance.');
        return;
      }

      tAttDirty = false;
      pClass = tClass;
      pSubject = tSubject;
      applyPortalData(res, false);

      if (clearFlag) {
        showAlert(attAlertBox, 'ok', 'Cleared attendance record for ' + tClass + ' (' + humanDate(tDate) + ').');
      } else {
        const absText = allAbsNames.length ? ('Absent: ' + allAbsNames.join(', ')) : 'All Present';
        const tchrConfirm = chosenTeacherName ? (' · Teacher Attendance marked for ' + chosenTeacherName) : '';
        showAlert(attAlertBox, 'ok', '✓ Saved · ' + tClass + ' · ' + humanDate(tDate) + ' — ' + totalP + '/' + totalT + ' Present (' + absText + ')' + tchrConfirm + '.');
      }
      return;
    }

    busy = true;
    const saveBtn = $('attSaveBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = clearFlag ? 'Clearing...' : 'Saving...';
    clearTeacherAlerts();

    const res = await apiPost({
      action: 'mark',
      code: activeCode,
      date: tDate,
      className: tClass,
      subject: tSubject,
      teacherId: chosenTeacherObj ? chosenTeacherObj.id : '',
      teacherName: chosenTeacherName,
      topic: rawTopic,
      absentIds: Array.from(tAbsentSet),
      note: finalNote,
      clear: clearFlag === true
    });

    busy = false;
    saveBtn.disabled = false;

    if (!res || !res.ok) {
      refreshTeacherAttStateBadge();
      showAlert(attAlertBox, 'error', (res && res.message) || 'Could not save attendance.');
      return;
    }

    tAttDirty = false;
    pClass = tClass;
    pSubject = tSubject;
    applyPortalData(res, false);

    if (res.saved && res.saved.cleared) {
      const clearLabel = isDailyOnlySubjectName(tSubject) ? tClass : (tClass + ' · ' + tSubject);
      showAlert(attAlertBox, 'ok', 'Cleared attendance record for ' + clearLabel + ' (' + humanDate(tDate) + ').');
    } else if (res.saved) {
      const s = res.saved;
      const absText = s.absentNames && s.absentNames.length ? 'Absent: ' + s.absentNames.join(', ') : 'All Present';
      const subPart = isDailyOnlySubjectName(s.subject) ? '' : (' · ' + s.subject);
      const tchrConfirm = s.teacherMarked && s.teacherName
        ? (' · Teacher Attendance marked for ' + s.teacherName)
        : '';
      showAlert(attAlertBox, 'ok', '✓ Saved · ' + s.className + subPart + ' · ' + humanDate(s.date) + ' — ' + s.presentCount + '/' + s.totalCount + ' Present (' + absText + ')' + tchrConfirm + '.');
    }
  }

  $('attSaveBtn').addEventListener('click', () => submitTeacherMark(false));
  $('attClearDateBtn').addEventListener('click', () => submitTeacherMark(true));

  // Teacher Tab 2: Foolproof Test / Exam Marks Update & Entry
  function currentTeacherMarksScope() {
    const classes = classesForTeacherPortal();
    const cObj = classes.find(c => c.name === tClass) || classes[0] || null;
    const me = (portalData && portalData.activeTeacher) || null;
    return {cObj, subject: tSubject, viewerTeacher: me};
  }

  function renderTeacherMarksTab(classes) {
    const clsSel = $('tMkClass');
    const subSel = $('tMkSubject');
    const me = (portalData && portalData.activeTeacher) || null;
    const dom = getMarksDomConfig('t');
    clsSel.replaceChildren();
    subSel.replaceChildren();

    if ($('tMarksCoordControls')) {
      $('tMarksCoordControls').hidden = Boolean(me);
    }

    if (!classes.length) {
      clsSel.append(new Option('No classes assigned', ''));
      subSel.append(new Option('—', ''));
      renderMarksEditorPanel(dom, null, '', me);
      return;
    }

    classes.forEach(c => clsSel.append(new Option(c.name, c.name, c.name === tClass, c.name === tClass)));
    const cObj = classes.find(c => c.name === tClass) || classes[0];
    const dailyOnly = isDailyOnlyBatch(cObj);
    (cObj.subjects || []).forEach(s => subSel.append(new Option(s, s, s === tSubject, s === tSubject)));
    if ($('tMkSubjectWrap')) $('tMkSubjectWrap').hidden = dailyOnly;
    if ($('tMarksCardHeading')) {
      $('tMarksCardHeading').textContent = dailyOnly
        ? ('Test & Exam Marks — ' + cObj.name)
        : ('Test & Exam Marks — ' + tSubject);
    }
    renderMarksEditorPanel(dom, cObj, tSubject, me);
    if ($('tMarksCardSub')) {
      $('tMarksCardSub').hidden = true;
    }
  }

  $('tMkClass').addEventListener('change', e => {
    if (tMkState.dirty && !window.confirm('Discard unsaved mark changes and switch Class / Batch?')) {
      e.target.value = tClass;
      return;
    }
    tMkState.dirty = false;
    tClass = e.target.value;
    const cls = classesForTeacherPortal().find(c => c.name === tClass);
    tSubject = cls && cls.subjects[0] ? cls.subjects[0] : '';
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('tMkSubject').addEventListener('change', e => {
    if (tMkState.dirty && !window.confirm('Discard unsaved mark changes and switch Subject?')) {
      e.target.value = tSubject;
      return;
    }
    tMkState.dirty = false;
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  wireMarksEditorDomEvents('t', currentTeacherMarksScope);

  // Teacher Tab 3: Add or Remove Students in Teacher's Subject List
  function renderTeacherStudentsTab(classes) {
    const clsSel = $('tStuClass');
    const subSel = $('tStuSubject');
    const box = $('tStudentsRosterBox');
    const me = (portalData && portalData.activeTeacher) || null;
    clsSel.replaceChildren();
    subSel.replaceChildren();
    box.replaceChildren();

    if (!classes.length) {
      clsSel.append(new Option('No classes assigned', ''));
      subSel.append(new Option('—', ''));
      box.append(el('div', 'att-empty', 'No classes assigned to this code yet.'));
      return;
    }

    classes.forEach(c => clsSel.append(new Option(c.name, c.name, c.name === tClass, c.name === tClass)));
    const cObj = classes.find(c => c.name === tClass) || classes[0];
    const dailyOnly = isDailyOnlyBatch(cObj);
    const availSubs = (me ? cObj.subjects : (cObj.allSubjects || cObj.subjects)) || [];
    availSubs.forEach(s => subSel.append(new Option(s, s, s === tSubject, s === tSubject)));
    if ($('tStuSelectGrid')) {
      $('tStuSelectGrid').hidden = Boolean(me);
      $('tStuSelectGrid').style.gridTemplateColumns = dailyOnly ? '1fr' : '1fr 1fr';
    }
    if ($('tStuSubjectWrap')) $('tStuSubjectWrap').hidden = dailyOnly;

    const scopeTitle = dailyOnly ? cObj.name : (cObj.name + ' · ' + tSubject);
    $('tStuAddHeading').textContent = 'Add Student(s) to ' + scopeTitle;

    const enrolled = (cObj.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
    $('tStuListHeading').textContent = scopeTitle + ' (' + enrolled.length + (enrolled.length === 1 ? ' Student)' : ' Students)');

    if (!enrolled.length) {
      box.append(el('div', 'att-empty', 'No students in ' + scopeTitle + ' yet. Add student names above.'));
      return;
    }

    const allowSubjectRemove = unlockedRole !== 'admin';
    const wrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student Name'),
      el('th', 'col-left', dailyOnly ? 'Attendance Mode' : 'Subject')
    );
    if (allowSubjectRemove) hr.append(el('th', '', 'Action'));
    thead.append(hr);

    const tbody = el('tbody');
    enrolled.forEach((stu, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(document.createTextNode(stu.name));
      const ctxTag = studentContextTagText(stu);
      if (ctxTag) nameTd.append(el('span', 'att-grade-tag', ctxTag));
      const modeText = dailyOnly
        ? (stu.myAssignedSubjects ? ('Daily Attendance · ' + stu.myAssignedSubjects) : 'Daily Attendance (1-to-1)')
        : tSubject;

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        nameTd,
        el('td', 'col-left', modeText)
      );
      if (allowSubjectRemove) {
        const actTd = el('td');
        const remBtn = el('button', 'att-sm-btn', 'Remove');
        remBtn.type = 'button';
        remBtn.style.color = '#c8161d';
        remBtn.addEventListener('click', async () => {
          if (!window.confirm('Remove ' + stu.name + ' from ' + scopeTitle + '?')) return;
          if (busy) return;
          const stuAlertBox = $('tStuSaveAlert') || $('attTeacherAlert');
          busy = true;
          clearTeacherAlerts();
          const bt = stu._backendTarget;
          const res = await apiPost({
            action: 'teacher_remove_student',
            code: activeCode,
            studentId: bt ? bt.studentId : stu.id,
            className: bt ? bt.className : cObj.name,
            subject: bt ? resolveSayameeBackendSubject(stu, me, null) : tSubject
          });
          busy = false;
          if (!res || !res.ok) {
            showAlert(stuAlertBox, 'error', (res && res.message) || 'Could not remove student.');
            return;
          }
          applyPortalData(res, false);
          showAlert(stuAlertBox, 'ok', res.notice || ('Removed ' + stu.name + '.'));
        });
        actTd.append(remBtn);
        tr.append(actTd);
      }
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    wrap.append(tbl);
    box.append(wrap);
  }

  $('tStuClass').addEventListener('change', e => {
    tClass = e.target.value;
    const me = portalData && portalData.activeTeacher;
    const list = !me ? (portalData.classes || []).filter(c => !isUnassignedPoolBatch(c)) : classesForTeacherPortal();
    const cls = list.find(c => c.name === tClass);
    const subs = cls ? ((me ? cls.subjects : (cls.allSubjects || cls.subjects)) || []) : [];
    tSubject = subs[0] || '';
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('tStuSubject').addEventListener('change', e => {
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('tAddStudentsForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !portalData) return;
    const stuAlertBox = $('tStuSaveAlert') || $('attTeacherAlert');
    const names = $('tStuNames').value.split(/\r?\n/).map(cleanStudentName).filter(Boolean);
    if (!names.length) {
      showAlert(stuAlertBox, 'error', 'Enter at least one student name.');
      return;
    }
    busy = true;
    clearTeacherAlerts();
    const curClsObj = classesForTeacherPortal().find(c => c.name === tClass);
    const res = await apiPost({
      action: 'teacher_add_students',
      code: activeCode,
      className: (curClsObj && curClsObj._isUnifiedIcse10OneToOne) ? ONE_TO_ONE_CLASS_NAME : tClass,
      subject: (curClsObj && curClsObj._isUnifiedIcse10OneToOne) ? DAILY_ATT_SUBJECT : tSubject,
      names: names
    });
    busy = false;
    if (!res || !res.ok) {
      showAlert(stuAlertBox, 'error', (res && res.message) || 'Could not add student(s).');
      return;
    }
    $('tStuNames').value = '';
    applyPortalData(res, false);
    showAlert(stuAlertBox, 'ok', res.notice || 'Added student(s).');
  });

  // Teacher Tab 4: My Classes Conducted (Automatic Teacher Attendance Log)
  function renderTeacherMyLogTab() {
    const me = portalData.activeTeacher || null;
    const logs = (portalData.teacherAttendance || [])
      .filter(ta => !me || ta.teacherId === me.id || ta.teacherName === me.name)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));

    const uniqueDays = new Set(logs.map(l => l.date)).size;
    const statsBox = $('tMyStatsGrid');
    statsBox.replaceChildren();

    const s1 = el('div', 'att-stat-box is-good');
    s1.append(el('span', '', 'Classes Conducted'), el('strong', '', String(logs.length)), el('small', '', 'Auto-marked on attendance save'));

    const s2 = el('div', 'att-stat-box');
    s2.append(el('span', '', 'Active Teaching Days'), el('strong', '', String(uniqueDays)), el('small', '', uniqueDays === 1 ? '1 calendar day' : (uniqueDays + ' calendar days')));

    const s3 = el('div', 'att-stat-box');
    s3.append(
      el('span', '', 'Faculty'),
      el('strong', '', me ? me.name : 'All Faculty'),
      el('small', '', me ? (me.subjectsText || 'Assigned subjects') : 'Institute register')
    );

    const lastDate = logs[0] ? humanDate(logs[0].date) : '—';
    const s4 = el('div', 'att-stat-box');
    s4.append(el('span', '', 'Last Class Marked'), el('strong', '', logs[0] ? shortDateParts(logs[0].date).dayMonth : '—'), el('small', '', lastDate));
    statsBox.append(s1, s2, s3, s4);

    const tblBox = $('tMyClassesTable');
    tblBox.replaceChildren();
    if (!logs.length) {
      tblBox.append(el('div', 'att-empty', 'No classes marked yet. As soon as you mark and save student attendance in "1. Attendance", your teacher attendance for that date is logged here automatically.'));
      return;
    }

    const wrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-left', 'Date'),
      el('th', 'col-left', 'Class / Batch'),
      el('th', 'col-left', 'Subject'),
      el('th', '', 'Student Attendance'),
      el('th', 'col-left', 'Topic Covered'),
      el('th', '', 'Action')
    );
    thead.append(hr);

    const tbody = el('tbody');
    logs.forEach((l, idx) => {
      const tr = el('tr');
      const dtTd = el('td', 'col-left');
      dtTd.style.whiteSpace = 'nowrap';
      dtTd.textContent = humanDate(l.date);
      const stTd = el('td');
      stTd.append(makePctBadge(Number(l.presentCount) || 0, Number(l.totalCount) || 0));
      const actTd = el('td');
      const openBtn = el('button', 'att-sm-btn', 'View / Edit');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => {
        tDate = l.date;
        if (l.className) tClass = l.className;
        if (l.subject) tSubject = l.subject;
        tAttDirty = false;
        tTab = 'attendance';
        clearTeacherAlerts();
        renderTeacherView();
      });
      actTd.append(openBtn);
      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        dtTd,
        el('td', 'col-left', l.className || '—'),
        el('td', 'col-left', formatTeacherLogSubject(l)),
        stTd,
        el('td', 'col-left', l.topic || '—'),
        actTd
      );
      tbody.append(tr);
    });
    tbl.append(thead, tbody);
    wrap.append(tbl);
    tblBox.append(wrap);
  }

  // -------------------------------------------------------------------------
  // PARENT & STUDENT CLEAN ATTENDANCE (DATE-WISE & SUBJECT-WISE) + MARKS VIEW
  // -------------------------------------------------------------------------
  document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      pTab = btn.dataset.tab;
      renderParentView();
    });
  });

  $('attParentClassSelect').addEventListener('change', e => {
    const classes = activeClassesForTeaching();
    pClass = e.target.value;
    pStudentId = '';
    pProfileSub = '__ALL__';
    pOnlyAbsent = false;
    pShowAllDates = false;
    if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.unmountAll === 'function') {
      window.ASCEND_BASICS_ARENA.unmountAll();
    }
    const nextObj = classes.find(x => x.name === pClass);
    if (pSubject !== '__ALL__' && (!nextObj || nextObj.subjects.indexOf(pSubject) === -1)) {
      pSubject = '__ALL__';
    }
    if (!portalData || portalData.scopedStudent) {
      rememberSelection(pClass, pSubject === '__ALL__' ? '' : pSubject);
    }
    renderParentView();
  });

  $('attParentStudentSelect').addEventListener('change', e => {
    pStudentId = e.target.value;
    pProfileSub = '__ALL__';
    pOnlyAbsent = false;
    pShowAllDates = false;
    if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.unmountAll === 'function') {
      window.ASCEND_BASICS_ARENA.unmountAll();
    }
    renderParentView();
  });

  $('attSearchInput').addEventListener('input', e => {
    pSearch = e.target.value.trim().toLowerCase();
    renderParentTable();
  });

  function openStudentProfile(studentId) {
    pStudentId = studentId;
    pProfileSub = pSubject !== '__ALL__' ? pSubject : '__ALL__';
    pOnlyAbsent = false;
    pShowAllDates = false;
    if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.unmountAll === 'function') {
      window.ASCEND_BASICS_ARENA.unmountAll();
    }
    renderParentView();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function makeStudentNameButton(stu) {
    const btn = el('button', 'att-stu-btn', stu.name);
    btn.type = 'button';
    btn.title = 'View complete attendance & marks record for ' + stu.name;
    btn.addEventListener('click', () => openStudentProfile(stu.id));
    return btn;
  }

  function parseNumericScore(scoreStr, maxStr) {
    const raw = String(scoreStr == null ? '' : scoreStr).trim();
    if (!raw) return null;
    if (/^(ab|absent)$/i.test(raw)) return {absent: true, label: 'Absent'};
    const s = Number(raw);
    const m = Number(String(maxStr == null ? '' : maxStr).trim());
    if (Number.isFinite(s) && Number.isFinite(m) && m > 0) {
      return {absent: false, score: s, max: m, pct: Math.round((s / m) * 100), rawScore: raw, rawMax: String(maxStr).trim()};
    }
    return {absent: false, textOnly: true, label: maxStr ? (raw + ' / ' + maxStr) : raw};
  }

  function makeMarksBadge(scoreStr, maxStr) {
    const p = parseNumericScore(scoreStr, maxStr);
    if (!p) return el('span', 'badge-na', '—');
    if (p.absent) return el('span', 'att-status-word a', 'Absent');
    if (p.textOnly) return el('span', 'pct-pill', p.label);
    const cls = p.pct >= 80 ? 'pct-pill good' : p.pct < 50 ? 'pct-pill low' : 'pct-pill';
    return el('span', cls, p.rawScore + '/' + p.rawMax + ' (' + p.pct + '%)');
  }

  function makePctBadge(present, total) {
    if (!total) return el('span', 'badge-na', '—');
    const pct = Math.round((present / total) * 100);
    const cls = pct >= 80 ? 'pct-pill good' : pct < 65 ? 'pct-pill low' : 'pct-pill';
    return el('span', cls, present + '/' + total + ' (' + pct + '%)');
  }

  function triggerPrintReport() {
    if ($('attPrintDateStamp')) {
      $('attPrintDateStamp').textContent = 'Printed ' + humanDate(currentTodayIso());
    }
    window.print();
  }

  if ($('attPrintReportTopBtn')) {
    $('attPrintReportTopBtn').addEventListener('click', triggerPrintReport);
  }
  if ($('attBackBatchTopBtn')) {
    $('attBackBatchTopBtn').addEventListener('click', () => {
      pStudentId = '';
      pOnlyAbsent = false;
      pShowAllDates = false;
      renderParentView();
    });
  }

  // =========================================================================
  // MY ASCEND — STUDENT IMPROVEMENT, MARKS EVOLUTION & LEARNING BRIDGE ENGINE
  // Pure read-only frontend layer over existing portalData (zero Code.gs changes)
  // =========================================================================
  function computeStudentInitials(rawName) {
    const cleaned = String(rawName || '')
      .replace(/^\s*\d+[\.\)\-\s]+/, '')
      .replace(/\b(mr|ms|mrs|dr|miss)\.?\s+/gi, '')
      .trim();
    if (!cleaned) return '';
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function setStudentMonogram(studentName) {
    const badge = $('attParentMonogram');
    if (!badge) return;
    const initials = computeStudentInitials(studentName);
    if (!initials) {
      badge.hidden = true;
      badge.textContent = '';
      return;
    }
    badge.textContent = initials;
    badge.hidden = false;
  }

  function loadStuLocalProgress(stuId) {
    const base = {revised: {}, targets: {}, chapterChecks: {}, testSlips: {}, arena: {}};
    if (!stuId) return base;
    try {
      const raw = localStorage.getItem(STORAGE_MY_ASCEND_PROGRESS);
      const parsed = raw ? JSON.parse(raw) : null;
      const entry = parsed && parsed.byStudent && parsed.byStudent[stuId];
      if (entry && typeof entry === 'object') {
        return Object.assign({}, entry, {
          revised: (entry.revised && typeof entry.revised === 'object') ? entry.revised : {},
          targets: (entry.targets && typeof entry.targets === 'object') ? entry.targets : {},
          chapterChecks: (entry.chapterChecks && typeof entry.chapterChecks === 'object') ? entry.chapterChecks : {},
          testSlips: (entry.testSlips && typeof entry.testSlips === 'object') ? entry.testSlips : {},
          arena: (entry.arena && typeof entry.arena === 'object') ? entry.arena : {}
        });
      }
    } catch (e) {}
    return base;
  }

  function updateStuLocalProgress(stuId, mutator) {
    if (!stuId) return;
    try {
      const raw = localStorage.getItem(STORAGE_MY_ASCEND_PROGRESS);
      const root = (raw ? JSON.parse(raw) : null) || {};
      if (!root.byStudent || typeof root.byStudent !== 'object') root.byStudent = {};
      const cur = loadStuLocalProgress(stuId);
      mutator(cur);
      root.byStudent[stuId] = cur;
      localStorage.setItem(STORAGE_MY_ASCEND_PROGRESS, JSON.stringify(root));
    } catch (e) {}
  }

  function extractLessonTopicText(rec) {
    if (!rec) return '';
    if (rec.topic && String(rec.topic).trim()) return String(rec.topic).trim();
    const parsed = parseRecordTeacherAndTopic(rec.note || '');
    if (parsed && parsed.topic) return String(parsed.topic).trim();
    const raw = String(rec.note || '').trim();
    if (!raw) return '';
    const allTeachers = getTeachers();
    const low = raw.toLowerCase();
    const isOnlyTeacher = allTeachers.some(t => low === String(t.name || '').toLowerCase() || low === formatTeacherLabel(t).toLowerCase());
    return isOnlyTeacher ? '' : raw;
  }

  function resolveMissedLessonResource(cObj, stu, dailyOnly, rec) {
    const cat = window.ASCEND_LEARNING_CATALOG;
    if (!cat || !rec) return null;
    const boardKey = cat.detectBoardClassKey(cObj, stu);
    if (!boardKey || !cat.CATALOG[boardKey]) return null;
    const grp = cat.CATALOG[boardKey];
    const subjKey = dailyOnly ? '' : cat.normalizeSubjectKey(rec.subject || '');
    const topicText = extractLessonTopicText(rec);
    const matched = topicText ? cat.matchChapterByText(boardKey, subjKey, topicText) : null;
    const revKey = 'abs:' + String(rec.date || '') + ':' + String(rec.subject || 'daily');

    if (matched && matched.chapter) {
      return {
        revKey: revKey,
        topicLabel: matched.chapter.title,
        rawTopic: topicText,
        subjectTitle: matched.subjectTitle,
        url: matched.chapter.notesUrl || matched.chapter.pdfUrl,
        summaryUrl: matched.chapter.summaryUrl || '',
        practiceUrl: matched.chapter.practiceUrl || '',
        quizUrl: matched.chapter.quizUrl || '',
        chapter: matched.chapter
      };
    }

    const sEntry = subjKey && grp.subjects ? grp.subjects[subjKey] : null;
    const primaryHub = sEntry && Array.isArray(sEntry.hubLinks) && sEntry.hubLinks.length ? sEntry.hubLinks[0] : null;
    if (primaryHub) {
      return {
        revKey: revKey,
        topicLabel: topicText || (sEntry.title + ' Notes'),
        rawTopic: topicText,
        subjectTitle: sEntry.title,
        url: primaryHub.url,
        summaryUrl: '',
        practiceUrl: sEntry.hubLinks[1] ? sEntry.hubLinks[1].url : '',
        quizUrl: '',
        chapter: null
      };
    }
    return topicText ? {
      revKey: revKey,
      topicLabel: topicText,
      rawTopic: topicText,
      subjectTitle: rec.subject || 'Lesson',
      url: '',
      summaryUrl: '',
      practiceUrl: '',
      quizUrl: '',
      chapter: null
    } : null;
  }

  function prefillStudentAcademicHelp(cObj, stu, draftMessage) {
    if (!stu) return;
    pFbSender = 'Student';
    pFbCategory = 'Academic Help';
    setStudentFbDraft(stu.id, draftMessage);
    renderStudentCompleteProfile(cObj, stu);
    requestAnimationFrame(() => {
      const inp = $('attStudentFeedbackInput');
      if (inp) {
        inp.scrollIntoView({behavior: 'smooth', block: 'center'});
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });
  }

  function computeStudentMarksAnalytics(cObj, stu, dailyOnly, stuSubjects, stuMarks) {
    const allTeachers = getTeachers();
    const numericAsc = [];
    (stuMarks || []).forEach((m, idx) => {
      const p = parseNumericScore(m.score, m.maxMarks);
      if (!p || p.absent || p.textOnly) return;
      let subjLabel = m.subject || 'General';
      if (dailyOnly) {
        const tObj = m.teacherId ? allTeachers.find(t => t.id === m.teacherId) : null;
        const realSub = m._displaySubject || ((m.subject && !isDailyOnlySubjectName(m.subject)) ? m.subject : '');
        subjLabel = realSub || (tObj ? normalizeHonorific(tObj.name) : '1-to-1 Tuition');
      }
      numericAsc.push({
        id: (m.date || '') + '|' + (m.testName || '') + '|' + idx,
        testName: m.testName || 'Test',
        subject: subjLabel,
        date: m.date || '',
        score: p.score,
        max: p.max,
        rawScore: p.rawScore,
        rawMax: p.rawMax,
        pct: p.pct,
        exactPct: (p.score / p.max) * 100,
        remarks: String(m.remarks || '').trim()
      });
    });

    numericAsc.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const bySubject = new Map();
    if (!dailyOnly && Array.isArray(stuSubjects)) {
      stuSubjects.forEach(sub => {
        if (!bySubject.has(sub)) bySubject.set(sub, []);
      });
    }
    numericAsc.forEach(item => {
      if (!bySubject.has(item.subject)) bySubject.set(item.subject, []);
      bySubject.get(item.subject).push(item);
    });

    function summarizeList(list, label) {
      if (!list.length) {
        return {
          subject: label,
          count: 0,
          obt: 0,
          max: 0,
          avgPct: null,
          latest: null,
          prev: null,
          best: null,
          deltaPts: null,
          trendLabel: 'No tests graded yet',
          trendCls: '',
          tests: []
        };
      }
      let obt = 0, max = 0;
      let best = list[0];
      list.forEach(it => {
        obt += it.score;
        max += it.max;
        if (it.exactPct >= best.exactPct) best = it;
      });
      const avgPct = max > 0 ? Math.round((obt / max) * 100) : null;
      const latest = list[list.length - 1];
      const prev = list.length >= 2 ? list[list.length - 2] : null;
      const deltaPts = prev ? Math.round(latest.exactPct - prev.exactPct) : null;

      let trendLabel = list.length === 1 ? '1 test graded' : 'Steady';
      let trendCls = '';
      if (deltaPts !== null && deltaPts >= 4) {
        trendLabel = '\u2191 +' + deltaPts + ' pts \u00b7 Improving';
        trendCls = 'is-up';
      } else if (deltaPts !== null && deltaPts <= -8) {
        trendLabel = 'Needs practice';
        trendCls = 'is-focus';
      } else if (avgPct !== null && avgPct >= 75) {
        trendLabel = list.length === 1 ? 'Strong start' : 'Steady progress';
        trendCls = 'is-up';
      } else if (avgPct !== null && avgPct < 55) {
        trendLabel = 'Building consistency';
        trendCls = 'is-focus';
      }

      return {
        subject: label,
        count: list.length,
        obt: obt,
        max: max,
        avgPct: avgPct,
        latest: latest,
        prev: prev,
        best: best,
        deltaPts: deltaPts,
        trendLabel: trendLabel,
        trendCls: trendCls,
        tests: list
      };
    }

    const subjectSummaries = [];
    bySubject.forEach((list, subName) => {
      subjectSummaries.push(summarizeList(list, subName));
    });

    return {
      all: summarizeList(numericAsc, 'All Tests'),
      subjects: subjectSummaries,
      gradedSubjects: subjectSummaries.filter(s => s.count > 0)
    };
  }

  function computeWccExamReadinessText(cObj) {
    const cat = window.ASCEND_LEARNING_CATALOG;
    if (!cat || !cat.EXAM_SCHEDULE_2027 || !cObj) return '';
    const bName = String(cObj.name || '');
    if (!/winter\s*crash|crash\s*course|\bwcc\b/i.test(bName)) return '';
    const todayIso = currentTodayIso();
    const sched = cat.EXAM_SCHEDULE_2027;
    if (!todayIso || todayIso > sched.wccSessionEndIso) return '';

    const parts = todayIso.split('-').map(Number);
    if (parts.length !== 3 || !parts[0]) return '';
    const curUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    const mockStartParts = sched.wccMockStartIso.split('-').map(Number);
    const mockStartUtc = new Date(Date.UTC(mockStartParts[0], mockStartParts[1] - 1, mockStartParts[2]));
    const diffDays = Math.round((mockStartUtc.getTime() - curUtc.getTime()) / 86400000);

    if (todayIso >= sched.wccMockStartIso && todayIso <= sched.wccMockEndIso) {
      return 'Full-Syllabus Mock Examination Week (4–8 Feb) is underway — review your formula sheet and step-marking checklist before each paper.';
    }
    if (diffDays < 0) {
      return 'Final Crash Course Revision Days — review marked mock scripts and board traps.';
    }

    // Find next Monday (1) or Saturday (6) before 4 Feb 2027
    let nextWeeklyLabel = '';
    for (let add = 0; add <= 7; add++) {
      const probe = new Date(curUtc.getTime() + add * 86400000);
      const probeIso = probe.toISOString().slice(0, 10);
      if (probeIso >= sched.wccMockStartIso) break;
      const dow = probe.getUTCDay();
      if (sched.wccWeeklyTestDays.indexOf(dow) !== -1) {
        const dayStr = DAYS_SHORT[dow] + ', ' + probe.getUTCDate() + ' ' + MONTHS_SHORT[probe.getUTCMonth()];
        nextWeeklyLabel = add === 0 ? ('Today (' + dayStr + ')') : (add === 1 ? ('Tomorrow (' + dayStr + ')') : dayStr);
        break;
      }
    }

    const mockCountdown = 'Full-Syllabus Mocks: 4–8 Feb' + (diffDays > 0 ? (' (' + diffDays + (diffDays === 1 ? ' day' : ' days') + ')') : '');
    return nextWeeklyLabel
      ? ('Next weekly chapter test: ' + nextWeeklyLabel + ' \u00b7 ' + mockCountdown)
      : mockCountdown;
  }

  function formatChapterActionLabel(ch) {
    if (!ch) return 'Open Study Notes';
    if (ch.notesLabel) return 'Open ' + ch.num + ' ' + ch.notesLabel;
    return 'Read ' + ch.num + ' Notes';
  }

  function renderStudentWeeklyFocusCard(container, cObj, stu, dailyOnly, stuSubjects, batchRecords, stuMarks) {
    const cat = window.ASCEND_LEARNING_CATALOG;
    if (!cat || !stu) return;

    const isPrivateStudent = Boolean(portalData && portalData.scopedStudent);
    const boardKey = cat.detectBoardClassKey(cObj, stu);
    const boardCatalog = boardKey ? cat.CATALOG[boardKey] : null;
    const stuSubList = cat.extractStudentSubjects(cObj, stu, dailyOnly);
    const localProg = loadStuLocalProgress(stu.id);
    const analytics = computeStudentMarksAnalytics(cObj, stu, dailyOnly, stuSubjects, stuMarks);
    const pinnedRevKey = pPinnedRevKeyByStu[stu.id] || '';

    const recentAbsences = (batchRecords || [])
      .filter(r => r.absentIds && r.absentIds.indexOf(stu.id) !== -1)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    let autoFocus = null;

    // Priority 1: Recent unrevised missed lesson
    for (let i = 0; i < recentAbsences.length; i++) {
      const r = recentAbsences[i];
      const res = resolveMissedLessonResource(cObj, stu, dailyOnly, r);
      const revKey = res ? res.revKey : ('abs:' + (r.date || '') + ':' + (r.subject || 'daily'));
      if (revKey !== pinnedRevKey && localProg.revised && localProg.revised[revKey] && localProg.revised[revKey].done) continue;
      const sKey = cat.normalizeSubjectKey(r.subject || '');
      const sEntry = (boardCatalog && sKey && boardCatalog.subjects[sKey]) ? boardCatalog.subjects[sKey] : null;
      const topicTitle = (res && res.rawTopic) ? res.topicLabel : (r.subject && !isDailyOnlySubjectName(r.subject) ? r.subject : 'Recent Missed Class');
      autoFocus = {
        badge: 'Missed-Class Catch-Up',
        title: 'Catch up on ' + topicTitle,
        why: 'Absent on ' + humanDate(r.date) + (!dailyOnly && r.subject ? (' in ' + r.subject) : '') + '. Reviewing the key notes before your next class keeps your concepts connected.',
        revKey: revKey,
        subjectKey: sKey,
        subjectLabel: (sEntry && sEntry.title) || r.subject || 'Class Lesson',
        actions: [],
        doubtPrompt: 'Topic: Missed ' + (!dailyOnly && r.subject ? r.subject : 'class') + ' on ' + humanDate(r.date) + (res && res.rawTopic ? (' (' + res.rawTopic + ')') : '') + '\nWhat I revised on paper: \nStep or concept where I need help: '
      };
      if (res && res.url) autoFocus.actions.push({label: res.chapter ? formatChapterActionLabel(res.chapter) : 'Open Study Notes', url: res.url, primary: true});
      if (res && res.summaryUrl) autoFocus.actions.push({label: 'Quick Revision', url: res.summaryUrl});
      if (res && res.practiceUrl) autoFocus.actions.push({label: (res.chapter && res.chapter.practiceLabel) || 'Practise Questions', url: res.practiceUrl});
      if (res && res.quizUrl && autoFocus.actions.length < 3) autoFocus.actions.push({label: 'Take Quiz', url: res.quizUrl});
      break;
    }

    // Priority 2: Recent actionable (non-praise-only) teacher remark on a graded test
    if (!autoFocus && stuMarks && stuMarks.length) {
      const withRem = stuMarks.find(m => {
        const remTxt = String(m.remarks || '').trim();
        if (remTxt.length < 4) return false;
        if (cat.isPraiseOnlyRemark && cat.isPraiseOnlyRemark(remTxt)) return false;
        const rKey = 'rem:' + (m.date || '') + ':' + (m.testName || '');
        if (rKey !== pinnedRevKey && localProg.revised && localProg.revised[rKey] && localProg.revised[rKey].done) return false;
        return true;
      });
      if (withRem) {
        const sKey = cat.normalizeSubjectKey(withRem.subject || '');
        const sEntry = (boardCatalog && sKey && boardCatalog.subjects[sKey]) ? boardCatalog.subjects[sKey] : null;
        const matched = cat.matchChapterByText(boardKey, sKey, (withRem.testName || '') + ' ' + (withRem.remarks || ''));
        const remTextClean = String(withRem.remarks).trim();
        autoFocus = {
          badge: 'Teacher Guidance',
          title: (withRem.subject && !isDailyOnlySubjectName(withRem.subject) ? (withRem.subject + ': ') : '') + '“' + remTextClean + '”',
          why: 'From ' + (withRem.testName || 'your recent test') + (withRem.date ? (' (' + humanDate(withRem.date) + ')') : '') + '. Acting on this feedback before the next test yields quick score gains.',
          revKey: 'rem:' + (withRem.date || '') + ':' + (withRem.testName || ''),
          subjectKey: sKey,
          subjectLabel: (sEntry && sEntry.title) || withRem.subject || 'Test Review',
          actions: [],
          doubtPrompt: 'Topic: ' + (withRem.testName || 'Recent test') + (withRem.subject ? (' (' + withRem.subject + ')') : '') + ' — "' + remTextClean + '"\nWhat I tried on paper: \nStep where I got stuck: '
        };
        if (matched && matched.chapter) {
          autoFocus.actions.push({label: formatChapterActionLabel(matched.chapter), url: matched.chapter.notesUrl || matched.chapter.pdfUrl, primary: true});
          if (matched.chapter.practiceUrl) autoFocus.actions.push({label: matched.chapter.practiceLabel || 'Practise Questions', url: matched.chapter.practiceUrl});
        } else if (sEntry && sEntry.hubLinks && sEntry.hubLinks.length) {
          sEntry.hubLinks.slice(0, 2).forEach((hl, i) => autoFocus.actions.push({label: hl.label, url: hl.url, primary: i === 0}));
        }
      }
    }

    // Priority 3 & 4: Dipping subject trend or lowest-average graded subject
    if (!autoFocus && analytics.gradedSubjects.length) {
      const dipping = analytics.gradedSubjects.find(s => s.deltaPts !== null && s.deltaPts <= -8);
      const lowest = analytics.gradedSubjects.slice().sort((a, b) => (a.avgPct || 0) - (b.avgPct || 0))[0];
      const pick = dipping || lowest;
      if (pick) {
        const sKey = cat.normalizeSubjectKey(pick.subject);
        const sEntry = (boardCatalog && sKey && boardCatalog.subjects[sKey]) ? boardCatalog.subjects[sKey] : null;
        const revKey = 'sub:' + sKey + ':' + (pick.latest ? pick.latest.date : 'cur');
        if (revKey === pinnedRevKey || !(localProg.revised && localProg.revised[revKey] && localProg.revised[revKey].done)) {
          const matched = pick.latest ? cat.matchChapterByText(boardKey, sKey, pick.latest.testName) : null;
          const isHigh = (pick.avgPct || 0) >= 82 && !dipping;
          autoFocus = {
            badge: dipping ? 'Rebuild Momentum' : (isHigh ? 'Keep Your Edge' : 'Priority Subject'),
            title: (isHigh ? ('Aim even higher in ' + pick.subject) : ('Strengthen ' + pick.subject + ' (' + pick.avgPct + '% average)')),
            why: dipping
              ? ('Your latest ' + pick.subject + ' test (' + pick.latest.testName + ') was ' + pick.latest.pct + '%. A focused 20-minute revision of the core concepts and worked examples will steady your next score.')
              : ((sEntry && sEntry.studyTip) || ('Consistent chapter revision and timed practice in ' + pick.subject + ' will lift your overall board readiness.')),
            revKey: revKey,
            subjectKey: sKey,
            subjectLabel: pick.subject,
            actions: [],
            doubtPrompt: 'Topic: ' + pick.subject + (pick.latest ? (' (' + pick.latest.testName + ')') : '') + '\nWhat I tried on paper: \nStep where I got stuck: '
          };
          if (matched && matched.chapter) {
            autoFocus.actions.push({label: formatChapterActionLabel(matched.chapter), url: matched.chapter.notesUrl || matched.chapter.pdfUrl, primary: true});
            if (matched.chapter.practiceUrl) autoFocus.actions.push({label: matched.chapter.practiceLabel || 'Practise Questions', url: matched.chapter.practiceUrl});
          }
          if (sEntry && sEntry.hubLinks) {
            sEntry.hubLinks.forEach(hl => {
              if (autoFocus.actions.length < 3 && !autoFocus.actions.some(a => a.url === hl.url)) {
                autoFocus.actions.push({label: hl.label, url: hl.url, primary: autoFocus.actions.length === 0});
              }
            });
          }
        }
      }
    }

    function buildSubjectFocus(subItem) {
      const sEntry = (boardCatalog && boardCatalog.subjects && boardCatalog.subjects[subItem.key])
        ? boardCatalog.subjects[subItem.key]
        : null;
      const actions = [];
      if (sEntry && Array.isArray(sEntry.hubLinks)) {
        sEntry.hubLinks.slice(0, 3).forEach((hl, i) => {
          actions.push({label: hl.label, url: hl.url, primary: i === 0});
        });
      }
      return {
        badge: (boardCatalog ? boardCatalog.label : 'Study Focus'),
        title: subItem.label + ': Revision & Practice',
        why: 'Use the matched notes, syllabus guides, or ask your faculty a question below to stay ahead in ' + subItem.label + '.',
        revKey: '',
        subjectKey: subItem.key,
        subjectLabel: subItem.label,
        actions: actions,
        doubtPrompt: 'Topic: ' + subItem.label + '\nWhat I tried on paper: \nStep where I got stuck: '
      };
    }

    // Priority 5: Latest attended class lesson with a recorded topic
    if (!autoFocus && batchRecords && batchRecords.length) {
      const sortedAttended = batchRecords
        .filter(r => !r.absentIds || r.absentIds.indexOf(stu.id) === -1)
        .slice()
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      for (let i = 0; i < sortedAttended.length; i++) {
        const r = sortedAttended[i];
        const topicTxt = extractLessonTopicText(r);
        if (!topicTxt) continue;
        const res = resolveMissedLessonResource(cObj, stu, dailyOnly, r);
        const revKey = 'cls:' + (r.date || '') + ':' + (r.subject || 'daily');
        if (revKey !== pinnedRevKey && localProg.revised && localProg.revised[revKey] && localProg.revised[revKey].done) continue;
        const sKey = cat.normalizeSubjectKey(r.subject || '');
        const sEntry = (boardCatalog && sKey && boardCatalog.subjects[sKey]) ? boardCatalog.subjects[sKey] : null;
        autoFocus = {
          badge: 'Recent Lesson Revision',
          title: 'Revise ' + (res && res.chapter ? res.chapter.title : topicTxt),
          why: 'Covered in class on ' + humanDate(r.date) + (!dailyOnly && r.subject ? (' (' + r.subject + ')') : '') + '. Doing a quick same-week review and solving 2–3 questions locks in strong exam recall.',
          revKey: revKey,
          subjectKey: sKey,
          subjectLabel: (sEntry && sEntry.title) || r.subject || 'Recent Lesson',
          actions: [],
          doubtPrompt: 'Topic: ' + topicTxt + ' (' + humanDate(r.date) + ')\nWhat I tried on paper: \nStep where I got stuck: '
        };
        if (res && res.url) autoFocus.actions.push({label: res.chapter ? formatChapterActionLabel(res.chapter) : 'Open Study Notes', url: res.url, primary: true});
        if (res && res.summaryUrl) autoFocus.actions.push({label: 'Quick Revision', url: res.summaryUrl});
        if (res && res.practiceUrl) autoFocus.actions.push({label: (res.chapter && res.chapter.practiceLabel) || 'Practise Questions', url: res.practiceUrl});
        if (res && res.quizUrl && autoFocus.actions.length < 3) autoFocus.actions.push({label: 'Take Quiz', url: res.quizUrl});
        break;
      }
    }

    if (!autoFocus && stuSubList.length) {
      autoFocus = buildSubjectFocus(stuSubList[0]);
    }
    if (!autoFocus) return;

    const selectedMode = pFocusSubByStu[stu.id] || '__AUTO__';
    let activeFocus = autoFocus;
    if (selectedMode !== '__AUTO__') {
      const chosenSub = stuSubList.find(s => s.key === selectedMode);
      if (chosenSub) activeFocus = buildSubjectFocus(chosenSub);
    }

    const card = el('div', 'att-card att-focus-card no-print');
    const examReadiness = computeWccExamReadinessText(cObj);
    if (examReadiness) {
      const schedBar = el('div', 'att-exam-strip');
      schedBar.append(
        el('span', 'att-exam-strip-tag', 'Upcoming Schedule'),
        el('span', 'att-exam-strip-text', examReadiness)
      );
      card.append(schedBar);
    }

    const head = el('div', 'att-focus-head');
    const left = el('div', '');
    const kicker = el('div', 'att-focus-kicker');
    kicker.append(
      document.createTextNode('This Week\'s Focus'),
      el('span', 'att-focus-badge', activeFocus.badge)
    );
    left.append(
      kicker,
      el('h2', 'att-focus-title', activeFocus.title),
      el('p', 'att-focus-why', activeFocus.why)
    );
    head.append(left);

    if (stuSubList.length > 1) {
      const switcher = el('div', 'att-pill-row');
      const autoBtn = el('button', 'att-filter-chip' + (selectedMode === '__AUTO__' ? ' is-active' : ''), 'Recommended');
      autoBtn.type = 'button';
      autoBtn.addEventListener('click', () => {
        pFocusSubByStu[stu.id] = '__AUTO__';
        pPinnedRevKeyByStu[stu.id] = '';
        renderStudentCompleteProfile(cObj, stu);
      });
      switcher.append(autoBtn);

      stuSubList.forEach(sItem => {
        const b = el('button', 'att-filter-chip' + (selectedMode === sItem.key ? ' is-active' : ''), sItem.label);
        b.type = 'button';
        b.addEventListener('click', () => {
          pFocusSubByStu[stu.id] = sItem.key;
          pPinnedRevKeyByStu[stu.id] = '';
          renderStudentCompleteProfile(cObj, stu);
        });
        switcher.append(b);
      });
      head.append(switcher);
    }
    card.append(head);

    if (activeFocus.actions.length || isPrivateStudent) {
      const actRow = el('div', 'att-focus-actions');
      activeFocus.actions.slice(0, 3).forEach(act => {
        const a = document.createElement('a');
        a.className = 'att-focus-btn' + (act.primary ? ' is-primary' : '');
        a.href = act.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = act.label;
        actRow.append(a);
      });
      if (isPrivateStudent) {
        const askBtn = el('button', 'att-focus-btn' + (activeFocus.actions.length ? ' is-ghost' : ' is-primary'), 'Ask a Doubt \u2192');
        askBtn.type = 'button';
        askBtn.addEventListener('click', () => {
          prefillStudentAcademicHelp(cObj, stu, activeFocus.doubtPrompt);
        });
        actRow.append(askBtn);
      }
      card.append(actRow);
    }

    if (isPrivateStudent && activeFocus.revKey) {
      const revState = (localProg.revised && localProg.revised[activeFocus.revKey]) || {done: false, d2: false, d7: false};
      const revBox = el('div', 'att-rev-box');
      const revTop = el('div', 'att-rev-top');
      const mainLbl = el('label', 'att-rev-check');
      const mainCb = document.createElement('input');
      mainCb.type = 'checkbox';
      mainCb.checked = Boolean(revState.done);
      mainCb.addEventListener('change', () => {
        if (mainCb.checked) {
          pPinnedRevKeyByStu[stu.id] = activeFocus.revKey;
        } else if (pPinnedRevKeyByStu[stu.id] === activeFocus.revKey) {
          pPinnedRevKeyByStu[stu.id] = '';
        }
        updateStuLocalProgress(stu.id, cur => {
          const prev = cur.revised[activeFocus.revKey] || {};
          cur.revised[activeFocus.revKey] = {
            done: mainCb.checked,
            d2: mainCb.checked ? Boolean(prev.d2) : false,
            d7: mainCb.checked ? Boolean(prev.d7) : false,
            updatedIso: currentTodayIso()
          };
        });
        renderStudentCompleteProfile(cObj, stu);
      });
      mainLbl.append(mainCb, el('span', '', revState.done ? 'Marked as revised' : 'Mark this topic as revised'));
      revTop.append(mainLbl, el('span', 'att-rev-saved-tag', 'Saved on this device'));
      revBox.append(revTop);

      if (revState.done) {
        const spaced = el('div', 'att-rev-spaced');
        [
          {field: 'd2', text: '2-Day Recall: Write key formulas/points without notes'},
          {field: 'd7', text: '7-Day Check: Re-solve 2 practice questions cleanly'}
        ].forEach(step => {
          const lb = document.createElement('label');
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = Boolean(revState[step.field]);
          cb.addEventListener('change', () => {
            updateStuLocalProgress(stu.id, cur => {
              if (!cur.revised[activeFocus.revKey]) cur.revised[activeFocus.revKey] = {done: true};
              cur.revised[activeFocus.revKey][step.field] = cb.checked;
            });
          });
          lb.append(cb, document.createTextNode(step.text));
          spaced.append(lb);
        });
        revBox.append(spaced);
      }
      card.append(revBox);
    }

    container.append(card);
  }

  function isFoundationStudentProfile(cObj, stu) {
    const cat = window.ASCEND_LEARNING_CATALOG;
    if (!cat || !stu) return false;
    const boardKey = cat.detectBoardClassKey(cObj, stu);
    return Boolean(boardKey && cat.CATALOG[boardKey] && cat.CATALOG[boardKey].isFoundation);
  }

  function renderStudentMarksAnalyticsBlock(mkCard, cObj, stu, dailyOnly, stuSubjects, stuMarks) {
    const isFoundation = isFoundationStudentProfile(cObj, stu);
    const analytics = computeStudentMarksAnalytics(cObj, stu, dailyOnly, stuSubjects, stuMarks);
    const wrap = el('div', 'att-marks-analytics no-print');

    const gradedSubs = analytics.gradedSubjects;
    if (!gradedSubs.length) return;

    let activeChartSub = pChartSubByStu[stu.id] || '';
    const validChoices = gradedSubs.map(s => s.subject);
    if (gradedSubs.length > 1) validChoices.push('__ALL__');
    if (validChoices.indexOf(activeChartSub) === -1) {
      const focusGraded = gradedSubs.slice().sort((a, b) => (a.avgPct || 0) - (b.avgPct || 0))[0];
      activeChartSub = (focusGraded || gradedSubs[0]).subject;
      pChartSubByStu[stu.id] = activeChartSub;
    }

    // Show Subject Progress Bars ONLY for graded subjects (no tall stack of empty grey ungraded rows!)
    if (gradedSubs.length >= 1 && (!dailyOnly || gradedSubs.length > 1)) {
      const progList = el('div', 'att-mprog-list');
      gradedSubs.forEach(sStat => {
        const isSel = activeChartSub === sStat.subject;
        const row = el('div', 'att-mprog-row' + (isSel ? ' is-active' : ''));
        const nm = el('div', 'att-mprog-name');
        nm.append(
          el('b', '', sStat.subject),
          el('small', '', sStat.count + (sStat.count === 1 ? ' test' : ' tests') + ' \u00b7 ' + sStat.obt + '/' + sStat.max + ' marks')
        );

        const track = el('div', 'att-prog-track');
        const fill = el('div', 'att-prog-fill' + (sStat.avgPct !== null && sStat.avgPct < 55 ? ' low' : (sStat.avgPct !== null && sStat.avgPct < 75 ? ' mid' : '')));
        fill.style.width = (sStat.avgPct !== null ? sStat.avgPct : 0) + '%';
        track.append(fill);

        const meta = el('div', 'att-mprog-meta');
        meta.append(el('span', 'att-trend-pill ' + sStat.trendCls, sStat.trendLabel));
        const pctCls = sStat.avgPct >= 80 ? 'pct-pill good' : (sStat.avgPct < 50 ? 'pct-pill low' : 'pct-pill');
        meta.append(el('span', pctCls, sStat.avgPct + '%'));

        row.append(nm, track, meta);
        row.addEventListener('click', () => {
          pChartSubByStu[stu.id] = sStat.subject;
          pChartPointByStu[stu.id] = -1;
          renderStudentCompleteProfile(cObj, stu);
        });
        progList.append(row);
      });
      const ungradedNames = analytics.subjects.filter(s => !s.count).map(s => s.subject);
      if (!dailyOnly && ungradedNames.length > 0) {
        const pendingNote = el('p', 'att-help-line', 'Tests yet to be posted: ' + ungradedNames.join(', '));
        pendingNote.style.fontSize = '13px';
        pendingNote.style.color = '#6b7280';
        pendingNote.style.marginTop = '2px';
        progList.append(pendingNote);
      }
      wrap.append(progList);
    }

    const chosenSummary = activeChartSub === '__ALL__'
      ? analytics.all
      : (gradedSubs.find(s => s.subject === activeChartSub) || gradedSubs[0]);

    if (chosenSummary && chosenSummary.count > 0) {
      const chartBox = el('div', 'att-chart-box');
      const chartTop = el('div', 'att-chart-top');
      chartTop.append(el('span', 'att-chart-title', 'Marks Progress \u00b7 ' + (activeChartSub === '__ALL__' ? 'All Subjects' : chosenSummary.subject)));

      if (gradedSubs.length > 1) {
        const pills = el('div', 'att-pill-row');
        gradedSubs.forEach(gs => {
          const b = el('button', 'att-filter-chip' + (activeChartSub === gs.subject ? ' is-active' : ''), gs.subject);
          b.type = 'button';
          b.addEventListener('click', () => {
            pChartSubByStu[stu.id] = gs.subject;
            pChartPointByStu[stu.id] = -1;
            renderStudentCompleteProfile(cObj, stu);
          });
          pills.append(b);
        });
        const allB = el('button', 'att-filter-chip' + (activeChartSub === '__ALL__' ? ' is-active' : ''), 'All Tests');
        allB.type = 'button';
        allB.addEventListener('click', () => {
          pChartSubByStu[stu.id] = '__ALL__';
          pChartPointByStu[stu.id] = -1;
          renderStudentCompleteProfile(cObj, stu);
        });
        pills.append(allB);
        chartTop.append(pills);
      }
      chartBox.append(chartTop);

      function appendRemarkAndSlipReflection(parentBox, testObj) {
        if (!testObj) return;
        const cat = window.ASCEND_LEARNING_CATALOG;
        if (testObj.remarks) {
          const isPraise = Boolean(cat && cat.isPraiseOnlyRemark && cat.isPraiseOnlyRemark(testObj.remarks));
          const remBar = el('div', 'att-chart-remark' + (isPraise ? ' is-praise' : ''));
          remBar.append(el('b', '', isPraise ? 'Teacher Encouragement: ' : 'Teacher Note: '), document.createTextNode(testObj.remarks));
          parentBox.append(remBar);
        }

        const isPrivateStudent = Boolean(portalData && portalData.scopedStudent);
        const reasons = (!isFoundation && cat && Array.isArray(cat.POST_TEST_SLIP_REASONS)) ? cat.POST_TEST_SLIP_REASONS : [];
        if (isPrivateStudent && reasons.length && Number.isFinite(testObj.pct) && testObj.pct < 95) {
          const localProg = loadStuLocalProgress(stu.id);
          const slipKey = (testObj.subject || '') + '|' + (testObj.testName || '') + '|' + (testObj.date || '');
          const chosenReasonId = (localProg.testSlips && localProg.testSlips[slipKey]) || '';

          const slipBox = el('div', 'att-slip-box');
          const slipHead = el('div', 'att-slip-head');
          slipHead.append(
            el('span', 'att-slip-title', 'Where did marks slip on ' + testObj.testName + '?'),
            el('span', 'att-rev-saved-tag', 'Private on this device')
          );
          slipBox.append(slipHead);

          const chipsWrap = el('div', 'att-slip-chips');
          reasons.forEach(rs => {
            const active = chosenReasonId === rs.id;
            const btn = el('button', 'att-slip-chip' + (active ? ' is-active' : ''), rs.label);
            btn.type = 'button';
            btn.addEventListener('click', () => {
              updateStuLocalProgress(stu.id, cur => {
                if (cur.testSlips[slipKey] === rs.id) {
                  delete cur.testSlips[slipKey];
                } else {
                  cur.testSlips[slipKey] = rs.id;
                }
              });
              renderStudentCompleteProfile(cObj, stu);
            });
            chipsWrap.append(btn);
          });
          slipBox.append(chipsWrap);

          const activeReason = reasons.find(r => r.id === chosenReasonId);
          if (activeReason) {
            const tipP = el('p', 'att-slip-tip');
            tipP.append(el('b', '', 'Next-test habit: '), document.createTextNode(activeReason.tip));
            slipBox.append(tipP);
          }

          // Surface recurring pattern once 2+ tests share a reflection reason
          const allSlipVals = Object.values(localProg.testSlips || {}).filter(Boolean);
          if (allSlipVals.length >= 2) {
            const counts = Object.create(null);
            allSlipVals.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
            let topId = '';
            let topCount = 0;
            Object.keys(counts).forEach(k => {
              if (counts[k] > topCount) { topId = k; topCount = counts[k]; }
            });
            if (topCount >= 2) {
              const topReason = reasons.find(r => r.id === topId);
              if (topReason) {
                const pat = el('div', 'att-slip-pattern');
                pat.append(
                  el('b', '', 'Pattern noticed: '),
                  document.createTextNode('“' + topReason.label + '” appeared in ' + topCount + ' of your ' + allSlipVals.length + ' test reflections — check this first before handing in your next paper.')
                );
                slipBox.append(pat);
              }
            }
          }

          parentBox.append(slipBox);
        }
      }

      if (chosenSummary.count === 1) {
        const onlyTest = chosenSummary.latest;
        const singleDet = el('div', 'att-chart-detail');
        singleDet.style.marginTop = '0';
        const leftInfo = el('span', '');
        leftInfo.append(
          el('b', '', 'First Test Recorded: ' + onlyTest.testName),
          document.createTextNode((activeChartSub === '__ALL__' ? (' \u00b7 ' + onlyTest.subject) : '') + (onlyTest.date ? (' \u00b7 ' + humanDate(onlyTest.date)) : ''))
        );
        singleDet.append(leftInfo, makeMarksBadge(onlyTest.rawScore, onlyTest.rawMax));
        chartBox.append(singleDet);

        appendRemarkAndSlipReflection(chartBox, onlyTest);

        const hintLine = el('p', 'att-help-line', 'Your visual score trendline will appear here automatically once a second test is graded.');
        hintLine.style.marginTop = '8px';
        hintLine.style.fontSize = '13.5px';
        chartBox.append(hintLine);
      } else {
        const kpiGrid = el('div', 'att-kpi-mini-grid');
        const k1 = el('div', 'att-kpi-mini');
        k1.append(
          el('span', '', 'Latest Score'),
          el('strong', '', chosenSummary.latest.pct + '%'),
          el('small', '', chosenSummary.latest.rawScore + '/' + chosenSummary.latest.rawMax + ' \u00b7 ' + chosenSummary.latest.testName)
        );
        const k2 = el('div', 'att-kpi-mini');
        k2.append(
          el('span', '', 'Best Score'),
          el('strong', '', chosenSummary.best.pct + '%'),
          el('small', '', chosenSummary.best.rawScore + '/' + chosenSummary.best.rawMax + ' \u00b7 ' + chosenSummary.best.testName)
        );
        const k3 = el('div', 'att-kpi-mini');
        k3.append(
          el('span', '', 'Weighted Average'),
          el('strong', '', chosenSummary.avgPct + '%'),
          el('small', '', chosenSummary.obt + '/' + chosenSummary.max + ' across ' + chosenSummary.count + ' tests')
        );
        kpiGrid.append(k1, k2, k3);
        chartBox.append(kpiGrid);

        const recentTests = chosenSummary.tests.slice(-6);
        let selIdx = Number.isInteger(pChartPointByStu[stu.id]) ? pChartPointByStu[stu.id] : (recentTests.length - 1);
        if (selIdx < 0 || selIdx >= recentTests.length) selIdx = recentTests.length - 1;

        const svgNS = 'http://www.w3.org/2000/svg';
        const W = 520, H = 144;
        const padL = 38, padR = 22, padT = 22, padB = 28;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;

        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        svg.setAttribute('class', 'att-svg-chart');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'Marks evolution chart for ' + chosenSummary.subject + ': ' + recentTests.map(t => t.testName + ' ' + t.pct + '%').join(', '));

        [0, 25, 50, 75, 100].forEach(val => {
          const y = padT + plotH - (val / 100) * plotH;
          const line = document.createElementNS(svgNS, 'line');
          line.setAttribute('x1', String(padL));
          line.setAttribute('x2', String(W - padR));
          line.setAttribute('y1', y.toFixed(1));
          line.setAttribute('y2', y.toFixed(1));
          line.setAttribute('stroke', val === 0 ? '#cbd5e1' : '#e5e7eb');
          line.setAttribute('stroke-width', '1');
          if (val > 0 && val < 100) line.setAttribute('stroke-dasharray', '3,3');
          svg.appendChild(line);

          if (val === 0 || val === 50 || val === 100) {
            const lbl = document.createElementNS(svgNS, 'text');
            lbl.setAttribute('x', String(padL - 7));
            lbl.setAttribute('y', (y + 3.5).toFixed(1));
            lbl.setAttribute('text-anchor', 'end');
            lbl.setAttribute('fill', '#6b7280');
            lbl.setAttribute('font-size', '10.5');
            lbl.setAttribute('font-weight', '600');
            lbl.textContent = val + '%';
            svg.appendChild(lbl);
          }
        });

        const insetX = 18;
        const innerW = Math.max(40, plotW - insetX * 2);
        const coords = recentTests.map((t, i) => {
          const x = recentTests.length === 1
            ? (padL + plotW / 2)
            : (padL + insetX + (i / (recentTests.length - 1)) * innerW);
          const clamped = Math.max(0, Math.min(100, t.exactPct));
          const y = padT + plotH - (clamped / 100) * plotH;
          return {x, y, t, i};
        });

        if (coords.length >= 2) {
          const area = document.createElementNS(svgNS, 'polygon');
          const areaPts = [coords[0].x.toFixed(1) + ',' + (padT + plotH).toFixed(1)]
            .concat(coords.map(c => c.x.toFixed(1) + ',' + c.y.toFixed(1)))
            .concat([coords[coords.length - 1].x.toFixed(1) + ',' + (padT + plotH).toFixed(1)]);
          area.setAttribute('points', areaPts.join(' '));
          area.setAttribute('fill', 'rgba(239,28,36,0.06)');
          svg.appendChild(area);

          const poly = document.createElementNS(svgNS, 'polyline');
          poly.setAttribute('points', coords.map(c => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' '));
          poly.setAttribute('fill', 'none');
          poly.setAttribute('stroke', '#ef1c24');
          poly.setAttribute('stroke-width', '2.4');
          poly.setAttribute('stroke-linecap', 'round');
          poly.setAttribute('stroke-linejoin', 'round');
          svg.appendChild(poly);
        }

        coords.forEach(c => {
          const isSel = c.i === selIdx;
          const g = document.createElementNS(svgNS, 'g');
          g.style.cursor = 'pointer';

          if (isSel) {
            const halo = document.createElementNS(svgNS, 'circle');
            halo.setAttribute('cx', c.x.toFixed(1));
            halo.setAttribute('cy', c.y.toFixed(1));
            halo.setAttribute('r', '9');
            halo.setAttribute('fill', 'rgba(239,28,36,0.16)');
            g.appendChild(halo);
          }

          const dot = document.createElementNS(svgNS, 'circle');
          dot.setAttribute('cx', c.x.toFixed(1));
          dot.setAttribute('cy', c.y.toFixed(1));
          dot.setAttribute('r', isSel ? '5.2' : '4.2');
          dot.setAttribute('fill', isSel ? '#ef1c24' : '#fff');
          dot.setAttribute('stroke', '#ef1c24');
          dot.setAttribute('stroke-width', '2.2');
          g.appendChild(dot);

          const valTxt = document.createElementNS(svgNS, 'text');
          valTxt.setAttribute('x', c.x.toFixed(1));
          valTxt.setAttribute('y', Math.max(12, c.y - 9).toFixed(1));
          valTxt.setAttribute('text-anchor', 'middle');
          valTxt.setAttribute('fill', isSel ? '#111827' : '#4b5563');
          valTxt.setAttribute('font-size', '10.5');
          valTxt.setAttribute('font-weight', isSel ? '800' : '600');
          valTxt.textContent = c.t.pct + '%';
          g.appendChild(valTxt);

          const xLbl = document.createElementNS(svgNS, 'text');
          xLbl.setAttribute('x', c.x.toFixed(1));
          xLbl.setAttribute('y', String(H - 7));
          xLbl.setAttribute('text-anchor', 'middle');
          xLbl.setAttribute('fill', isSel ? '#111827' : '#6b7280');
          xLbl.setAttribute('font-size', '10');
          xLbl.setAttribute('font-weight', isSel ? '700' : '500');
          const shortLbl = c.t.date ? shortDateParts(c.t.date).dayMonth : ('T' + (c.i + 1));
          xLbl.textContent = shortLbl;
          g.appendChild(xLbl);

          const hit = document.createElementNS(svgNS, 'circle');
          hit.setAttribute('cx', c.x.toFixed(1));
          hit.setAttribute('cy', c.y.toFixed(1));
          hit.setAttribute('r', '20');
          hit.setAttribute('fill', 'transparent');
          g.appendChild(hit);

          g.addEventListener('click', () => {
            pChartPointByStu[stu.id] = c.i;
            renderStudentCompleteProfile(cObj, stu);
          });
          svg.appendChild(g);
        });

        const svgWrap = el('div', 'att-svg-wrap');
        svgWrap.append(svg);
        chartBox.append(svgWrap);

        const selTest = recentTests[selIdx];
        if (selTest) {
          const detBar = el('div', 'att-chart-detail');
          const leftInfo = el('span', '');
          leftInfo.append(
            el('b', '', selTest.testName),
            document.createTextNode((activeChartSub === '__ALL__' ? (' \u00b7 ' + selTest.subject) : '') + (selTest.date ? (' \u00b7 ' + humanDate(selTest.date)) : ''))
          );
          const rightScore = makeMarksBadge(selTest.rawScore, selTest.rawMax);
          detBar.append(leftInfo, rightScore);
          chartBox.append(detBar);

          appendRemarkAndSlipReflection(chartBox, selTest);
        }
      }

      wrap.append(chartBox);
    }

    const calcSummaryTarget = (!isFoundation && chosenSummary && chosenSummary.subject !== 'All Tests')
      ? chosenSummary
      : (!isFoundation ? gradedSubs[0] : null);

    if (calcSummaryTarget) {
      const localProg = loadStuLocalProgress(stu.id);
      const savedTargets = localProg.targets || {};
      const det = document.createElement('details');
      det.className = 'att-target-calc no-print';
      const sum = document.createElement('summary');
      sum.textContent = 'What do I need on my next test? (Target Score Calculator)';
      det.append(sum);

      const body = el('div', 'att-target-body');
      const grid = el('div', 'att-target-grid');

      const fSub = el('div', 'att-target-field');
      fSub.append(el('label', '', 'Subject'));
      const selSub = document.createElement('select');
      gradedSubs.forEach(gs => {
        selSub.append(new Option(gs.subject + ' (Current: ' + gs.avgPct + '%)', gs.subject, gs.subject === calcSummaryTarget.subject, gs.subject === calcSummaryTarget.subject));
      });
      fSub.append(selSub);

      function getDefaultsForSub(subName) {
        const stObj = gradedSubs.find(g => g.subject === subName) || calcSummaryTarget;
        const saved = savedTargets[subName] || {};
        const defaultTarget = Math.min(98, Math.max(50, Math.ceil(((stObj.avgPct || 60) + 5) / 5) * 5));
        const defaultMax = stObj.latest ? stObj.latest.max : 20;
        return {
          stObj: stObj,
          targetPct: Number.isFinite(Number(saved.targetPct)) && Number(saved.targetPct) >= 35 ? Number(saved.targetPct) : defaultTarget,
          nextMax: Number.isFinite(Number(saved.nextMax)) && Number(saved.nextMax) > 0 ? Number(saved.nextMax) : defaultMax
        };
      }

      const initVals = getDefaultsForSub(calcSummaryTarget.subject);

      const fTgt = el('div', 'att-target-field');
      fTgt.append(el('label', '', 'My Target Average (%)'));
      const stepRow = el('div', 'att-stepper-row');
      const minusBtn = el('button', 'att-step-btn', '-5%');
      minusBtn.type = 'button';
      const tgtInp = document.createElement('input');
      tgtInp.type = 'number';
      tgtInp.min = '35';
      tgtInp.max = '100';
      tgtInp.value = String(initVals.targetPct);
      const plusBtn = el('button', 'att-step-btn', '+5%');
      plusBtn.type = 'button';
      stepRow.append(minusBtn, tgtInp, plusBtn);
      fTgt.append(stepRow);

      const fMax = el('div', 'att-target-field');
      fMax.append(el('label', '', 'Next Test Total Marks'));
      const maxInp = document.createElement('input');
      maxInp.type = 'number';
      maxInp.min = '5';
      maxInp.max = '300';
      maxInp.value = String(initVals.nextMax);
      fMax.append(maxInp);

      grid.append(fSub, fTgt, fMax);
      const resBox = el('div', 'att-target-result');

      function recalcTarget(persist) {
        const subName = selSub.value;
        const stObj = gradedSubs.find(g => g.subject === subName) || calcSummaryTarget;
        let tPct = Math.round(Number(tgtInp.value));
        let nMax = Math.round(Number(maxInp.value));
        if (!Number.isFinite(tPct) || tPct < 1) {
          resBox.className = 'att-target-result';
          resBox.textContent = 'Enter a target percentage between 35% and 100%.';
          return;
        }
        tPct = Math.min(100, Math.max(1, tPct));
        if (!Number.isFinite(nMax) || nMax <= 0) {
          resBox.className = 'att-target-result';
          resBox.textContent = 'Enter the total marks of your next test (for example, 20, 40, or 80).';
          return;
        }
        if (persist) {
          updateStuLocalProgress(stu.id, cur => {
            cur.targets[subName] = {targetPct: tPct, nextMax: nMax};
          });
        }

        const reqRaw = (tPct / 100) * (stObj.max + nMax) - stObj.obt;
        const req = Math.max(0, Math.ceil(reqRaw - 1e-9));
        resBox.replaceChildren();

        if (req <= 0) {
          resBox.className = 'att-target-result is-good';
          resBox.append(
            document.createTextNode('You are already above '),
            el('strong', '', tPct + '%'),
            document.createTextNode(' in ' + subName + ' (currently ' + stObj.avgPct + '%). Try raising your target to ' + Math.min(99, (stObj.avgPct || tPct) + 3) + '% to keep challenging yourself.')
          );
        } else if (req <= nMax) {
          const reqPct = Math.round((req / nMax) * 100);
          resBox.className = 'att-target-result' + (reqPct <= 85 ? ' is-good' : '');
          resBox.append(
            document.createTextNode('Aim for at least '),
            el('strong', '', req + ' / ' + nMax + ' (' + reqPct + '%)'),
            document.createTextNode(' on your next ' + subName + ' test to reach a ' + tPct + '% overall average.')
          );
        } else {
          const maxOneTestPct = ((stObj.obt + nMax) / (stObj.max + nMax) * 100).toFixed(1);
          const reqTwo = Math.ceil(((tPct / 100) * (stObj.max + 2 * nMax) - stObj.obt) / 2 - 1e-9);
          resBox.className = 'att-target-result';
          if (reqTwo <= nMax) {
            resBox.append(
              document.createTextNode('A full score (' + nMax + '/' + nMax + ') next test lifts your ' + subName + ' average to '),
              el('strong', '', maxOneTestPct + '%'),
              document.createTextNode('. Scoring '),
              el('strong', '', reqTwo + ' / ' + nMax),
              document.createTextNode(' in each of your next two tests will take you to ' + tPct + '%.')
            );
          } else {
            resBox.append(
              document.createTextNode('A full score (' + nMax + '/' + nMax + ') next test lifts your ' + subName + ' average from ' + stObj.avgPct + '% to '),
              el('strong', '', maxOneTestPct + '%'),
              document.createTextNode(' — build steady step-by-step milestones of +5% at a time.')
            );
          }
        }
      }

      selSub.addEventListener('change', () => {
        const vals = getDefaultsForSub(selSub.value);
        tgtInp.value = String(vals.targetPct);
        maxInp.value = String(vals.nextMax);
        recalcTarget(false);
      });
      minusBtn.addEventListener('click', () => {
        tgtInp.value = String(Math.max(35, (Number(tgtInp.value) || 60) - 5));
        recalcTarget(true);
      });
      plusBtn.addEventListener('click', () => {
        tgtInp.value = String(Math.min(100, (Number(tgtInp.value) || 60) + 5));
        recalcTarget(true);
      });
      tgtInp.addEventListener('input', () => recalcTarget(true));
      maxInp.addEventListener('input', () => recalcTarget(true));

      recalcTarget(false);
      body.append(grid, resBox);
      det.append(body);
      wrap.append(det);
    }

    mkCard.append(wrap);
  }

  function renderStudentStudyLibraryCard(container, cObj, stu, dailyOnly) {
    const cat = window.ASCEND_LEARNING_CATALOG;
    if (!cat || !stu) return;
    const boardKey = cat.detectBoardClassKey(cObj, stu);
    if (!boardKey || !cat.CATALOG[boardKey]) return;

    const grp = cat.CATALOG[boardKey];
    const isFoundation = Boolean(grp.isFoundation);
    const stuSubs = cat.extractStudentSubjects(cObj, stu, dailyOnly);
    let availSubs = stuSubs.length
      ? stuSubs
      : Object.keys(grp.subjects || {}).map(k => ({key: k, label: grp.subjects[k].title}));

    if (isFoundation) {
      // Expand general "Science" registration into both Physics and Chemistry so ICSE 7–9 students never lose either tab
      const expanded = [];
      const seenKeys = new Set();
      availSubs.forEach(s => {
        if (s.key === 'science') {
          ['physics', 'chemistry'].forEach(k => {
            if (grp.subjects && grp.subjects[k] && !seenKeys.has(k)) {
              seenKeys.add(k);
              expanded.push({key: k, label: grp.subjects[k].title});
            }
          });
        } else if (grp.subjects && grp.subjects[s.key] && !seenKeys.has(s.key)) {
          seenKeys.add(s.key);
          expanded.push({key: s.key, label: grp.subjects[s.key].title});
        }
      });
      availSubs = expanded.length
        ? expanded
        : Object.keys(grp.subjects || {}).map(k => ({key: k, label: grp.subjects[k].title}));
    }
    if (!availSubs.length) return;

    function subHasDownloads(subKey) {
      const se = grp.subjects && grp.subjects[subKey];
      if (!se) return false;
      return Boolean((Array.isArray(se.hubLinks) && se.hubLinks.length) || (Array.isArray(se.chapters) && se.chapters.length));
    }

    const anyDownloads = availSubs.some(s => subHasDownloads(s.key));
    const defaultSub = availSubs.find(s => subHasDownloads(s.key)) || availSubs[0];

    let activeSubKey = pLibSubByStu[stu.id] || defaultSub.key;
    if (!availSubs.some(s => s.key === activeSubKey)) {
      activeSubKey = defaultSub.key;
      pLibSubByStu[stu.id] = activeSubKey;
    }

    const activeItem = availSubs.find(s => s.key === activeSubKey) || defaultSub;
    const sEntry = (grp.subjects && grp.subjects[activeItem.key]) || null;
    const activeHasDownloads = subHasDownloads(activeItem.key);

    const card = el('div', 'att-card no-print');
    const head = el('div', 'att-row-between');
    head.style.marginBottom = '10px';
    const titleWrap = el('div', '');
    const h = el('h2', 'att-sec-title', isFoundation
      ? ('Core Basics: Maths, Physics & Chemistry \u00b7 ' + grp.label)
      : ((anyDownloads ? 'My Study Library \u00b7 ' : 'Exam Strategy & Study Support \u00b7 ') + grp.label));
    h.style.margin = '0';
    titleWrap.append(
      h,
      el('p', 'att-help-line', isFoundation
        ? 'Essential concepts, formulae, practice sheets, and quick quizzes focused on building clear fundamentals.'
        : (anyDownloads
            ? 'Chapter notes, syllabus guides, and practice papers matched to your enrolled subjects.'
            : 'Board exam answer-writing strategies and classroom study support for your enrolled subjects.'))
    );
    head.append(titleWrap);

    if (availSubs.length > 1) {
      const pills = el('div', 'att-pill-row');
      availSubs.forEach(s => {
        const b = el('button', 'att-filter-chip' + (s.key === activeSubKey ? ' is-active' : ''), s.label);
        b.type = 'button';
        b.addEventListener('click', () => {
          pLibSubByStu[stu.id] = s.key;
          pLibFilterByStu[stu.id] = '';
          renderStudentCompleteProfile(cObj, stu);
        });
        pills.append(b);
      });
      head.append(pills);
    }
    card.append(head);

    if (sEntry && Array.isArray(sEntry.hubLinks) && sEntry.hubLinks.length) {
      const hubRow = el('div', 'att-lib-hub-links');
      sEntry.hubLinks.forEach(hl => {
        const a = document.createElement('a');
        a.className = 'att-focus-btn' + (hl.primary ? ' is-primary' : '');
        a.href = hl.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = hl.label;
        hubRow.append(a);
      });
      card.append(hubRow);
    }

    const chapters = (sEntry && Array.isArray(sEntry.chapters)) ? sEntry.chapters : [];
    const isPrivateStudent = Boolean(portalData && portalData.scopedStudent);
    if (chapters.length > 0) {
      const listWrap = el('div', '');
      let curQuery = isFoundation ? '' : String(pLibFilterByStu[stu.id] || '');
      const progBar = (isPrivateStudent && !isFoundation) ? el('div', 'att-lib-progress-bar') : null;

      function updateChapterProgressHeader() {
        if (!progBar) return;
        const lp = loadStuLocalProgress(stu.id);
        let revCount = 0;
        let pracCount = 0;
        chapters.forEach(ch => {
          const ck = boardKey + ':' + activeItem.key + ':' + ch.num;
          const st = lp.chapterChecks && lp.chapterChecks[ck];
          if (st && st.rev) revCount++;
          if (st && st.prac) pracCount++;
        });
        progBar.replaceChildren(
          el('span', 'att-lib-progress-counts', pracCount + ' of ' + chapters.length + ' chapters practised on paper \u00b7 ' + revCount + ' revised'),
          el('span', 'att-rev-saved-tag', 'Saved on this device')
        );
      }

      if (progBar) {
        updateChapterProgressHeader();
        card.append(progBar);
      }

      if (!isFoundation && chapters.length > 5) {
        const searchInp = document.createElement('input');
        searchInp.type = 'search';
        searchInp.className = 'att-lib-search';
        searchInp.placeholder = 'Search ' + sEntry.title + ' chapters (e.g. ' + chapters[0].title + (chapters[3] ? (', ' + chapters[3].title) : '') + ')...';
        searchInp.value = curQuery;
        searchInp.addEventListener('input', () => {
          curQuery = searchInp.value;
          pLibFilterByStu[stu.id] = curQuery;
          renderChapterRows();
        });
        card.append(searchInp);
      }

      const rowsBox = el('div', 'att-lib-ch-list');
      const moreWrap = el('div', 'att-show-more-wrap');

      function renderChapterRows() {
        rowsBox.replaceChildren();
        moreWrap.replaceChildren();
        const localProg = isPrivateStudent ? loadStuLocalProgress(stu.id) : null;
        const q = curQuery.trim().toLowerCase();
        const filtered = !q
          ? chapters
          : chapters.filter(ch => {
              if (ch.title.toLowerCase().indexOf(q) !== -1 || ch.num.toLowerCase().indexOf(q) !== -1) return true;
              return (ch.keywords || []).some(k => k.toLowerCase().indexOf(q) !== -1);
            });

        if (!filtered.length) {
          rowsBox.append(el('div', 'att-empty', 'No matching chapter found for "' + curQuery.trim() + '".'));
          return;
        }

        const showAll = isFoundation || Boolean(q) || Boolean(pLibShowAllByStu[stu.id + ':' + activeSubKey]);
        const limit = 6;
        const visible = showAll ? filtered : filtered.slice(0, limit);

        visible.forEach(ch => {
          const r = el('div', 'att-lib-ch-row' + (ch.isPrimaryBasics ? ' is-primary-basics' : ''));
          const info = el('div', 'att-lib-ch-info');
          info.append(
            el('span', 'att-lib-ch-num', ch.num),
            el('span', 'att-lib-ch-title', ch.title)
          );

          const rightWrap = el('div', 'att-lib-ch-right');
          if (isPrivateStudent && !isFoundation) {
            const chKey = boardKey + ':' + activeItem.key + ':' + ch.num;
            const st = (localProg && localProg.chapterChecks && localProg.chapterChecks[chKey]) || {rev: false, prac: false};
            const checksBox = el('div', 'att-ch-checks');

            [
              {field: 'rev', label: 'Revised', title: 'Revised chapter notes and key formulas'},
              {field: 'prac', label: 'Practised', title: 'Solved practice questions with pen and paper'}
            ].forEach(item => {
              const lbl = el('label', 'att-ch-check' + (st[item.field] ? ' is-done' : ''));
              lbl.title = item.title;
              const cb = document.createElement('input');
              cb.type = 'checkbox';
              cb.checked = Boolean(st[item.field]);
              cb.addEventListener('change', () => {
                updateStuLocalProgress(stu.id, cur => {
                  const prev = cur.chapterChecks[chKey] || {rev: false, prac: false};
                  prev[item.field] = cb.checked;
                  cur.chapterChecks[chKey] = prev;
                });
                lbl.classList.toggle('is-done', cb.checked);
                updateChapterProgressHeader();
              });
              lbl.append(cb, el('span', '', item.label));
              checksBox.append(lbl);
            });
            rightWrap.append(checksBox);
          }

          const links = el('div', 'att-lib-ch-links');
          if (ch.notesUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link is-pri';
            a.href = ch.notesUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = ch.notesLabel || (ch.summaryUrl ? 'Notes' : 'Open PDF');
            links.append(a);
          }
          if (ch.summaryUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.summaryUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = 'Summary';
            links.append(a);
          }
          if (ch.practiceUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.practiceUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = ch.practiceLabel || 'Practice';
            links.append(a);
          }
          if (ch.keyUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.keyUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = 'Solved Key';
            links.append(a);
          }
          if (ch.quizUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.quizUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = 'Quiz';
            links.append(a);
          }
          if (ch.downloadUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.downloadUrl;
            a.setAttribute('download', '');
            a.textContent = 'Download PDF';
            links.append(a);
          } else if (ch.pdfUrl && ch.summaryUrl) {
            const a = document.createElement('a');
            a.className = 'att-lib-mini-link';
            a.href = ch.pdfUrl;
            a.setAttribute('download', '');
            a.textContent = 'PDF';
            links.append(a);
          }
          rightWrap.append(links);
          r.append(info, rightWrap);
          rowsBox.append(r);
        });

        if (!q && filtered.length > limit) {
          const btn = el('button', 'att-show-more-btn', showAll
            ? ('Show top ' + limit + ' chapters')
            : ('Show all ' + filtered.length + ' ' + sEntry.title + ' chapters'));
          btn.type = 'button';
          btn.addEventListener('click', () => {
            const k = stu.id + ':' + activeSubKey;
            pLibShowAllByStu[k] = !pLibShowAllByStu[k];
            renderChapterRows();
          });
          moreWrap.append(btn);
        }
      }

      renderChapterRows();
      listWrap.append(rowsBox, moreWrap);
      card.append(listWrap);
    }

    const tipText = (sEntry && sEntry.studyTip)
      || ('Keep a dedicated ' + activeItem.label + ' notebook for formulas, key definitions, and corrections from every class test.');
    if (!activeHasDownloads) {
      const classNote = el('p', 'att-help-line', 'Printed notes and practice sheets for ' + activeItem.label + ' are distributed directly in class.');
      classNote.style.marginTop = '8px';
      card.append(classNote);
    }
    const tipBox = el('div', 'att-lib-tip');
    tipBox.append(el('b', '', activeItem.label + (isFoundation ? ' Foundation Habit: ' : ' Exam Strategy: ')), document.createTextNode(tipText));
    card.append(tipBox);

    if (!activeHasDownloads && Boolean(portalData && portalData.scopedStudent)) {
      const reqRow = el('div', 'att-focus-actions');
      const reqBtn = el('button', 'att-focus-btn', 'Request Practice Questions / Ask Doubt \u2192');
      reqBtn.type = 'button';
      reqBtn.addEventListener('click', () => {
        prefillStudentAcademicHelp(cObj, stu, 'Hello Ascend teachers, could you share practice questions or revision guidance for ' + activeItem.label + '?');
      });
      reqRow.append(reqBtn);
      card.append(reqRow);
    }

    container.append(card);
  }

  function renderParentView() {
    if (!portalData) return;
    document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(b => {
      b.classList.toggle('is-active', b.dataset.tab === pTab);
    });

    const isPrivateStudent = Boolean(portalData.scopedStudent);
    const classes = activeClassesForTeaching();

    // STRICT PRIVATE STUDENT/PARENT VIEW: Clean single-page summary (zero batch dropdowns, zero redundant mode tabs!)
    if (isPrivateStudent) {
      $('attDataTabs').hidden = true;
      if ($('attBackBatchTopBtn')) $('attBackBatchTopBtn').hidden = true;
      if ($('attParentControlsCard')) $('attParentControlsCard').hidden = true;
      $('attTableCard').hidden = true;

      const myEntries = [];
      classes.forEach(c => {
        (c.students || []).forEach(s => myEntries.push({stu: s, cls: c}));
      });

      if (!myEntries.length) {
        setStudentMonogram('');
        if ($('attPrintReportTopBtn')) $('attPrintReportTopBtn').hidden = true;
        if ($('attScopedSiblingCard')) $('attScopedSiblingCard').hidden = true;
        $('attStudentProfileWrap').hidden = false;
        $('attStudentProfileWrap').replaceChildren(el('div', 'att-card', 'Your attendance and marks records will appear here once classes are scheduled.'));
        return;
      }

      if ($('attPrintReportTopBtn')) $('attPrintReportTopBtn').hidden = false;

      let chosen = myEntries.find(x => x.stu.id === pStudentId) || myEntries[0];
      pStudentId = chosen.stu.id;
      pClass = chosen.cls.name;

      setStudentMonogram(chosen.stu.name);
      $('attParentHeading').textContent = chosen.stu.name;
      $('attParentSubheading').textContent = [
        chosen.cls.name,
        chosen.stu.idNo ? ('ID: ' + chosen.stu.idNo) : '',
        chosen.stu.gradeLabel || ''
      ].filter(Boolean).join(' · ');

      const sibCard = $('attScopedSiblingCard');
      const sibPills = $('attScopedSiblingPills');
      if (sibCard && sibPills) {
        sibPills.replaceChildren();
        if (myEntries.length > 1) {
          sibCard.hidden = false;
          myEntries.forEach(entry => {
            const active = entry.stu.id === pStudentId;
            const b = el('button', 'att-pill' + (active ? ' is-active' : ''), entry.stu.name + ' (' + entry.cls.name + ')');
            b.type = 'button';
            b.addEventListener('click', () => {
              pStudentId = entry.stu.id;
              pClass = entry.cls.name;
              pProfileSub = '__ALL__';
              pOnlyAbsent = false;
              pShowAllDates = false;
              renderParentView();
            });
            sibPills.append(b);
          });
        } else {
          sibCard.hidden = true;
        }
      }

      $('attStudentProfileWrap').hidden = false;
      renderStudentCompleteProfile(chosen.cls, chosen.stu);
      return;
    }

    if ($('attScopedSiblingCard')) $('attScopedSiblingCard').hidden = true;
    if ($('attParentControlsCard')) $('attParentControlsCard').hidden = false;

    const clsSel = $('attParentClassSelect');
    const stuSel = $('attParentStudentSelect');
    const subjPills = $('attSubjectPills');
    clsSel.replaceChildren();
    stuSel.replaceChildren();
    subjPills.replaceChildren();

    if (!classes.length) {
      setStudentMonogram('');
      $('attDataTabs').hidden = false;
      if ($('attBackBatchTopBtn')) $('attBackBatchTopBtn').hidden = true;
      if ($('attPrintReportTopBtn')) $('attPrintReportTopBtn').hidden = true;
      $('attParentHeading').textContent = 'Student Attendance';
      $('attParentSubheading').textContent = 'Track subject-wise summary and date-wise daily attendance records.';
      clsSel.append(new Option('No batches enrolled yet', ''));
      stuSel.append(new Option('—', ''));
      $('attStudentProfileWrap').hidden = true;
      if ($('attBatchFacultyStrip')) $('attBatchFacultyStrip').hidden = true;
      $('attTableCard').hidden = false;
      $('attTableWrap').replaceChildren(el('div', 'att-empty', 'Attendance and marks records will appear here once student batches are enrolled.'));
      return;
    }

    if (!classes.some(c => c.name === pClass)) pClass = classes[0].name;
    classes.forEach(c => {
      clsSel.append(new Option(c.name + ' (' + c.students.length + ')', c.name, c.name === pClass, c.name === pClass));
    });

    const cObj = classes.find(c => c.name === pClass);
    if (pStudentId && !cObj.students.some(s => s.id === pStudentId)) pStudentId = '';

    stuSel.append(new Option('All Students in Batch (' + cObj.students.length + ')', '', pStudentId === '', pStudentId === ''));
    cObj.students.forEach((stu, idx) => {
      const label = String(idx + 1).padStart(2, '0') + '. ' + stu.name;
      stuSel.append(new Option(label, stu.id, stu.id === pStudentId, stu.id === pStudentId));
    });

    const filterGrid = document.querySelector('.att-parent-filter-grid');
    const isSingle = Boolean(pStudentId);
    $('attParentSearchWrap').hidden = isSingle;
    if (filterGrid) filterGrid.classList.toggle('is-single-student', isSingle);

    if (isSingle) {
      const stu = cObj.students.find(s => s.id === pStudentId);
      setStudentMonogram(stu ? stu.name : '');
      $('attDataTabs').hidden = true;
      if ($('attBackBatchTopBtn')) $('attBackBatchTopBtn').hidden = false;
      if ($('attPrintReportTopBtn')) $('attPrintReportTopBtn').hidden = false;
      $('attParentHeading').textContent = stu ? stu.name : 'Student Report';
      $('attParentSubheading').textContent = [cObj.name, (stu && stu.idNo) ? ('ID: ' + stu.idNo) : ''].filter(Boolean).join(' · ');
      $('attTableCard').hidden = true;
      $('attStudentProfileWrap').hidden = false;
      renderStudentCompleteProfile(cObj, stu);
      return;
    }

    setStudentMonogram('');
    $('attDataTabs').hidden = false;
    if ($('attBackBatchTopBtn')) $('attBackBatchTopBtn').hidden = true;
    if ($('attPrintReportTopBtn')) $('attPrintReportTopBtn').hidden = true;
    $('attParentHeading').textContent = pTab === 'marks' ? 'Subject-Wise Test Marks' : 'Student Attendance';
    $('attParentSubheading').textContent = pTab === 'marks'
      ? 'Track subject-wise test scores and remarks across the batch or for an individual student.'
      : 'Track subject-wise summary and date-wise daily attendance records.';

    $('attStudentProfileWrap').hidden = true;
    $('attTableCard').hidden = false;

    const dailyOnly = isDailyOnlyBatch(cObj);
    if ($('attSubjectBar')) $('attSubjectBar').hidden = dailyOnly;

    if (dailyOnly) {
      pSubject = cObj.subjects[0] || DAILY_ATT_SUBJECT;
      if ($('attBatchFacultyStrip')) $('attBatchFacultyStrip').hidden = true;
      renderParentTable();
      return;
    }

    const allLabel = 'Subject-Wise Summary';
    const allPill = el('button', 'att-pill is-sub' + (pSubject === '__ALL__' ? ' is-active' : ''), allLabel);
    allPill.type = 'button';
    allPill.addEventListener('click', () => { pSubject = '__ALL__'; renderParentView(); });
    subjPills.append(allPill);

    cObj.subjects.forEach(sub => {
      const b = el('button', 'att-pill is-sub' + (pSubject === sub ? ' is-active' : ''), sub);
      b.type = 'button';
      b.addEventListener('click', () => { pSubject = sub; rememberSelection(pClass, sub); renderParentView(); });
      subjPills.append(b);
    });

    renderFacultyStrip($('attBatchFacultyStrip'), cObj, pSubject, false);
    renderParentTable();
  }

  // -------------------------------------------------------------------------
  // A. Individual Student Clean Single-Page Summary + Marks + Log + Feedback
  // -------------------------------------------------------------------------
  function renderStudentCompleteProfile(cObj, stu) {
    const container = $('attStudentProfileWrap');
    container.replaceChildren();
    if (!stu) return;

    const dailyOnly = isDailyOnlyBatch(cObj);
    const stuSubjects = cObj.subjects.filter(sub => stu.subjects.indexOf(sub) !== -1);
    const batchRecords = Array.isArray(stu._personalRecords)
      ? stu._personalRecords.slice()
      : (portalData.records || []).filter(r => r.className === cObj.name && stu.subjects.indexOf(r.subject) !== -1);

    let totalHeld = 0;
    let totalPres = 0;
    const subStats = stuSubjects.map(sub => {
      const recs = batchRecords.filter(r => r.subject === sub);
      let pres = 0;
      recs.forEach(r => { if (r.absentIds.indexOf(stu.id) === -1) pres++; });
      totalHeld += recs.length;
      totalPres += pres;
      const pct = recs.length ? Math.round((pres / recs.length) * 100) : null;
      return {subject: sub, held: recs.length, present: pres, absent: recs.length - pres, pct: pct};
    });
    const totalAbs = totalHeld - totalPres;

    const stuMarks = (portalData.marks || [])
      .filter(m => m.className === cObj.name && m.studentId === stu.id)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(a.subject || '').localeCompare(String(b.subject || '')));

    let mkObt = 0, mkMax = 0;
    stuMarks.forEach(m => {
      const p = parseNumericScore(m.score, m.maxMarks);
      if (p && !p.absent && !p.textOnly) { mkObt += p.score; mkMax += p.max; }
    });
    const mkAvgPct = mkMax > 0 ? Math.round((mkObt / mkMax) * 100) : null;
    const overallPct = totalHeld > 0 ? Math.round((totalPres / totalHeld) * 100) : null;

    // 1. Sleek 3-Column Summary Strip (Zero Redundant Stat Boxes!)
    const strip = el('div', 'att-summary-strip');

    const c1 = el('div', 'att-summary-cell');
    const attValCls = overallPct === null ? 'att-summary-val' : (overallPct >= 75 ? 'att-summary-val is-good' : (overallPct < 60 ? 'att-summary-val is-low' : 'att-summary-val'));
    c1.append(
      el('span', 'att-summary-label', 'Attendance'),
      el('strong', attValCls, overallPct !== null ? (overallPct + '%') : '—'),
      el('span', 'att-summary-sub', totalHeld
        ? (totalPres + ' Present · ' + totalAbs + ' Absent (' + totalHeld + (dailyOnly ? (totalHeld === 1 ? ' day)' : ' days)') : (totalHeld === 1 ? ' class)' : ' classes)')))
        : 'No classes recorded yet')
    );

    const c2 = el('div', 'att-summary-cell');
    c2.append(
      el('span', 'att-summary-label', 'Test Performance'),
      el('strong', 'att-summary-val', mkAvgPct !== null ? (mkAvgPct + '%') : (stuMarks.length ? String(stuMarks.length) : '—')),
      el('span', 'att-summary-sub', stuMarks.length
        ? (stuMarks.length + (stuMarks.length === 1 ? ' test graded' : ' tests graded') + (mkMax > 0 ? (' · ' + mkObt + '/' + mkMax + ' total') : ''))
        : 'No tests posted yet')
    );

    const c3 = el('div', 'att-summary-cell');
    const subjTitle = dailyOnly
      ? (stu.gradeLabel || '1-to-1 Tuition')
      : (stuSubjects.length + (stuSubjects.length === 1 ? ' Enrolled Subject' : ' Enrolled Subjects'));
    let subjDetail = dailyOnly
      ? (stu.optedSubjects || 'Daily Attendance')
      : stuSubjects.join(', ');
    if (Array.isArray(stu.studentTeachers) && stu.studentTeachers.length > 0) {
      const facNames = stu.studentTeachers.map(st => {
        const tObj = getTeachers().find(x => x.id === st.teacherId);
        return normalizeHonorific(tObj ? tObj.name : (st.teacherName || ''));
      }).filter(Boolean);
      if (facNames.length) subjDetail += ' · ' + facNames.join(', ');
    }
    c3.append(
      el('span', 'att-summary-label', dailyOnly ? 'Programme & Details' : 'Student & Subjects'),
      el('strong', 'att-summary-val is-text', subjTitle),
      el('span', 'att-summary-sub', subjDetail)
    );

    strip.append(c1, c2, c3);
    container.append(strip);

    const isFoundationMode = isFoundationStudentProfile(cObj, stu);

    // 1B. Personalized Weekly Focus Card (Board/Senior classes only — omitted in Clean Foundation Mode for ICSE 7–9!)
    if (!isFoundationMode) {
      try {
        renderStudentWeeklyFocusCard(container, cObj, stu, dailyOnly, stuSubjects, batchRecords, stuMarks);
      } catch (e) {}
    }

    // 2. Clean Flat Subject-Wise Attendance Rows (omitted for 1-to-1 daily-only)
    if (!dailyOnly) {
      const subCard = el('div', 'att-card att-print-keep');
      const subHead = el('div', 'att-row-between');
      subHead.style.marginBottom = '10px';
      const sTitle = el('h2', 'att-sec-title', 'Subject Attendance');
      sTitle.style.margin = '0';
      subHead.append(sTitle);
      if (pProfileSub !== '__ALL__') {
        const clrBtn = el('button', 'att-link-btn no-print', 'Show all subjects');
        clrBtn.type = 'button';
        clrBtn.addEventListener('click', () => {
          pProfileSub = '__ALL__';
          renderStudentCompleteProfile(cObj, stu);
        });
        subHead.append(clrBtn);
      }
      subCard.append(subHead);

      const subList = el('div', 'att-subj-list');
      subStats.forEach(st => {
        const row = el('div', 'att-subj-row' + (pProfileSub === st.subject ? ' is-selected' : ''));
        const mainCol = el('div', 'att-subj-row-main');
        mainCol.append(el('b', '', st.subject));
        const matchedTeachers = teachersForClassSubject(cObj, st.subject);
        if (matchedTeachers.length) {
          mainCol.append(el('span', '', matchedTeachers.map(m => formatTeacherLabel(m.teacher)).join(' · ')));
        }

        const barCol = el('div', 'att-subj-row-bar');
        barCol.append(el('span', 'att-subj-row-counts', st.held
          ? (st.present + ' of ' + st.held + ' classes attended' + (st.absent ? (' · ' + st.absent + ' absent') : ''))
          : 'No classes recorded yet'));
        const track = el('div', 'att-prog-track');
        const fill = el('div', 'att-prog-fill' + (st.pct !== null && st.pct < 65 ? ' low' : (st.pct !== null && st.pct < 80 ? ' mid' : '')));
        fill.style.width = (st.pct !== null ? st.pct : 0) + '%';
        track.append(fill);
        barCol.append(track);

        const pctCol = el('div', 'att-subj-row-pct');
        pctCol.append(makePctBadge(st.present, st.held));

        row.append(mainCol, barCol, pctCol);
        row.addEventListener('click', () => {
          pProfileSub = pProfileSub === st.subject ? '__ALL__' : st.subject;
          renderStudentCompleteProfile(cObj, stu);
        });
        subList.append(row);
      });
      subCard.append(subList);
      container.append(subCard);
    }

    // 3. Unified Flat Test Marks Card (Visible Right Near the Top — No 4-Page Scroll!)
    renderStudentFlatMarksCard(container, cObj, stu, dailyOnly, stuMarks);

    // In Clean Foundation Mode (ICSE Classes 7, 8 & 9), surface Basics Rhythm Challenge + Core Basics right below Marks for immediate uncluttered engagement!
    if (isFoundationMode) {
      if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.mount === 'function') {
        try {
          window.ASCEND_BASICS_ARENA.mount(container, {
            studentId: stu.id,
            isPrivateStudent: Boolean(portalData && portalData.scopedStudent),
            loadProgress: loadStuLocalProgress,
            updateProgress: updateStuLocalProgress,
            getTodayIso: currentTodayIso,
            todayIso: currentTodayIso()
          });
        } catch (e) {}
      }
      try {
        renderStudentStudyLibraryCard(container, cObj, stu, dailyOnly);
      } catch (e) {}
    } else if (window.ASCEND_BASICS_ARENA && typeof window.ASCEND_BASICS_ARENA.unmountAll === 'function') {
      window.ASCEND_BASICS_ARENA.unmountAll();
    }

    // 4. Compact Filterable Attendance Log (Recent 8 by Default on Screen + "Absent Only" Filter!)
    const dateCard = el('div', 'att-card');
    const dateTop = el('div', 'att-row-between');
    dateTop.style.marginBottom = '12px';
    const dTitle = el('h2', 'att-sec-title', 'Attendance Log');
    dTitle.style.margin = '0';
    dateTop.append(dTitle);

    const dPills = el('div', 'att-pill-row no-print');
    const allChip = el('button', 'att-filter-chip' + (!pOnlyAbsent && pProfileSub === '__ALL__' ? ' is-active' : ''), 'All (' + batchRecords.length + ')');
    allChip.type = 'button';
    allChip.addEventListener('click', () => {
      pOnlyAbsent = false;
      pProfileSub = '__ALL__';
      renderStudentCompleteProfile(cObj, stu);
    });
    dPills.append(allChip);

    if (totalAbs > 0) {
      const absChip = el('button', 'att-filter-chip' + (pOnlyAbsent ? ' is-active' : ''), 'Absent Only (' + totalAbs + ')');
      absChip.type = 'button';
      absChip.addEventListener('click', () => {
        pOnlyAbsent = !pOnlyAbsent;
        renderStudentCompleteProfile(cObj, stu);
      });
      dPills.append(absChip);
    }

    if (!dailyOnly && stuSubjects.length > 1) {
      stuSubjects.forEach(sub => {
        const ch = el('button', 'att-filter-chip' + (!pOnlyAbsent && pProfileSub === sub ? ' is-active' : ''), sub);
        ch.type = 'button';
        ch.addEventListener('click', () => {
          pOnlyAbsent = false;
          pProfileSub = pProfileSub === sub ? '__ALL__' : sub;
          renderStudentCompleteProfile(cObj, stu);
        });
        dPills.append(ch);
      });
    }
    dateTop.append(dPills);
    dateCard.append(dateTop);

    const filteredRecs = batchRecords
      .filter(r => {
        if (!dailyOnly && pProfileSub !== '__ALL__' && r.subject !== pProfileSub) return false;
        if (pOnlyAbsent && r.absentIds.indexOf(stu.id) === -1) return false;
        return true;
      })
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject));

    if (!filteredRecs.length) {
      dateCard.append(el('div', 'att-empty', pOnlyAbsent
        ? 'Zero absences in this view.'
        : ('No attendance records yet' + (!dailyOnly && pProfileSub !== '__ALL__' ? (' for ' + pProfileSub) : '') + '.')));
    } else {
      const FOLD_LIMIT = 8;
      const shouldFold = !pShowAllDates && !pOnlyAbsent && filteredRecs.length > FOLD_LIMIT;
      const tWrap = el('div', 'att-table-wrap');
      const tbl = el('table', 'att-table');
      const thead = el('thead');
      const hr = el('tr');
      if (dailyOnly) {
        hr.append(
          el('th', 'col-left', 'Date'),
          el('th', '', 'Status'),
          el('th', 'col-left', 'Teacher / Topic')
        );
      } else {
        hr.append(
          el('th', 'col-left', 'Date'),
          el('th', 'col-left', 'Subject'),
          el('th', '', 'Status'),
          el('th', 'col-left', 'Teacher / Topic')
        );
      }
      thead.append(hr);
      const tbody = el('tbody');
      filteredRecs.forEach((r, idx) => {
        const isAbs = r.absentIds.indexOf(stu.id) !== -1;
        const tr = el('tr', shouldFold && idx >= FOLD_LIMIT ? 'att-folded-row' : '');
        const dtTd = el('td', 'col-left');
        dtTd.style.whiteSpace = 'nowrap';
        dtTd.textContent = humanDate(r.date);
        const stTd = el('td');
        stTd.append(el('span', 'att-status-word ' + (isAbs ? 'a' : 'p'), isAbs ? 'Absent' : 'Present'));
        const cleanNote = r.note ? normalizeHonorific(r.note) : '—';
        const noteTd = el('td', 'col-left', cleanNote);
        if (isAbs) {
          try {
            const missRes = resolveMissedLessonResource(cObj, stu, dailyOnly, r);
            if (missRes && (missRes.url || missRes.revKey)) {
              const localProg = loadStuLocalProgress(stu.id);
              const isRev = Boolean(localProg.revised && localProg.revised[missRes.revKey] && localProg.revised[missRes.revKey].done);
              const wrapSpan = el('span', 'att-catchup-inline no-print');
              if (missRes.url) {
                const a = document.createElement('a');
                a.className = 'att-catchup-link';
                a.href = missRes.url;
                a.target = '_blank';
                a.rel = 'noopener';
                a.textContent = 'Catch up \u2192';
                wrapSpan.append(a);
              }
              if (isRev) {
                wrapSpan.append(el('span', 'att-revised-mini', '\u2713 Revised'));
              }
              if (wrapSpan.childNodes.length) noteTd.append(wrapSpan);
            }
          } catch (e) {}
        }
        if (dailyOnly) {
          tr.append(dtTd, stTd, noteTd);
        } else {
          tr.append(
            dtTd,
            el('td', 'col-left', r.subject),
            stTd,
            noteTd
          );
        }
        tbody.append(tr);
      });
      tbl.append(thead, tbody);
      tWrap.append(tbl);
      dateCard.append(tWrap);

      if (!pOnlyAbsent && filteredRecs.length > FOLD_LIMIT) {
        const moreWrap = el('div', 'att-show-more-wrap no-print');
        const moreBtn = el('button', 'att-show-more-btn', pShowAllDates
          ? ('Show recent ' + FOLD_LIMIT + ' classes')
          : ('Show all ' + filteredRecs.length + ' classes'));
        moreBtn.type = 'button';
        moreBtn.addEventListener('click', () => {
          pShowAllDates = !pShowAllDates;
          renderStudentCompleteProfile(cObj, stu);
        });
        moreWrap.append(moreBtn);
        dateCard.append(moreWrap);
      }
    }
    container.append(dateCard);

    // 4B. Personalized My Study Library Card (Board/Senior classes stay below Attendance Log; Foundation rendered above)
    if (!isFoundationMode) {
      try {
        renderStudentStudyLibraryCard(container, cObj, stu, dailyOnly);
      } catch (e) {}
    }

    // 5. Simple & Creative Parent / Student Feedback & Note Card (Screen Only — Hidden on Print!)
    renderStudentFeedbackCard(container, cObj, stu);
  }

  function renderStudentFlatMarksCard(container, cObj, stu, dailyOnly, stuMarks) {
    const mkCard = el('div', 'att-card att-print-keep' + (!stuMarks.length ? ' no-print' : ''));
    const headRow = el('div', 'att-row-between');
    headRow.style.marginBottom = stuMarks.length ? '12px' : '6px';
    const title = el('h2', 'att-sec-title', 'Test Marks');
    title.style.margin = '0';
    headRow.append(title);
    if (stuMarks.length) {
      headRow.append(el('span', 'att-help-line', stuMarks.length + (stuMarks.length === 1 ? ' test posted' : ' tests posted')));
    }
    mkCard.append(headRow);

    if (!stuMarks.length) {
      mkCard.append(el('p', 'att-help-line', 'Test scores, progress trends, and teacher remarks will appear here once tests are graded.'));
      container.append(mkCard);
      return;
    }

    try {
      const stuSubsForAnalytics = cObj.subjects.filter(sub => stu.subjects.indexOf(sub) !== -1);
      renderStudentMarksAnalyticsBlock(mkCard, cObj, stu, dailyOnly, stuSubsForAnalytics, stuMarks);
    } catch (e) {}

    const allTeachers = getTeachers();
    const tWrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const hasDailyRealSub = dailyOnly && stuMarks.some(m => m._displaySubject || (m.subject && !isDailyOnlySubjectName(m.subject)));
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-left', 'Test'),
      el('th', 'col-left', dailyOnly ? (hasDailyRealSub ? 'Subject / Tutor' : 'Faculty') : 'Subject'),
      el('th', 'col-left', 'Date'),
      el('th', '', 'Marks'),
      el('th', 'col-left', 'Remarks')
    );
    thead.append(hr);

    const tbody = el('tbody');
    stuMarks.forEach(m => {
      const tr = el('tr');
      const testTd = el('td', 'col-left');
      testTd.append(el('strong', '', m.testName || 'Test'));

      let subOrFaculty = m.subject || '—';
      if (dailyOnly) {
        const tObj = m.teacherId ? allTeachers.find(t => t.id === m.teacherId) : null;
        const realSub = m._displaySubject || ((m.subject && !isDailyOnlySubjectName(m.subject)) ? m.subject : '');
        const facName = tObj ? normalizeHonorific(tObj.name) : '';
        subOrFaculty = [realSub, facName].filter(Boolean).join(' \u00b7 ') || '1-to-1 Tuition';
      }

      const dtTd = el('td', 'col-left');
      dtTd.style.whiteSpace = 'nowrap';
      dtTd.textContent = m.date ? humanDate(m.date) : '—';

      const scoreTd = el('td');
      scoreTd.append(makeMarksBadge(m.score, m.maxMarks));

      tr.append(
        testTd,
        el('td', 'col-left', subOrFaculty),
        dtTd,
        scoreTd,
        el('td', 'col-left', m.remarks || '—')
      );
      tbody.append(tr);
    });

    tbl.append(thead, tbody);
    tWrap.append(tbl);
    mkCard.append(tWrap);
    container.append(mkCard);
  }

  function renderStudentFeedbackCard(container, cObj, stu) {
    const card = el('div', 'att-card att-feedback-card no-print');
    const top = el('div', 'att-fb-top');
    const titleWrap = el('div');
    const h = el('h2', 'att-sec-title', 'Send Feedback or a Note');
    h.style.margin = '0';
    titleWrap.append(
      h,
      el('p', 'att-help-line', 'Have a question, absence note, or feedback for Ascend? Send it directly below.')
    );

    const senderBox = el('div', 'att-fb-sender-toggle');
    ['Parent', 'Student'].forEach(roleLabel => {
      const b = el('button', 'att-fb-sender-btn' + (pFbSender === roleLabel ? ' is-active' : ''), 'From ' + roleLabel);
      b.type = 'button';
      b.addEventListener('click', () => {
        pFbSender = roleLabel;
        renderStudentCompleteProfile(cObj, stu);
      });
      senderBox.append(b);
    });
    top.append(titleWrap, senderBox);
    card.append(top);

    const topics = [
      {label: 'Feedback', placeholder: 'Share your feedback or suggestion with Ascend...'},
      {label: 'Academic Help', placeholder: 'Topic / Question:\nWhat I tried on paper:\nStep where I got stuck:'},
      {label: 'Absence / Leave Note', placeholder: 'Mention the date(s) and reason for absence...'},
      {label: 'Appreciation', placeholder: 'Write an encouraging note for our teachers...'}
    ];

    const cloudFeedback = hasCloudFeedbackSupport();
    const penTip = el('p', 'att-fb-pen-tip', cloudFeedback
      ? 'Pen-first tip: Mention the step you tried on paper. To attach a photo of your notebook working, tap “Or send on WhatsApp →” below.'
      : 'Pen-first tip: Mention the step you tried on paper — you can attach a photo of your notebook working directly in WhatsApp.');
    penTip.hidden = pFbCategory !== 'Academic Help';

    const topicsRow = el('div', 'att-fb-topics');
    topics.forEach(tp => {
      const chip = el('button', 'att-fb-chip' + (pFbCategory === tp.label ? ' is-active' : ''), tp.label);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        pFbCategory = tp.label;
        ta.placeholder = tp.placeholder;
        penTip.hidden = pFbCategory !== 'Academic Help';
        topicsRow.querySelectorAll('.att-fb-chip').forEach(c => c.classList.toggle('is-active', c.textContent === tp.label));
        updateSecondaryHref();
      });
      topicsRow.append(chip);
    });
    card.append(topicsRow);

    const activeTopic = topics.find(t => t.label === pFbCategory) || topics[0];
    const form = el('form', '');
    const ta = document.createElement('textarea');
    ta.className = 'att-fb-textarea';
    ta.id = 'attStudentFeedbackInput';
    ta.maxLength = 600;
    ta.placeholder = activeTopic.placeholder;
    ta.value = getStudentFbDraft(stu.id);
    ta.addEventListener('input', () => {
      setStudentFbDraft(stu.id, ta.value);
      updateSecondaryHref();
    });

    const alertBox = el('div', '');
    alertBox.id = 'attStudentFeedbackAlert';
    alertBox.hidden = true;
    alertBox.style.marginTop = '12px';

    const actions = el('div', 'att-fb-actions');
    const secondaryLink = document.createElement('a');
    secondaryLink.className = 'att-link-btn';
    secondaryLink.id = 'attFeedbackWhatsappLink';
    secondaryLink.target = '_blank';
    secondaryLink.rel = 'noopener';

    function buildFeedbackWaUrl(customMsg) {
      const bodyText = (customMsg !== undefined ? customMsg : getStudentFbDraft(stu.id)).trim();
      const textLines = [
        '*My Ascend Portal — ' + pFbCategory + '*',
        'Student: ' + stu.name + (stu.idNo ? (' (' + stu.idNo + ')') : ''),
        'Batch: ' + cObj.name,
        'From: ' + pFbSender,
        bodyText ? ('\n' + bodyText) : ''
      ].filter(Boolean);
      return 'https://wa.me/917797898999?text=' + encodeURIComponent(textLines.join('\n'));
    }

    function buildFeedbackMailUrl(customMsg) {
      const bodyText = (customMsg !== undefined ? customMsg : getStudentFbDraft(stu.id)).trim();
      const subj = 'My Ascend ' + pFbCategory + ' — ' + stu.name + (stu.idNo ? (' (' + stu.idNo + ')') : '');
      const bodyLines = [
        'Student: ' + stu.name + (stu.idNo ? (' (' + stu.idNo + ')') : ''),
        'Batch: ' + cObj.name,
        'From: ' + pFbSender,
        'Topic: ' + pFbCategory,
        '',
        bodyText
      ];
      return 'mailto:ascendgangtok@gmail.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(bodyLines.join('\n'));
    }

    function updateSecondaryHref() {
      if (cloudFeedback) {
        secondaryLink.textContent = 'Or send on WhatsApp \u2192';
        secondaryLink.href = buildFeedbackWaUrl();
      } else {
        secondaryLink.textContent = 'Or send by Email \u2192';
        secondaryLink.href = buildFeedbackMailUrl();
        secondaryLink.removeAttribute('target');
      }
    }
    updateSecondaryHref();

    const submitBtn = el('button', 'btn btn-primary att-compact-btn', cloudFeedback ? 'Send Message' : 'Send on WhatsApp');
    submitBtn.type = 'submit';
    submitBtn.id = 'attStudentFeedbackSubmit';
    actions.append(secondaryLink, submitBtn);

    form.append(ta, penTip, actions, alertBox);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (busy) return;
      const msg = ta.value.trim();
      if (msg.length < 2) {
        showAlert(alertBox, 'error', 'Please write a short message first.');
        ta.focus();
        return;
      }

      // Direct zero-Code.gs-edit WhatsApp delivery when running on live Code.gs v7!
      if (!cloudFeedback) {
        const waUrl = buildFeedbackWaUrl(msg);
        saveLocalStudentNote(stu.id, {
          studentId: stu.id,
          category: pFbCategory,
          senderRole: pFbSender,
          message: msg,
          date: currentTodayIso(),
          createdAt: humanDate(currentTodayIso())
        });
        window.open(waUrl, '_blank', 'noopener');
        setStudentFbDraft(stu.id, '');
        renderStudentCompleteProfile(cObj, stu);
        const freshAlert = $('attStudentFeedbackAlert');
        if (freshAlert) showAlert(freshAlert, 'ok', 'Opened WhatsApp with your note pre-filled for Ascend Office.');
        return;
      }

      busy = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      showAlert(alertBox, '', '');

      let storedTok = activeDeviceToken;
      if (!storedTok) {
        try { storedTok = localStorage.getItem(STORAGE_STUDENT_DEVICE) || ''; } catch (e) {}
      }

      const payload = {
        action: 'submit_feedback',
        studentId: stu.id,
        category: pFbCategory,
        senderRole: pFbSender,
        message: msg
      };
      if (storedTok) {
        payload.deviceToken = storedTok;
      } else if (activeStudentSessionCreds && activeStudentSessionCreds.phone) {
        payload.phone = activeStudentSessionCreds.phone;
        payload.pin = activeStudentSessionCreds.pin;
      } else if (activeCode) {
        payload.code = activeCode;
      }

      const res = await apiPost(payload);
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Message';

      if (!res || !res.ok) {
        showAlert(alertBox, 'error', (res && res.message) || 'Could not send message. You can also tap "Or send on WhatsApp".');
        return;
      }

      setStudentFbDraft(stu.id, '');
      applyPortalData(res, false);
      const freshAlert = $('attStudentFeedbackAlert');
      if (freshAlert) showAlert(freshAlert, 'ok', res.notice || 'Thank you! Your message has been sent to Ascend.');
    });

    card.append(form);

    // Show this student's own sent messages (cloud or local device history)
    const cloudNotes = ((portalData && portalData.feedbacks) || []).filter(f => f.studentId === stu.id);
    const myFeedbacks = cloudNotes.length ? cloudNotes : loadLocalStudentNotes(stu.id);
    if (myFeedbacks.length) {
      const hist = el('div', 'att-fb-history');
      hist.append(el('p', 'att-fb-history-title', 'Your Recent Messages (' + myFeedbacks.length + ')'));
      myFeedbacks.slice(0, 6).forEach(f => {
        const box = el('div', 'att-fb-item');
        const head = el('div', 'att-fb-item-head');
        const left = el('div', '');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '8px';
        left.append(
          el('span', 'att-fb-cat-tag', f.category || 'Feedback'),
          el('span', '', 'From ' + (f.senderRole || 'Parent'))
        );
        head.append(left, el('span', '', f.createdAt || (f.date ? humanDate(f.date) : '')));
        box.append(head, el('p', 'att-fb-msg', f.message || ''));
        if (f.reply) {
          const rep = el('div', 'att-fb-reply');
          rep.append(
            el('b', '', 'Reply from Ascend' + (f.repliedAt ? (' · ' + f.repliedAt) : '')),
            document.createTextNode(f.reply)
          );
          box.append(rep);
        }
        hist.append(box);
      });
      card.append(hist);
    }

    container.append(card);
  }

  // -------------------------------------------------------------------------
  // B. Batch-Wide Subject-Wise & Date-Wise Tables
  // -------------------------------------------------------------------------
  function formatUnifiedOneToOneTeachersSummary(stu) {
    const list = Array.isArray(stu && stu.studentTeachers) ? stu.studentTeachers : [];
    const allTeachers = getTeachers();
    if (!list.length) return stu && stu.optedSubjects ? stu.optedSubjects : '';
    return list.map(st => {
      const tObj = allTeachers.find(t => t.id === st.teacherId);
      const nm = normalizeHonorific((tObj && tObj.name) || st.teacherName || 'Faculty');
      return st.subjects ? (nm + ' (' + st.subjects + ')') : nm;
    }).join(' \u00b7 ');
  }

  function buildUnifiedOneToOneNameCell(stu) {
    const td = el('td', 'col-name');
    const topLine = el('div', 'att-1to1-name-top');
    topLine.append(makeStudentNameButton(stu));
    if (stu.idNo) topLine.append(el('span', 'att-grade-tag', stu.idNo));
    if (stu.gradeLabel) topLine.append(el('span', 'att-grade-tag', stu.gradeLabel));
    td.append(topLine);
    const tSummary = formatUnifiedOneToOneTeachersSummary(stu);
    if (tSummary) {
      td.append(el('div', 'att-1to1-tchr-line', tSummary));
    }
    return td;
  }

  function computeStudentOverallMarksStats(className, stuId) {
    const list = ((portalData && portalData.marks) || [])
      .filter(m => m.className === className && m.studentId === stuId)
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    let obt = 0, max = 0;
    list.forEach(m => {
      const p = parseNumericScore(m.score, m.maxMarks);
      if (p && !p.absent && !p.textOnly) {
        obt += p.score;
        max += p.max;
      }
    });
    return {list, obt, max, count: list.length};
  }

  function renderUnifiedOneToOneAttendanceFrame(cObj, wrap, titleBox) {
    const students = (cObj.students || []).filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);
    if (!students.length) {
      wrap.append(el('div', 'att-empty', 'No matching student found.'));
      return;
    }

    const allDatesSet = new Set();
    const recMapByStu = new Map();
    students.forEach(stu => {
      const dMap = new Map();
      (stu._personalRecords || []).forEach(r => {
        allDatesSet.add(r.date);
        if (!dMap.has(r.date)) {
          dMap.set(r.date, {recs: [], anyAbs: false, notes: []});
        }
        const bucket = dMap.get(r.date);
        const isAbs = (r.absentIds || []).indexOf(stu.id) !== -1;
        bucket.recs.push(r);
        if (isAbs) bucket.anyAbs = true;
        if (r.note && bucket.notes.indexOf(r.note) === -1) bucket.notes.push(r.note);
      });
      recMapByStu.set(stu.id, dMap);
    });
    const sortedDates = Array.from(allDatesSet).sort((a, b) => b.localeCompare(a));

    titleBox.append(
      el('strong', '', cObj.name + ' \u00b7 Single-Frame Attendance & Performance'),
      el('span', '', '  \u00b7 ' + students.length + (students.length === 1 ? ' student' : ' students') + ' (tap any student for full report)')
    );

    const table = el('table', 'att-table att-1to1-frame-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student & Assigned Faculty'),
      el('th', 'col-sum', 'Attendance'),
      el('th', 'col-sum', 'Test Avg')
    );
    sortedDates.forEach(iso => {
      const th = el('th');
      const parts = shortDateParts(iso);
      const box = el('div', 'att-date-head');
      box.append(el('b', '', parts.dayMonth), el('small', '', parts.weekday));
      th.append(box);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    students.forEach((stu, idx) => {
      const tr = el('tr');
      const dMap = recMapByStu.get(stu.id) || new Map();
      const pRecs = stu._personalRecords || [];
      const held = pRecs.length;
      let pres = 0;
      pRecs.forEach(r => { if ((r.absentIds || []).indexOf(stu.id) === -1) pres++; });

      const dayCells = sortedDates.map(iso => {
        const td = el('td');
        const bucket = dMap.get(iso);
        if (!bucket) {
          td.append(el('span', 'badge-noclass', '\u00b7'));
          td.title = 'No class scheduled for ' + stu.name + ' on ' + humanDate(iso);
          return td;
        }
        const isAbs = bucket.anyAbs;
        if (bucket.notes.length) td.title = bucket.notes.join(' \u00b7 ');
        td.append(el('span', isAbs ? 'badge-a' : 'badge-p', isAbs ? 'A' : 'P'));
        return td;
      });

      const attTd = el('td', 'col-sum');
      attTd.append(makePctBadge(pres, held));
      if (held > 0) {
        const unitLbl = held === dMap.size ? (held === 1 ? 'day' : 'days') : (held === 1 ? 'class' : 'classes');
        attTd.append(el('div', 'att-1to1-substat', pres + '/' + held + ' ' + unitLbl));
      }

      const mkStats = computeStudentOverallMarksStats(cObj.name, stu.id);
      const mkTd = el('td', 'col-sum');
      if (mkStats.max > 0) {
        mkTd.append(makePctBadge(mkStats.obt, mkStats.max));
        mkTd.append(el('div', 'att-1to1-substat', mkStats.count + (mkStats.count === 1 ? ' test' : ' tests')));
      } else {
        mkTd.append(el('span', 'badge-na', '—'));
      }

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        buildUnifiedOneToOneNameCell(stu),
        attTd,
        mkTd,
        ...dayCells
      );
      tbody.append(tr);
    });

    table.append(thead, tbody);
    wrap.append(table);
  }

  function renderUnifiedOneToOneMarksFrame(cObj, wrap, titleBox) {
    const students = (cObj.students || []).filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);
    if (!students.length) {
      wrap.append(el('div', 'att-empty', 'No matching student found.'));
      return;
    }

    titleBox.append(
      el('strong', '', cObj.name + ' \u00b7 Single-Frame Performance & Test Scores'),
      el('span', '', '  \u00b7 All individual 1-to-1 tests & teacher evaluations in one view')
    );

    const allTeachers = getTeachers();
    const table = el('table', 'att-table att-1to1-frame-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student & Assigned Faculty'),
      el('th', 'col-sum', 'Attendance'),
      el('th', 'col-sum', 'Overall Marks'),
      el('th', 'col-left', 'Graded Tests & Scores')
    );
    thead.append(hRow);

    const tbody = el('tbody');
    students.forEach((stu, idx) => {
      const tr = el('tr');
      const pRecs = stu._personalRecords || [];
      let pres = 0;
      pRecs.forEach(r => { if ((r.absentIds || []).indexOf(stu.id) === -1) pres++; });

      const attTd = el('td', 'col-sum');
      attTd.append(makePctBadge(pres, pRecs.length));
      if (pRecs.length > 0) {
        const uniqueDatesCnt = new Set(pRecs.map(r => r.date)).size;
        const unitLbl = pRecs.length === uniqueDatesCnt
          ? (pRecs.length === 1 ? 'day' : 'days')
          : (pRecs.length === 1 ? 'class' : 'classes');
        attTd.append(el('div', 'att-1to1-substat', pres + '/' + pRecs.length + ' ' + unitLbl));
      }

      const mkStats = computeStudentOverallMarksStats(cObj.name, stu.id);
      const ovTd = el('td', 'col-sum');
      if (mkStats.max > 0) {
        const cleanObt = Number.isInteger(mkStats.obt) ? String(mkStats.obt) : mkStats.obt.toFixed(1).replace(/\.0$/, '');
        const cleanMax = Number.isInteger(mkStats.max) ? String(mkStats.max) : mkStats.max.toFixed(1).replace(/\.0$/, '');
        ovTd.append(makeMarksBadge(cleanObt, cleanMax));
      } else {
        ovTd.append(el('span', 'badge-na', '—'));
      }

      const testsTd = el('td', 'col-left');
      if (!mkStats.list.length) {
        testsTd.append(el('span', 'badge-na', 'No tests posted yet'));
      } else {
        const chipsWrap = el('div', 'att-1to1-tests-wrap');
        mkStats.list.forEach(m => {
          const chip = el('div', 'att-1to1-test-chip');
          const tObj = m.teacherId ? allTeachers.find(t => t.id === m.teacherId) : null;
          const realSub = m._displaySubject || ((m.subject && !isDailyOnlySubjectName(m.subject)) ? m.subject : '');
          const facName = tObj ? normalizeHonorific(tObj.name) : '';
          const metaStr = [realSub, facName, m.date ? shortDateParts(m.date).dayMonth : ''].filter(Boolean).join(' \u00b7 ');
          if (m.remarks) chip.title = 'Remark: ' + m.remarks;
          const leftCol = el('div', 'att-1to1-test-info');
          leftCol.append(el('strong', '', m.testName || 'Test'));
          if (metaStr) leftCol.append(el('small', '', metaStr));
          chip.append(leftCol, makeMarksBadge(m.score, m.maxMarks));
          chipsWrap.append(chip);
        });
        testsTd.append(chipsWrap);
      }

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        buildUnifiedOneToOneNameCell(stu),
        attTd,
        ovTd,
        testsTd
      );
      tbody.append(tr);
    });

    table.append(thead, tbody);
    wrap.append(table);
  }

  function renderParentTable() {
    const cObj = activeClassesForTeaching().find(c => c.name === pClass);
    const wrap = $('attTableWrap');
    const titleBox = $('attTableTitle');
    const legend = $('attTableLegend');
    wrap.replaceChildren();
    titleBox.replaceChildren();
    if (!cObj) return;

    if (cObj._isUnifiedIcse10OneToOne) {
      if (pTab === 'marks') {
        legend.hidden = true;
        renderUnifiedOneToOneMarksFrame(cObj, wrap, titleBox);
      } else {
        legend.hidden = false;
        renderUnifiedOneToOneAttendanceFrame(cObj, wrap, titleBox);
      }
      return;
    }

    const dailyOnly = isDailyOnlyBatch(cObj);

    if (pTab === 'marks') {
      legend.hidden = true;
      if (dailyOnly) renderMarksSingleSubjectMatrix(cObj, cObj.subjects[0] || DAILY_ATT_SUBJECT, wrap, titleBox);
      else if (pSubject === '__ALL__') renderMarksAllSubjectsMatrix(cObj, wrap, titleBox);
      else renderMarksSingleSubjectMatrix(cObj, pSubject, wrap, titleBox);
      return;
    }
    if (dailyOnly) {
      legend.hidden = false;
      renderSubjectDateMatrix(cObj, cObj.subjects[0] || DAILY_ATT_SUBJECT, wrap, titleBox);
      return;
    }
    legend.hidden = pSubject === '__ALL__';
    if (pSubject === '__ALL__') renderAllSubjectsSummaryTable(cObj, wrap, titleBox);
    else renderSubjectDateMatrix(cObj, pSubject, wrap, titleBox);
  }

  function renderAllSubjectsSummaryTable(cObj, wrap, titleBox) {
    titleBox.append(el('strong', '', cObj.name + ' · Subject-Wise Attendance Summary'));
    const students = cObj.students.filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);
    if (!students.length) { wrap.append(el('div', 'att-empty', 'No matching student found.')); return; }

    const recsBySub = {};
    cObj.subjects.forEach(sub => {
      recsBySub[sub] = (portalData.records || []).filter(r => r.className === cObj.name && r.subject === sub);
    });

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-idx', '#'), el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Overall'));
    cObj.subjects.forEach(sub => {
      const th = el('th');
      const btn = el('button', 'att-sub-head-btn', sub + ' (' + recsBySub[sub].length + ')');
      btn.type = 'button';
      btn.title = 'Click to view date-wise attendance for ' + sub;
      btn.addEventListener('click', () => { pSubject = sub; renderParentView(); });
      th.append(btn);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    students.forEach((stu, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(makeStudentNameButton(stu));
      tr.append(el('td', 'col-idx', String(idx + 1).padStart(2, '0')), nameTd);

      let totalHeld = 0, totalPres = 0;
      const subCells = cObj.subjects.map(sub => {
        const td = el('td');
        if (stu.subjects.indexOf(sub) === -1) { td.append(el('span', 'badge-na', '—')); return td; }
        const recs = recsBySub[sub];
        if (!recs.length) { td.append(el('span', 'badge-na', '0/0')); return td; }
        let pres = 0;
        recs.forEach(r => { if (r.absentIds.indexOf(stu.id) === -1) pres++; });
        totalHeld += recs.length;
        totalPres += pres;
        td.append(makePctBadge(pres, recs.length));
        return td;
      });
      const sumTd = el('td', 'col-sum');
      sumTd.append(makePctBadge(totalPres, totalHeld));
      tr.append(sumTd, ...subCells);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
  }

  function renderSubjectDateMatrix(cObj, subject, wrap, titleBox) {
    const dailyOnly = isDailyOnlyBatch(cObj) || isDailyOnlySubjectName(subject);
    const recs = (portalData.records || [])
      .filter(r => r.className === cObj.name && r.subject === subject)
      .sort((a, b) => a.date.localeCompare(b.date));

    titleBox.append(
      el('strong', '', dailyOnly
        ? (cObj.name + ' · Date-Wise Daily Attendance')
        : (cObj.name + ' · ' + subject + ' (Date-Wise Attendance)')),
      el('span', '', '  · ' + recs.length + (dailyOnly
        ? (recs.length === 1 ? ' day recorded' : ' days recorded')
        : (recs.length === 1 ? ' class held' : ' classes held')))
    );

    const enrolled = cObj.students
      .filter(s => s.subjects.indexOf(subject) !== -1)
      .filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);

    if (!enrolled.length) { wrap.append(el('div', 'att-empty', 'No matching student found.')); return; }
    if (!recs.length) {
      wrap.append(el('div', 'att-empty', dailyOnly
        ? ('No daily attendance recorded yet for ' + cObj.name + '.')
        : ('No classes recorded yet for ' + cObj.name + ' · ' + subject + '.')));
      return;
    }

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-idx', '#'), el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Present'));
    recs.forEach(r => {
      const th = el('th');
      if (r.note) th.title = r.note;
      const parts = shortDateParts(r.date);
      const box = el('div', 'att-date-head');
      box.append(el('b', '', parts.dayMonth), el('small', '', parts.weekday));
      th.append(box);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    enrolled.forEach((stu, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(makeStudentNameButton(stu));
      tr.append(el('td', 'col-idx', String(idx + 1).padStart(2, '0')), nameTd);

      let presCount = 0;
      const dayCells = recs.map(r => {
        const td = el('td');
        const isAbs = r.absentIds.indexOf(stu.id) !== -1;
        if (!isAbs) presCount++;
        td.append(el('span', isAbs ? 'badge-a' : 'badge-p', isAbs ? 'A' : 'P'));
        return td;
      });
      const sumTd = el('td', 'col-sum');
      sumTd.append(makePctBadge(presCount, recs.length));
      tr.append(sumTd, ...dayCells);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);

    if (recs.length > 8) {
      requestAnimationFrame(() => {
        if (wrap.scrollWidth > wrap.clientWidth + 40) wrap.scrollLeft = wrap.scrollWidth;
      });
    }
  }

  function renderMarksAllSubjectsMatrix(cObj, wrap, titleBox) {
    titleBox.append(el('strong', '', cObj.name + ' · Subject-Wise Test Marks Summary'));
    const batchMarks = (portalData.marks || []).filter(m => m.className === cObj.name);
    if (!batchMarks.length) {
      wrap.append(el('div', 'att-empty', 'No test marks posted yet for ' + cObj.name + '.'));
      return;
    }

    const students = cObj.students.filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);
    if (!students.length) { wrap.append(el('div', 'att-empty', 'No matching student found.')); return; }

    const testsBySub = {};
    cObj.subjects.forEach(sub => {
      const names = [];
      batchMarks.filter(m => m.subject === sub).forEach(m => {
        if (!names.some(n => n.toLowerCase() === m.testName.toLowerCase())) names.push(m.testName);
      });
      testsBySub[sub] = names;
    });

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-idx', '#'), el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Overall'));
    cObj.subjects.forEach(sub => {
      const th = el('th');
      const cnt = testsBySub[sub].length;
      const btn = el('button', 'att-sub-head-btn', sub + ' (' + cnt + (cnt === 1 ? ' test)' : ' tests)'));
      btn.type = 'button';
      btn.addEventListener('click', () => { pSubject = sub; renderParentView(); });
      th.append(btn);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    students.forEach((stu, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(makeStudentNameButton(stu));
      tr.append(el('td', 'col-idx', String(idx + 1).padStart(2, '0')), nameTd);

      let totObt = 0, totMax = 0;
      const subCells = cObj.subjects.map(sub => {
        const td = el('td');
        if (stu.subjects.indexOf(sub) === -1) { td.append(el('span', 'badge-na', '—')); return td; }
        const entries = batchMarks.filter(m => m.subject === sub && m.studentId === stu.id);
        if (!entries.length) { td.append(el('span', 'badge-na', '—')); return td; }
        if (entries.length === 1) {
          const p = parseNumericScore(entries[0].score, entries[0].maxMarks);
          if (p && !p.absent && !p.textOnly) { totObt += p.score; totMax += p.max; }
          td.append(makeMarksBadge(entries[0].score, entries[0].maxMarks));
          return td;
        }
        let sObt = 0, sMax = 0;
        entries.forEach(e => {
          const p = parseNumericScore(e.score, e.maxMarks);
          if (p && !p.absent && !p.textOnly) { sObt += p.score; sMax += p.max; }
        });
        totObt += sObt;
        totMax += sMax;
        td.append(sMax > 0 ? makeMarksBadge(sObt, sMax) : el('span', 'pct-pill', entries.length + ' tests'));
        return td;
      });

      const sumTd = el('td', 'col-sum');
      sumTd.append(totMax > 0 ? makeMarksBadge(totObt, totMax) : el('span', 'badge-na', '—'));
      tr.append(sumTd, ...subCells);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
  }

  function renderMarksSingleSubjectMatrix(cObj, subject, wrap, titleBox) {
    const dailyOnly = isDailyOnlyBatch(cObj) || isDailyOnlySubjectName(subject);
    const subMarks = (portalData.marks || []).filter(m => m.className === cObj.name && m.subject === subject);
    const tests = [];
    const allTeachers = getTeachers();
    subMarks.forEach(m => {
      const key = makeMarksTestKey(m.testName, m.teacherId, dailyOnly);
      if (!tests.some(t => t.key === key)) {
        const tObj = m.teacherId ? (allTeachers.find(x => x.id === m.teacherId) || null) : null;
        tests.push({
          key: key,
          testName: m.testName,
          maxMarks: m.maxMarks || '',
          date: m.date || '',
          teacherId: m.teacherId || '',
          teacherName: tObj ? tObj.name : ''
        });
      }
    });
    tests.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    titleBox.append(
      el('strong', '', dailyOnly ? (cObj.name + ' · Test Marks') : (cObj.name + ' · ' + subject + ' · Test Marks')),
      el('span', '', '  · ' + tests.length + (tests.length === 1 ? ' test' : ' tests'))
    );

    const enrolled = cObj.students
      .filter(s => s.subjects.indexOf(subject) !== -1)
      .filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);

    if (!enrolled.length) { wrap.append(el('div', 'att-empty', 'No matching student found.')); return; }
    if (!tests.length) {
      wrap.append(el('div', 'att-empty', dailyOnly
        ? ('No test marks posted yet for ' + cObj.name + '.')
        : ('No test marks posted yet for ' + cObj.name + ' · ' + subject + '.')));
      return;
    }

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-idx', '#'), el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Subject Total'));
    tests.forEach(t => {
      const th = el('th');
      const box = el('div', 'att-date-head');
      const subMeta = [
        dailyOnly && t.teacherName ? t.teacherName : '',
        t.maxMarks ? 'Max ' + t.maxMarks : '',
        t.date ? shortDateParts(t.date).dayMonth : ''
      ].filter(Boolean).join(' · ');
      box.append(el('b', '', t.testName), el('small', '', subMeta || 'TEST'));
      th.append(box);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    enrolled.forEach((stu, idx) => {
      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(makeStudentNameButton(stu));
      tr.append(el('td', 'col-idx', String(idx + 1).padStart(2, '0')), nameTd);

      let sObt = 0, sMax = 0;
      const testCells = tests.map(t => {
        const td = el('td');
        const entry = subMarks.find(m => m.studentId === stu.id && makeMarksTestKey(m.testName, m.teacherId, dailyOnly) === t.key);
        if (!entry) { td.append(el('span', 'badge-na', '—')); return td; }
        const p = parseNumericScore(entry.score, entry.maxMarks);
        if (p && !p.absent && !p.textOnly) { sObt += p.score; sMax += p.max; }
        td.append(makeMarksBadge(entry.score, entry.maxMarks));
        if (entry.remarks) {
          const rem = el('div', '', entry.remarks);
          rem.style.fontSize = '13px';
          rem.style.color = '#111827';
          rem.style.marginTop = '3px';
          td.append(rem);
        }
        return td;
      });

      const sumTd = el('td', 'col-sum');
      sumTd.append(sMax > 0 ? makeMarksBadge(sObt, sMax) : el('span', 'badge-na', '—'));
      tr.append(sumTd, ...testCells);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
  }

  // -------------------------------------------------------------------------
  // Initial Boot (Supports 1-Tap Personal Student Links & Automatic Device Recognition!)
  // -------------------------------------------------------------------------
  renderAuthCard();
  if (urlStudentInvite && hasLiveEndpoint()) {
    unlockStudentWithToken({inviteToken: urlStudentInvite}, false);
  } else if (urlCode && hasLiveEndpoint()) {
    if (authRole === 'ceo') unlockCeoPortal(urlCode, '', false);
    else unlockWithCode(urlCode, authRole, false);
  } else if (hasLiveEndpoint()) {
    if (authRole === 'ceo' && localStorage.getItem(STORAGE_CEO_PIN)) {
      unlockCeoPortal(localStorage.getItem(STORAGE_CEO_PIN), '', true);
    } else if (authRole === 'admin' && localStorage.getItem(STORAGE_ADMIN_PIN)) {
      unlockWithCode(localStorage.getItem(STORAGE_ADMIN_PIN), 'admin', true);
    } else if (authRole === 'teacher' && (localStorage.getItem(STORAGE_TEACHER_PIN) || localStorage.getItem(STORAGE_ADMIN_PIN))) {
      unlockWithCode(localStorage.getItem(STORAGE_TEACHER_PIN) || localStorage.getItem(STORAGE_ADMIN_PIN), 'teacher', true);
    } else if (authRole === 'parent') {
      const savedDeviceTok = localStorage.getItem(STORAGE_STUDENT_DEVICE);
      if (savedDeviceTok) {
        unlockStudentWithToken({deviceToken: savedDeviceTok}, true);
      } else {
        const staffSaved = localStorage.getItem(STORAGE_ADMIN_PIN) || localStorage.getItem(STORAGE_TEACHER_PIN);
        if (staffSaved) unlockWithCode(staffSaved, 'parent', true);
      }
    }
  }
})();
