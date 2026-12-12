/*
  Ascend Coaching Institute — Website-Managed Attendance, Marks & Admin Portal
  ----------------------------------------------------------------------------
  - Parent / Student View: https://ascendgangtok.com/attendance (or ?code=...)
  - Teacher Quick-Mark:    https://ascendgangtok.com/attendance/?mode=teacher
  - Admin Login:           https://ascendgangtok.com/attendance/?mode=admin
    (Manage codes, WhatsApp links, students, classes, holidays, and test marks
    100% directly on the website — zero spreadsheet work ever!)
*/
(() => {
  'use strict';

  const cfg = window.ASCEND_ATTENDANCE_CONFIG || {};
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const testHook = isLocal && window.__ATTENDANCE_TEST__ ? window.__ATTENDANCE_TEST__ : null;
  const endpoint = testHook && testHook.url ? testHook.url : String(cfg.ATTENDANCE_API_URL || '').trim();
  const isConfigured = Boolean(testHook) || /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint);
  const TIMEOUT_MS = 25000;

  if (location.protocol === 'http:' && !isLocal) {
    location.replace('https://' + location.host + location.pathname + location.search);
    return;
  }

  const STORAGE_PARENT_CODE = 'ascend_att_parent_code';
  const STORAGE_TEACHER_PIN = 'ascend_att_teacher_pin';
  const STORAGE_ADMIN_PIN = 'ascend_att_admin_pin';
  const STORAGE_LAST_SEL = 'ascend_att_last_selection';
  const STORAGE_DEMO_DB = 'ascend_att_local_preview_db';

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
  const reqMode = params.get('mode');
  let authRole = reqMode === 'admin' ? 'admin' : (reqMode === 'teacher' ? 'teacher' : 'parent');
  const urlCode = (params.get('code') || '').trim();
  if (urlCode) {
    params.delete('code');
    const cleanQ = params.toString();
    history.replaceState(null, '', location.pathname + (cleanQ ? '?' + cleanQ : ''));
  }

  let demoMode = false;
  let activeCode = '';
  let unlockedRole = ''; // 'parent' | 'teacher' | 'admin'
  let activeScreen = 'parent'; // 'parent' | 'teacher' | 'admin'
  let portalData = null;

  // Admin state
  let admTab = 'codes';
  let admClass = '';

  // Parent state
  let pTab = 'attendance';
  let pClass = '';
  let pSubject = '__ALL__';
  let pSearch = '';

  // Teacher state
  let tDate = '';
  let tClass = '';
  let tSubject = '';
  let tAbsentSet = new Set();
  let tHasSavedRecord = false;
  let busy = false;

  const yearEl = $('attYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // -------------------------------------------------------------------------
  // Built-in Local Preview Engine (works instantly even before cloud URL paste)
  // -------------------------------------------------------------------------
  function defaultDemoDb() {
    return {
      sessionLabel: '2026–27',
      adminPin: '9999',
      parentCode: 'ASCEND2027',
      teacherPin: '122027',
      nextSeq: 5,
      classes: [
        {name: 'CBSE Class 12 Science', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'], programme: 'Crash Course', startDate: '2026-12-10', endDate: '2027-02-10'},
        {name: 'CBSE Class 10', subjects: ['Mathematics', 'Science', 'Social Science (SST)', 'English', 'Nepali'], programme: 'Crash Course', startDate: '2026-12-10', endDate: '2027-02-10'},
        {name: 'CBSE Class 12 Humanities', subjects: ['History', 'Geography', 'Political Science', 'Economics', 'Sociology'], programme: 'Crash Course', startDate: '2026-12-10', endDate: '2027-02-10'},
        {name: 'ICSE Class 10', subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer'], programme: 'Crash Course', startDate: '2026-12-10', endDate: '2027-02-10'},
        {name: 'NEET', subjects: ['Physics', 'Chemistry', 'Biology'], programme: 'Crash Course', startDate: '2026-12-10', endDate: '2027-02-10'}
      ],
      students: [
        {id: 'S0001', name: 'Aarav Sharma (Sample)', className: 'CBSE Class 12 Science', subjects: ['Physics', 'Chemistry', 'Mathematics']},
        {id: 'S0002', name: 'Pema Bhutia (Sample)', className: 'CBSE Class 12 Science', subjects: ['Physics', 'Chemistry', 'Biology']},
        {id: 'S0003', name: 'Rohan Rai (Sample)', className: 'CBSE Class 12 Science', subjects: ['Physics', 'Chemistry', 'Mathematics']},
        {id: 'S0004', name: 'Dichen Sherpa (Sample)', className: 'CBSE Class 10', subjects: ['Mathematics', 'Science', 'Social Science (SST)', 'English']}
      ],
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
        {date: '2027-10-29', name: 'Diwali', appliesTo: 'ALL'},
        {date: '2027-12-25', name: 'Christmas', appliesTo: 'ALL'}
      ],
      records: [
        {date: '2026-12-10', className: 'CBSE Class 12 Science', subject: 'Physics', absentIds: [], note: ''},
        {date: '2026-12-11', className: 'CBSE Class 12 Science', subject: 'Physics', absentIds: ['S0002'], note: ''}
      ],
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

  function buildDemoState(db, role) {
    const allClasses = db.classes.map(c => {
      const stu = db.students.filter(s => s.className === c.name);
      const actSub = c.subjects.filter(sub => stu.some(s => s.subjects.indexOf(sub) !== -1));
      return {
        name: c.name, programme: c.programme, startDate: c.startDate, endDate: c.endDate,
        allSubjects: c.subjects,
        subjects: role === 'admin' ? c.subjects : actSub,
        students: stu
      };
    });
    const out = {
      ok: true,
      role: role,
      sessionLabel: db.sessionLabel,
      today: new Date().toISOString().slice(0, 10),
      classes: role === 'admin' ? allClasses : allClasses.filter(c => c.students.length && c.subjects.length),
      holidays: db.holidays,
      records: db.records,
      marks: db.marks
    };
    if (role === 'admin') out.adminConfig = {parentCode: db.parentCode, teacherPin: db.teacherPin};
    return out;
  }

  function handleDemoRequest(payload) {
    const db = loadDemoDb();
    const act = payload.action;
    if (act === 'status') return {ok: true, initialized: true};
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
      const prog = payload.programme === 'Crash Course' ? 'Crash Course' : 'Regular';
      const ex = db.classes.find(c => c.name.toLowerCase() === payload.className.toLowerCase());
      if (ex) { ex.name = payload.className; ex.subjects = subs; ex.programme = prog; ex.endDate = prog === 'Crash Course' ? '2027-02-10' : ''; }
      else db.classes.push({name: payload.className, subjects: subs, programme: prog, startDate: '2026-12-10', endDate: prog === 'Crash Course' ? '2027-02-10' : ''});
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Saved class: ' + payload.className; return r;
    }
    if (act === 'delete_class') {
      db.classes = db.classes.filter(c => c.name !== payload.className);
      db.students = db.students.filter(s => s.className !== payload.className);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Removed class.'; return r;
    }
    if (act === 'add_students') {
      (payload.names || []).forEach(n => {
        db.nextSeq = (db.nextSeq || 10) + 1;
        db.students.push({id: 'S' + String(db.nextSeq).padStart(4, '0'), name: n, className: payload.className, subjects: payload.subjects});
      });
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Added student(s).'; return r;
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
    if (act === 'save_marks') {
      db.marks = db.marks.filter(m => !(m.className === payload.className && m.subject === payload.subject && m.testName === payload.testName));
      (payload.entries || []).forEach(e => {
        const st = db.students.find(s => s.id === e.studentId);
        if (st && String(e.score).trim() !== '') {
          db.marks.push({date: payload.date, className: payload.className, subject: payload.subject, testName: payload.testName, maxMarks: payload.maxMarks, studentId: st.id, studentName: st.name, score: e.score, remarks: e.remarks || ''});
        }
      });
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin'); r.notice = 'Saved test marks.'; return r;
    }
    if (act === 'mark') {
      db.records = db.records.filter(r => !(r.date === payload.date && r.className === payload.className && r.subject === payload.subject));
      const c = db.classes.find(x => x.name === payload.className);
      const enr = db.students.filter(s => s.className === payload.className && s.subjects.indexOf(payload.subject) !== -1);
      const absNames = enr.filter(s => (payload.absentIds || []).indexOf(s.id) !== -1).map(s => s.name);
      if (!payload.clear) {
        db.records.push({date: payload.date, className: payload.className, subject: payload.subject, absentIds: payload.absentIds || [], note: payload.note || ''});
        db.records.sort((a, b) => a.date.localeCompare(b.date));
      }
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole);
      r.saved = payload.clear
        ? {cleared: true, date: payload.date, className: payload.className, subject: payload.subject}
        : {date: payload.date, className: payload.className, subject: payload.subject, presentCount: enr.length - absNames.length, totalCount: enr.length, absentNames: absNames};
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
    if (!isConfigured) {
      return {
        ok: false,
        error: 'not_configured',
        message: 'Cloud storage link is not connected yet. Open Admin Login below to preview the portal or connect your 1-time cloud link.'
      };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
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
  // Auth / First-Time Admin Setup / Demo Preview
  // -------------------------------------------------------------------------
  async function renderAuthCard() {
    $('roleParentLink').classList.toggle('is-current', authRole === 'parent');
    $('roleTeacherLink').classList.toggle('is-current', authRole === 'teacher');
    $('roleAdminLink').classList.toggle('is-current', authRole === 'admin');

    $('attInitForm').hidden = true;
    $('attAuthForm').hidden = false;
    $('attUnconfiguredBox').hidden = !(authRole === 'admin' && !isConfigured);

    if (authRole === 'admin') {
      $('attAuthEyebrow').textContent = 'INSTITUTE ADMIN';
      $('attAuthTitle').textContent = 'Admin Login';
      $('attAuthLabel').textContent = 'Admin PIN';
      $('attCodeInput').placeholder = 'Enter Admin PIN';
      $('attCodeInput').inputMode = 'text';
      $('attAuthSubmit').textContent = 'Open Admin Panel';

      if (isConfigured) {
        const st = await apiPost({action: 'status'});
        if (st && st.ok && st.initialized === false) {
          $('attAuthTitle').textContent = 'First-Time Admin Setup';
          $('attAuthForm').hidden = true;
          $('attInitForm').hidden = false;
        }
      } else {
        $('attAuthForm').hidden = true;
      }
    } else if (authRole === 'teacher') {
      $('attAuthEyebrow').textContent = 'TEACHER QUICK ATTENDANCE';
      $('attAuthTitle').textContent = 'Mark Class Absentees';
      $('attAuthLabel').textContent = 'Teacher PIN';
      $('attCodeInput').placeholder = 'Enter Teacher PIN';
      $('attCodeInput').inputMode = 'numeric';
      $('attAuthSubmit').textContent = 'Open Teacher Sheet';
    } else {
      $('attAuthEyebrow').textContent = 'STUDENT ATTENDANCE';
      $('attAuthTitle').textContent = 'Attendance Portal';
      $('attAuthLabel').textContent = 'Access Code';
      $('attCodeInput').placeholder = 'Enter access code';
      $('attCodeInput').inputMode = 'text';
      $('attAuthSubmit').textContent = 'View Attendance';
    }
  }

  document.querySelectorAll('[data-auth-role]').forEach(btn => {
    btn.addEventListener('click', () => {
      authRole = btn.dataset.authRole;
      showAlert($('attAuthAlert'), '', '');
      $('attCodeInput').value = '';
      renderAuthCard();
    });
  });

  $('attStartDemoBtn').addEventListener('click', async () => {
    demoMode = true;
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
    $('attInitSubmit').textContent = 'Activate Attendance Portal';

    if (!res || !res.ok) {
      showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Could not complete setup.');
      return;
    }
    activeCode = adminPin;
    unlockedRole = 'admin';
    localStorage.setItem(STORAGE_ADMIN_PIN, adminPin);
    applyPortalData(res, true);
    showScreen('admin');
  });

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
        showAlert($('attAuthAlert'), 'warn', 'Set your Admin PIN, Parent Code, and Teacher PIN below to activate the portal.');
        return;
      }
      if (role === 'admin') localStorage.removeItem(STORAGE_ADMIN_PIN);
      else if (role === 'teacher') localStorage.removeItem(STORAGE_TEACHER_PIN);
      else localStorage.removeItem(STORAGE_PARENT_CODE);
      if (!silentFail) showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Incorrect code.');
      return;
    }

    activeCode = code;
    unlockedRole = res.role || role;
    if (unlockedRole === 'admin') localStorage.setItem(STORAGE_ADMIN_PIN, code);
    else if (unlockedRole === 'teacher') localStorage.setItem(STORAGE_TEACHER_PIN, code);
    else localStorage.setItem(STORAGE_PARENT_CODE, code);

    applyPortalData(res, true);
    showScreen(unlockedRole);
  }

  $('attAuthForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('attCodeInput').value.trim();
    if (code) unlockWithCode(code, authRole, false);
  });

  function lockPortal() {
    localStorage.removeItem(STORAGE_PARENT_CODE);
    localStorage.removeItem(STORAGE_TEACHER_PIN);
    localStorage.removeItem(STORAGE_ADMIN_PIN);
    demoMode = false;
    $('attDemoBanner').hidden = true;
    activeCode = '';
    unlockedRole = '';
    portalData = null;
    $('attCodeInput').value = '';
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
    if (busy || (!activeCode && !demoMode)) return;
    busy = true;
    $('attRefreshBtn').textContent = 'Syncing...';
    const res = await apiPost({action: 'load', code: activeCode, role: unlockedRole});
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

    const canAdmin = unlockedRole === 'admin';
    const canTeacher = unlockedRole === 'admin' || unlockedRole === 'teacher';
    $('attScreenNav').hidden = !canTeacher;
    $('navAdminBtn').hidden = !canAdmin;
    $('navTeacherBtn').hidden = !canTeacher;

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
  function applyPortalData(data, initial) {
    portalData = data;
    const sess = 'SESSION ' + (data.sessionLabel || '2026–27');
    $('attTeacherSession').textContent = sess;
    $('attParentSession').textContent = sess;

    const allCls = data.classes || [];
    const activeCls = allCls.filter(c => c.students && c.students.length > 0 && c.subjects && c.subjects.length > 0);
    let savedSel = {};
    try { savedSel = JSON.parse(localStorage.getItem(STORAGE_LAST_SEL) || '{}') || {}; } catch (e) {}

    if (initial || !allCls.some(c => c.name === admClass)) {
      admClass = allCls[0] ? allCls[0].name : '';
    }
    if (initial || !activeCls.some(c => c.name === pClass)) {
      pClass = activeCls.some(c => c.name === savedSel.className) ? savedSel.className : (activeCls[0] ? activeCls[0].name : '');
      pSubject = '__ALL__';
    }
    if (initial || !tDate) {
      tDate = data.today || new Date().toISOString().slice(0, 10);
    }
    if (initial || !activeCls.some(c => c.name === tClass)) {
      tClass = activeCls.some(c => c.name === savedSel.className) ? savedSel.className : (activeCls[0] ? activeCls[0].name : '');
    }
    const tObj = activeCls.find(c => c.name === tClass);
    if (tObj && (!tSubject || tObj.subjects.indexOf(tSubject) === -1)) {
      tSubject = tObj.subjects.indexOf(savedSel.subject) !== -1 ? savedSel.subject : (tObj.subjects[0] || '');
    }

    const hasMarks = Array.isArray(data.marks) && data.marks.length > 0;
    $('attDataTabs').hidden = !hasMarks;
    if (!hasMarks) pTab = 'attendance';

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
      c.students && c.students.length > 0 &&
      c.students.some(s => s.subjects && s.subjects.length > 0)
    ).map(c => ({
      ...c,
      subjects: (c.allSubjects || c.subjects || []).filter(sub => c.students.some(s => s.subjects.indexOf(sub) !== -1))
    }));
  }

  // -------------------------------------------------------------------------
  // ADMIN CONTROL PANEL
  // -------------------------------------------------------------------------
  document.querySelectorAll('#attAdminTabs [data-admin-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      admTab = btn.dataset.adminTab;
      showAlert($('attAdminAlert'), '', '');
      renderAdminView();
    });
  });

  function portalBaseUrl() {
    return location.origin + location.pathname.replace(/index\.html$/, '');
  }

  function renderAdminView() {
    if (!portalData) return;
    document.querySelectorAll('#attAdminTabs [data-admin-tab]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.adminTab === admTab);
    });
    $('adminTabCodes').hidden = admTab !== 'codes';
    $('adminTabStudents').hidden = admTab !== 'students';
    $('adminTabHolidays').hidden = admTab !== 'holidays';
    $('adminTabMarks').hidden = admTab !== 'marks';

    if (admTab === 'codes') renderAdminCodes();
    else if (admTab === 'students') renderAdminStudents();
    else if (admTab === 'holidays') renderAdminHolidays();
    else if (admTab === 'marks') renderAdminMarks();
  }

  function renderAdminCodes() {
    const ac = portalData.adminConfig || {parentCode: '', teacherPin: ''};
    const base = portalBaseUrl();
    $('shareParentCodeDisplay').textContent = 'Code: ' + ac.parentCode;
    $('shareParentUrlDisplay').textContent = base;
    $('shareTeacherPinDisplay').textContent = 'PIN: ' + ac.teacherPin;
    $('shareTeacherUrlDisplay').textContent = base + '?mode=teacher';
    $('admParentCode').value = ac.parentCode;
    $('admTeacherPin').value = ac.teacherPin;
    $('admNewAdminPin').value = '';
  }

  $('copyParentLinkBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    copyText(portalBaseUrl() + '?code=' + encodeURIComponent(ac.parentCode || ''), e.currentTarget);
  });

  $('copyParentMsgBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    const base = portalBaseUrl();
    const msg = 'Ascend Coaching Institute — Student Attendance Portal\n' +
      'Direct Link: ' + base + '?code=' + encodeURIComponent(ac.parentCode || '') + '\n' +
      '(Or open ' + base + ' and enter Access Code: ' + (ac.parentCode || '') + ')';
    copyText(msg, e.currentTarget);
  });

  $('copyTeacherLinkBtn').addEventListener('click', e => {
    copyText(portalBaseUrl() + '?mode=teacher', e.currentTarget);
  });

  $('copyTeacherMsgBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    const msg = 'Ascend Faculty — Quick Absentee Entry\n' +
      'Link: ' + portalBaseUrl() + '?mode=teacher\n' +
      'Teacher PIN: ' + (ac.teacherPin || '') + '\n' +
      '(All students start Present by default — tap only absentees and press Save.)';
    copyText(msg, e.currentTarget);
  });

  $('adminCodesForm').addEventListener('submit', async e => {
    e.preventDefault();
    const newAdminPin = $('admNewAdminPin').value.trim();
    const res = await runAdminMutation({
      action: 'update_codes',
      parentCode: $('admParentCode').value.trim(),
      teacherPin: $('admTeacherPin').value.trim(),
      newAdminPin: newAdminPin
    });
    if (res && res.ok && newAdminPin) {
      activeCode = newAdminPin;
      localStorage.setItem(STORAGE_ADMIN_PIN, newAdminPin);
    }
  });

  async function runAdminMutation(payload) {
    if (busy) return null;
    busy = true;
    showAlert($('attAdminAlert'), '', '');
    const res = await apiPost({...payload, code: activeCode});
    busy = false;
    if (!res || !res.ok) {
      showAlert($('attAdminAlert'), 'error', (res && res.message) || 'Could not save changes.');
      return res;
    }
    applyPortalData(res, false);
    if (res.notice) showAlert($('attAdminAlert'), 'ok', res.notice);
    return res;
  }

  // Admin Tab B: Students & Classes
  function renderAdminStudents() {
    const classes = portalData.classes || [];
    const pills = $('admClassPills');
    pills.replaceChildren();
    if (!classes.some(c => c.name === admClass)) admClass = classes[0] ? classes[0].name : '';

    classes.forEach(c => {
      const count = (c.students || []).length;
      const b = el('button', 'att-pill' + (c.name === admClass ? ' is-active' : ''), c.name + (count ? ' (' + count + ')' : ''));
      b.type = 'button';
      b.addEventListener('click', () => {
        admClass = c.name;
        $('admClassForm').hidden = true;
        renderAdminStudents();
      });
      pills.append(b);
    });

    const cObj = classes.find(c => c.name === admClass);
    if (!cObj) {
      $('admRosterList').replaceChildren(el('div', 'att-empty', 'Create a class above to add students.'));
      return;
    }

    $('admAddStuHeading').textContent = 'Add Students to ' + cObj.name;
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

    const students = cObj.students || [];
    $('admRosterHeading').textContent = cObj.name + ' · Enrolled Students (' + students.length + ')';
    const list = $('admRosterList');
    list.replaceChildren();
    if (!students.length) {
      list.append(el('div', 'att-empty', 'No students added to ' + cObj.name + ' yet. Paste student names above.'));
      return;
    }
    students.forEach((stu, i) => {
      const row = el('div', 'att-list-row');
      const main = el('div', 'att-list-main');
      main.append(
        el('b', '', String(i + 1).padStart(2, '0') + '. ' + stu.name),
        el('span', '', stu.subjects.join(' · '))
      );
      const del = el('button', 'att-sm-btn', 'Remove');
      del.type = 'button';
      del.addEventListener('click', () => {
        runAdminMutation({action: 'remove_student', studentId: stu.id});
      });
      row.append(main, del);
      list.append(row);
    });
  }

  $('admToggleNewClassBtn').addEventListener('click', () => {
    const form = $('admClassForm');
    const cObj = (portalData.classes || []).find(c => c.name === admClass);
    if (form.hidden) {
      $('admClsName').value = cObj ? cObj.name : '';
      $('admClsSubjects').value = cObj ? (cObj.allSubjects || cObj.subjects || []).join(', ') : '';
      $('admClsProg').value = cObj && cObj.programme === 'Regular' ? 'Regular' : 'Crash Course';
      $('admDeleteClassBtn').hidden = !cObj;
      form.hidden = false;
    } else {
      form.hidden = true;
    }
  });

  $('admCancelClassBtn').addEventListener('click', () => { $('admClassForm').hidden = true; });

  $('admClassForm').addEventListener('submit', async e => {
    e.preventDefault();
    const className = $('admClsName').value.trim();
    const res = await runAdminMutation({
      action: 'save_class',
      className: className,
      subjects: $('admClsSubjects').value,
      programme: $('admClsProg').value
    });
    if (res && res.ok) {
      admClass = className;
      $('admClassForm').hidden = true;
      renderAdminStudents();
    }
  });

  $('admDeleteClassBtn').addEventListener('click', async () => {
    if (!admClass) return;
    const res = await runAdminMutation({action: 'delete_class', className: admClass});
    if (res && res.ok) {
      $('admClassForm').hidden = true;
      renderAdminStudents();
    }
  });

  $('admAddStudentsForm').addEventListener('submit', async e => {
    e.preventDefault();
    const names = $('admStuNames').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const subjects = Array.from(document.querySelectorAll('#admStuSubjectChecks input:checked')).map(i => i.value);
    const res = await runAdminMutation({
      action: 'add_students',
      className: admClass,
      names: names,
      subjects: subjects
    });
    if (res && res.ok) $('admStuNames').value = '';
  });

  // Admin Tab C: Holidays
  function renderAdminHolidays() {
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
      const del = el('button', 'att-sm-btn', 'Remove');
      del.type = 'button';
      del.addEventListener('click', () => {
        runAdminMutation({action: 'remove_holiday', date: h.date, appliesTo: h.appliesTo || 'ALL'});
      });
      row.append(main, del);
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

  // Admin Tab D: Marks
  function renderAdminMarks() {
    const classes = activeClassesForTeaching();
    const clsSel = $('admMkClass');
    const subSel = $('admMkSubject');
    clsSel.replaceChildren();
    if (!classes.length) {
      clsSel.append(new Option('Add students first', ''));
      subSel.replaceChildren(new Option('—', ''));
      $('admMarksEntryList').replaceChildren(el('div', 'att-empty', 'Add students in Students & Classes tab first.'));
      return;
    }
    classes.forEach(c => clsSel.append(new Option(c.name, c.name)));
    if (!classes.some(c => c.name === clsSel.dataset.cur)) clsSel.dataset.cur = classes[0].name;
    clsSel.value = clsSel.dataset.cur;

    const cObj = classes.find(c => c.name === clsSel.value);
    subSel.replaceChildren();
    cObj.subjects.forEach(s => subSel.append(new Option(s, s)));
    if (cObj.subjects.indexOf(subSel.dataset.cur) === -1) subSel.dataset.cur = cObj.subjects[0] || '';
    subSel.value = subSel.dataset.cur;
    if (!$('admMkDate').value) $('admMkDate').value = portalData.today || new Date().toISOString().slice(0, 10);

    renderAdminMarksRoster(cObj, subSel.value);
  }

  function renderAdminMarksRoster(cObj, subject) {
    const box = $('admMarksEntryList');
    box.replaceChildren();
    const enrolled = cObj.students.filter(s => s.subjects.indexOf(subject) !== -1);
    const testName = $('admMkTest').value.trim().toLowerCase();
    enrolled.forEach(stu => {
      const existing = testName
        ? (portalData.marks || []).find(m => m.className === cObj.name && m.subject === subject && m.testName.toLowerCase() === testName && m.studentId === stu.id)
        : null;
      const row = el('div', 'att-mk-grid');
      row.dataset.studentId = stu.id;
      const nm = el('strong', '', stu.name);
      nm.style.fontSize = '13.5px';
      const sc = document.createElement('input');
      sc.type = 'text';
      sc.className = 'mk-score';
      sc.placeholder = 'Marks';
      sc.value = existing ? existing.score : '';
      const rm = document.createElement('input');
      rm.type = 'text';
      rm.className = 'mk-rem';
      rm.placeholder = 'Remark (optional)';
      rm.value = existing ? existing.remarks : '';
      row.append(nm, sc, rm);
      box.append(row);
    });
  }

  $('admMkClass').addEventListener('change', e => {
    e.target.dataset.cur = e.target.value;
    renderAdminMarks();
  });
  $('admMkSubject').addEventListener('change', e => {
    e.target.dataset.cur = e.target.value;
    renderAdminMarks();
  });

  $('admSaveMarksBtn').addEventListener('click', () => {
    const entries = Array.from(document.querySelectorAll('#admMarksEntryList .att-mk-grid')).map(r => ({
      studentId: r.dataset.studentId,
      score: r.querySelector('.mk-score').value.trim(),
      remarks: r.querySelector('.mk-rem').value.trim()
    }));
    runAdminMutation({
      action: 'save_marks',
      className: $('admMkClass').value,
      subject: $('admMkSubject').value,
      testName: $('admMkTest').value.trim(),
      maxMarks: $('admMkMax').value.trim(),
      date: $('admMkDate').value,
      entries: entries
    });
  });

  // -------------------------------------------------------------------------
  // TEACHER QUICK-MARK VIEW
  // -------------------------------------------------------------------------
  function findRecord(date, className, subject) {
    if (!portalData || !Array.isArray(portalData.records)) return null;
    return portalData.records.find(r => r.date === date && r.className === className && r.subject === subject) || null;
  }

  function renderTeacherView() {
    if (!portalData) return;
    const classes = activeClassesForTeaching();
    const dateInput = $('attMarkDate');
    const classSel = $('attMarkClass');
    const subjSel = $('attMarkSubject');

    dateInput.value = tDate;
    classSel.replaceChildren();
    if (!classes.length) {
      classSel.append(new Option('No students enrolled yet', ''));
      subjSel.replaceChildren(new Option('—', ''));
      $('attMarkRollWrap').hidden = true;
      showAlert($('attMarkHolidayNotice'), 'warn', 'Open Admin → Students & Classes to add students first.');
      return;
    }

    classes.forEach(c => classSel.append(new Option(c.name, c.name)));
    if (!classes.some(c => c.name === tClass)) tClass = classes[0].name;
    classSel.value = tClass;

    const cObj = classes.find(c => c.name === tClass);
    subjSel.replaceChildren();
    cObj.subjects.forEach(s => subjSel.append(new Option(s, s)));
    if (cObj.subjects.indexOf(tSubject) === -1) tSubject = cObj.subjects[0] || '';
    subjSel.value = tSubject;

    const blockMsg = dateBlockReason(tDate, cObj);
    if (blockMsg) {
      showAlert($('attMarkHolidayNotice'), 'warn', blockMsg);
      $('attMarkRollWrap').hidden = true;
      return;
    }

    showAlert($('attMarkHolidayNotice'), '', '');
    $('attMarkRollWrap').hidden = false;
    const rec = findRecord(tDate, tClass, tSubject);
    tHasSavedRecord = Boolean(rec);
    tAbsentSet = new Set(rec ? rec.absentIds : []);
    $('attMarkNote').value = rec && rec.note ? rec.note : '';
    renderTeacherTapList(cObj);
  }

  function renderTeacherTapList(cObj) {
    const classes = activeClassesForTeaching();
    const cls = cObj || classes.find(c => c.name === tClass);
    if (!cls) return;
    const enrolled = cls.students.filter(s => s.subjects.indexOf(tSubject) !== -1);
    const listEl = $('attTapList');
    listEl.replaceChildren();

    const absentCount = enrolled.filter(s => tAbsentSet.has(s.id)).length;
    const presentCount = enrolled.length - absentCount;

    $('attMarkCounts').replaceChildren(
      el('span', 'cnt-chip', enrolled.length + ' Enrolled'),
      el('span', 'cnt-chip p', presentCount + ' Present'),
      el('span', 'cnt-chip a', absentCount + ' Absent')
    );

    $('attSavedState').textContent = tHasSavedRecord ? '✓ Already recorded (tap Save to update)' : '';
    $('attResetPresentBtn').hidden = absentCount === 0;
    $('attClearDateBtn').hidden = !tHasSavedRecord;

    enrolled.forEach((stu, idx) => {
      const isAbs = tAbsentSet.has(stu.id);
      const btn = el('button', 'att-tap-row' + (isAbs ? ' is-absent' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(isAbs));
      const left = el('div', 'att-tap-left');
      left.append(el('span', 'att-tap-num', String(idx + 1).padStart(2, '0')), el('span', 'att-tap-name', stu.name));
      btn.append(left, el('span', 'att-tap-state', isAbs ? 'ABSENT' : 'PRESENT'));
      btn.addEventListener('click', () => {
        if (tAbsentSet.has(stu.id)) tAbsentSet.delete(stu.id);
        else tAbsentSet.add(stu.id);
        renderTeacherTapList(cls);
      });
      listEl.append(btn);
    });
  }

  $('attMarkDate').addEventListener('change', e => {
    tDate = e.target.value;
    showAlert($('attTeacherAlert'), '', '');
    renderTeacherView();
  });

  $('attMarkClass').addEventListener('change', e => {
    tClass = e.target.value;
    const cls = activeClassesForTeaching().find(c => c.name === tClass);
    tSubject = cls && cls.subjects[0] ? cls.subjects[0] : '';
    rememberSelection(tClass, tSubject);
    showAlert($('attTeacherAlert'), '', '');
    renderTeacherView();
  });

  $('attMarkSubject').addEventListener('change', e => {
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    showAlert($('attTeacherAlert'), '', '');
    renderTeacherView();
  });

  $('attResetPresentBtn').addEventListener('click', () => {
    tAbsentSet.clear();
    renderTeacherTapList();
  });

  async function submitTeacherMark(clearFlag) {
    if (busy || !portalData) return;
    busy = true;
    const saveBtn = $('attSaveBtn');
    saveBtn.disabled = true;
    saveBtn.textContent = clearFlag ? 'Clearing...' : 'Saving...';
    showAlert($('attTeacherAlert'), '', '');

    const res = await apiPost({
      action: 'mark',
      code: activeCode,
      date: tDate,
      className: tClass,
      subject: tSubject,
      absentIds: Array.from(tAbsentSet),
      note: $('attMarkNote').value.trim(),
      clear: clearFlag === true
    });

    busy = false;
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Attendance';

    if (!res || !res.ok) {
      showAlert($('attTeacherAlert'), 'error', (res && res.message) || 'Could not save attendance.');
      return;
    }

    pClass = tClass;
    pSubject = tSubject;
    applyPortalData(res, false);

    if (res.saved && res.saved.cleared) {
      showAlert($('attTeacherAlert'), 'ok', 'Cleared record for ' + tClass + ' · ' + tSubject + ' (' + humanDate(tDate) + ').');
    } else if (res.saved) {
      const s = res.saved;
      const absText = s.absentNames && s.absentNames.length ? 'Absent: ' + s.absentNames.join(', ') : 'All Present';
      showAlert($('attTeacherAlert'), 'ok', 'Saved · ' + s.className + ' · ' + s.subject + ' · ' + humanDate(s.date) + ' — ' + s.presentCount + '/' + s.totalCount + ' Present (' + absText + ').');
    }
  }

  $('attSaveBtn').addEventListener('click', () => submitTeacherMark(false));
  $('attClearDateBtn').addEventListener('click', () => submitTeacherMark(true));

  // -------------------------------------------------------------------------
  // PARENT & STUDENT ATTENDANCE (+ TEST MARKS) VIEW
  // -------------------------------------------------------------------------
  document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      pTab = btn.dataset.tab;
      $('attParentHeading').textContent = pTab === 'marks' ? 'Test Marks' : 'Class Attendance';
      renderParentView();
    });
  });

  $('attSearchInput').addEventListener('input', e => {
    pSearch = e.target.value.trim().toLowerCase();
    renderParentTable();
  });

  function renderParentView() {
    if (!portalData) return;
    document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(b => {
      b.classList.toggle('is-active', b.dataset.tab === pTab);
    });

    const classes = activeClassesForTeaching();
    const classPills = $('attClassPills');
    const subjPills = $('attSubjectPills');
    classPills.replaceChildren();
    subjPills.replaceChildren();

    if (!classes.length) {
      $('attTableWrap').replaceChildren(el('div', 'att-empty', 'Attendance records will appear here once classes begin.'));
      return;
    }
    if (!classes.some(c => c.name === pClass)) pClass = classes[0].name;

    classes.forEach(c => {
      const b = el('button', 'att-pill' + (c.name === pClass ? ' is-active' : ''), c.name);
      b.type = 'button';
      b.addEventListener('click', () => {
        pClass = c.name;
        const nextObj = classes.find(x => x.name === pClass);
        if (pSubject !== '__ALL__' && (!nextObj || nextObj.subjects.indexOf(pSubject) === -1)) pSubject = '__ALL__';
        rememberSelection(pClass, pSubject === '__ALL__' ? '' : pSubject);
        renderParentView();
      });
      classPills.append(b);
    });

    const cObj = classes.find(c => c.name === pClass);
    const allPill = el('button', 'att-pill is-sub' + (pSubject === '__ALL__' ? ' is-active' : ''), 'All Subjects');
    allPill.type = 'button';
    allPill.addEventListener('click', () => { pSubject = '__ALL__'; renderParentView(); });
    subjPills.append(allPill);

    cObj.subjects.forEach(sub => {
      const b = el('button', 'att-pill is-sub' + (pSubject === sub ? ' is-active' : ''), sub);
      b.type = 'button';
      b.addEventListener('click', () => { pSubject = sub; rememberSelection(pClass, sub); renderParentView(); });
      subjPills.append(b);
    });

    renderParentTable();
  }

  function makePctBadge(present, total) {
    if (!total) return el('span', 'badge-na', '—');
    const pct = Math.round((present / total) * 100);
    const cls = pct >= 80 ? 'pct-pill good' : pct < 65 ? 'pct-pill low' : 'pct-pill';
    return el('span', cls, present + '/' + total + ' (' + pct + '%)');
  }

  function renderParentTable() {
    const cObj = activeClassesForTeaching().find(c => c.name === pClass);
    const wrap = $('attTableWrap');
    const titleBox = $('attTableTitle');
    const legend = $('attTableLegend');
    wrap.replaceChildren();
    titleBox.replaceChildren();
    if (!cObj) return;

    if (pTab === 'marks') {
      legend.hidden = true;
      renderMarksTable(cObj, wrap, titleBox);
      return;
    }
    legend.hidden = pSubject === '__ALL__';
    if (pSubject === '__ALL__') renderAllSubjectsSummaryTable(cObj, wrap, titleBox);
    else renderSubjectDateMatrix(cObj, pSubject, wrap, titleBox);
  }

  function renderAllSubjectsSummaryTable(cObj, wrap, titleBox) {
    titleBox.append(el('strong', '', cObj.name + ' · Subject-Wise Summary'));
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
      btn.addEventListener('click', () => { pSubject = sub; renderParentView(); });
      th.append(btn);
      hRow.append(th);
    });
    thead.append(hRow);

    const tbody = el('tbody');
    students.forEach((stu, idx) => {
      const tr = el('tr');
      tr.append(el('td', 'col-idx', String(idx + 1)), el('td', 'col-name', stu.name));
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
    const recs = (portalData.records || [])
      .filter(r => r.className === cObj.name && r.subject === subject)
      .sort((a, b) => a.date.localeCompare(b.date));

    titleBox.append(
      el('strong', '', cObj.name + ' · ' + subject),
      el('span', '', '  (' + recs.length + (recs.length === 1 ? ' working day)' : ' working days)'))
    );

    const enrolled = cObj.students
      .filter(s => s.subjects.indexOf(subject) !== -1)
      .filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);

    if (!enrolled.length) { wrap.append(el('div', 'att-empty', 'No matching student enrolled in ' + subject + '.')); return; }
    if (!recs.length) { wrap.append(el('div', 'att-empty', 'No classes recorded yet for ' + cObj.name + ' · ' + subject + '.')); return; }

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-idx', '#'), el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Present'));
    recs.forEach(r => {
      const th = el('th');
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
      tr.append(el('td', 'col-idx', String(idx + 1)), el('td', 'col-name', stu.name));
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

  function renderMarksTable(cObj, wrap, titleBox) {
    const label = pSubject === '__ALL__' ? 'All Subjects' : pSubject;
    titleBox.append(el('strong', '', cObj.name + ' · ' + label + ' · Test Marks'));
    const rows = (portalData.marks || []).filter(m =>
      m.className === cObj.name &&
      (pSubject === '__ALL__' || m.subject === pSubject) &&
      (!pSearch || m.studentName.toLowerCase().indexOf(pSearch) !== -1)
    );
    if (!rows.length) { wrap.append(el('div', 'att-empty', 'No test marks posted yet.')); return; }

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(el('th', 'col-name', 'Student Name'), el('th', 'col-sum', 'Marks'), el('th', '', 'Test'), el('th', '', 'Subject'), el('th', '', 'Date'), el('th', '', 'Remarks'));
    thead.append(hRow);

    const tbody = el('tbody');
    rows.forEach(m => {
      const tr = el('tr');
      const scoreLabel = m.maxMarks ? m.score + ' / ' + m.maxMarks : String(m.score);
      tr.append(el('td', 'col-name', m.studentName), el('td', 'col-sum', scoreLabel), el('td', '', m.testName), el('td', '', m.subject), el('td', '', m.date ? shortDateParts(m.date).dayMonth : '—'), el('td', '', m.remarks || '—'));
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
  }

  // -------------------------------------------------------------------------
  // Initial Boot
  // -------------------------------------------------------------------------
  renderAuthCard();
  if (urlCode && isConfigured) {
    unlockWithCode(urlCode, authRole, false);
  } else if (isConfigured) {
    if (authRole === 'admin' && localStorage.getItem(STORAGE_ADMIN_PIN)) unlockWithCode(localStorage.getItem(STORAGE_ADMIN_PIN), 'admin', true);
    else if (authRole === 'teacher' && localStorage.getItem(STORAGE_TEACHER_PIN)) unlockWithCode(localStorage.getItem(STORAGE_TEACHER_PIN), 'teacher', true);
    else if (authRole === 'parent' && localStorage.getItem(STORAGE_PARENT_CODE)) unlockWithCode(localStorage.getItem(STORAGE_PARENT_CODE), 'parent', true);
  }
})();
