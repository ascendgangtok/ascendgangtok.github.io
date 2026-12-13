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
  const STORAGE_TEACHER_PIN = 'ascend_att_teacher_pin';
  const STORAGE_ADMIN_PIN = 'ascend_att_admin_pin';
  const STORAGE_LAST_SEL = 'ascend_att_last_selection';
  const STORAGE_DEMO_DB = 'ascend_att_local_preview_db_v6';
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
  const reqMode = params.get('mode');
  let authRole = reqMode === 'admin' ? 'admin' : (reqMode === 'teacher' ? 'teacher' : 'parent');
  const urlCode = (params.get('code') || '').trim();
  const urlSync = (params.get('sync') || '').trim();
  if (urlSync && SYNC_ID_RE.test(urlSync) && authRole !== 'admin' && !GAS_URL_RE.test(String(cfg.ATTENDANCE_API_URL || '').trim())) {
    try {
      localStorage.setItem(STORAGE_API_OVERRIDE, 'https://script.google.com/macros/s/' + urlSync + '/exec');
    } catch (e) {}
  }
  if (urlCode || urlSync) {
    params.delete('code');
    params.delete('sync');
    const cleanQ = params.toString();
    history.replaceState(null, '', location.pathname + (cleanQ ? '?' + cleanQ : ''));
  }

  let demoMode = false;
  let activeCode = '';
  let unlockedRole = ''; // 'parent' | 'teacher' | 'admin'
  let activeScreen = 'parent'; // 'parent' | 'teacher' | 'admin'
  let portalData = null;

  // Admin state — Students & Batches is Tab #1 by default!
  let admTab = 'students';
  let admProgFilter = 'ALL';
  let admClass = '';
  let admRosterScope = 'batch'; // 'batch' | 'all'
  let admRosterQuery = '';
  let editingStudentId = '';
  let admTchrFilterId = 'ALL';
  let admTchrMonth = '';
  let admCodeManuallyEdited = false;

  // Parent state
  let pTab = 'attendance';
  let pClass = '';
  let pSubject = '__ALL__';
  let pStudentId = '';
  let pProfileSub = '__ALL__';
  let pSearch = '';

  // Teacher state
  let tTab = 'attendance'; // 'attendance' | 'marks' | 'students' | 'mylog'
  let tDate = '';
  let tClass = '';
  let tSubject = '';
  let tAbsentSet = new Set();
  let tHasSavedRecord = false;
  let tLoadedExistingTest = '';
  let busy = false;

  const yearEl = $('attYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Show / Hide button for code input
  $('attTogglePwBtn').addEventListener('click', () => {
    const inp = $('attCodeInput');
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    $('attTogglePwBtn').textContent = isPw ? 'Hide' : 'Show';
  });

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
      subjectsText: 'Mathematics',
      assignments: [
        {classMatch: 'CBSE Class 10 · Winter Crash Course', subject: 'Mathematics'}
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

  function cleanQualification(raw) {
    return String(raw || '').trim().replace(/^\(+|\)+$/g, '').trim();
  }

  function formatTeacherLabel(t) {
    if (!t) return '';
    const nm = String(t.name || '').trim();
    const ql = cleanQualification(t.qualification);
    return ql ? (nm + ' (' + ql + ')') : nm;
  }

  function makeTeacherDom(t) {
    const span = el('span');
    span.append(el('span', 'att-tchr-name', String(t.name || '').trim()));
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
      apiVersion: 5,
      role: role,
      sessionLabel: db.sessionLabel,
      today: new Date().toISOString().slice(0, 10),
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
      const cObj = db.classes.find(c => c.name === payload.className);
      const chosenSubs = (cObj && isDailyOnlyBatch(cObj)) ? cObj.subjects.slice() : (payload.subjects || []);
      (payload.names || []).map(cleanStudentName).filter(Boolean).forEach(n => {
        const ex = db.students.find(s => s.className === payload.className && s.name.toLowerCase() === n.toLowerCase());
        if (ex) {
          ex.subjects = chosenSubs;
          if (gradeLabel) ex.gradeLabel = gradeLabel;
          if (optedSubjects) ex.optedSubjects = optedSubjects;
          if (stuTeachers.length) ex.studentTeachers = stuTeachers;
        } else {
          db.nextSeq = (db.nextSeq || 0) + 1;
          db.students.push({
            id: 'S' + String(db.nextSeq).padStart(4, '0'),
            name: n,
            className: payload.className,
            subjects: chosenSubs,
            gradeLabel: gradeLabel,
            optedSubjects: optedSubjects,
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
      if (payload.gradeLabel !== undefined) st.gradeLabel = String(payload.gradeLabel || '').trim();
      if (payload.optedSubjects !== undefined) st.optedSubjects = String(payload.optedSubjects || '').trim();
      if (payload.studentTeachers !== undefined) st.studentTeachers = sanitizeDemoStudentTeachers(payload.studentTeachers, db.teachers);
      saveDemoDb(db);
      const r = buildDemoState(db, 'admin');
      r.notice = 'Saved assignment for ' + nm + ' (' + nextCls + ').';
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
      const tName = String(payload.testName || '').trim() || ('Test (' + payload.date + ')');
      db.marks = db.marks.filter(m => !(m.className === payload.className && m.subject === payload.subject && m.testName.toLowerCase() === tName.toLowerCase()));
      (payload.entries || []).forEach(e => {
        const st = db.students.find(s => s.id === e.studentId);
        if (st && String(e.score).trim() !== '') {
          db.marks.push({date: payload.date, className: payload.className, subject: payload.subject, testName: tName, maxMarks: payload.maxMarks, studentId: st.id, studentName: st.name, score: e.score, remarks: e.remarks || ''});
        }
      });
      saveDemoDb(db);
      const r = buildDemoState(db, unlockedRole || 'admin');
      r.savedTestName = tName;
      r.notice = 'Saved test marks (' + tName + ').';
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
    const configured = hasLiveEndpoint();
    $('roleParentLink').classList.toggle('is-current', authRole === 'parent');
    $('roleTeacherLink').classList.toggle('is-current', authRole === 'teacher');
    $('roleAdminLink').classList.toggle('is-current', authRole === 'admin');

    $('attInitForm').hidden = true;
    $('attAuthForm').hidden = false;
    $('attUnconfiguredBox').hidden = !(authRole === 'admin' && !configured);

    // Always use alphanumeric text keyboard so codes like WCC2627 / WCC202627 work on mobile phones!
    $('attCodeInput').inputMode = 'text';

    if (authRole === 'admin') {
      $('attAuthEyebrow').textContent = 'INSTITUTE ADMIN';
      $('attAuthTitle').textContent = 'Admin Login';
      $('attAuthLabel').textContent = 'Admin PIN';
      $('attCodeInput').placeholder = 'Enter Admin PIN';
      $('attAuthSubmit').textContent = 'Open Admin Panel';

      if (configured) {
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
      $('attAuthEyebrow').textContent = 'FACULTY PORTAL';
      $('attAuthTitle').textContent = 'Teacher Login';
      $('attAuthLabel').textContent = '7-Digit Teacher Code';
      $('attCodeInput').placeholder = 'e.g. VS12WCC';
      $('attAuthSubmit').textContent = 'Open Faculty Portal';
    } else {
      $('attAuthEyebrow').textContent = 'STUDENT ATTENDANCE';
      $('attAuthTitle').textContent = 'Attendance Portal';
      $('attAuthLabel').textContent = 'Access Code';
      $('attCodeInput').placeholder = 'Enter Access Code';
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
      if (role === 'admin') localStorage.removeItem(STORAGE_ADMIN_PIN);
      else if (role === 'teacher') localStorage.removeItem(STORAGE_TEACHER_PIN);
      else localStorage.removeItem(STORAGE_PARENT_CODE);
      if (!silentFail) showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Incorrect code.');
      return;
    }

    activeCode = code;
    unlockedRole = res.role || role;
    const targetScreen = res.openScreen || unlockedRole;
    if (unlockedRole === 'admin') {
      admTab = 'students';
      localStorage.setItem(STORAGE_ADMIN_PIN, code);
    } else if (unlockedRole === 'teacher') {
      localStorage.setItem(STORAGE_TEACHER_PIN, code);
    } else {
      localStorage.setItem(STORAGE_PARENT_CODE, code);
    }

    applyPortalData(res, true);
    showScreen(targetScreen);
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
    editingStudentId = '';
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
    const isPersonalTeacher = Boolean(portalData && portalData.activeTeacher);
    const canSwitchScreens = canAdmin || (unlockedRole === 'teacher' && !isPersonalTeacher);
    $('attScreenNav').hidden = !canSwitchScreens;
    $('navAdminBtn').hidden = !canAdmin;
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
  function applyPortalData(data, initial) {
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
      pClass = activeCls.some(c => c.name === savedSel.className) ? savedSel.className : (activeCls[0] ? activeCls[0].name : '');
      pSubject = '__ALL__';
      pStudentId = '';
      pProfileSub = '__ALL__';
    } else {
      const curParentCls = activeCls.find(c => c.name === pClass);
      if (pStudentId && (!curParentCls || !curParentCls.students.some(s => s.id === pStudentId))) {
        pStudentId = '';
      }
    }
    if (initial || !tDate) {
      tDate = data.today || new Date().toISOString().slice(0, 10);
    }
    if (initial) {
      tTab = 'attendance';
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

    $('attDataTabs').hidden = false;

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

  function renderAdminView() {
    if (!portalData) return;
    if ($('admBackendUpgradeNotice')) {
      $('admBackendUpgradeNotice').hidden = demoMode || (Number(portalData.apiVersion) >= 5);
    }
    document.querySelectorAll('#attAdminTabs [data-admin-tab]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.adminTab === admTab);
    });
    $('adminTabStudents').hidden = admTab !== 'students';
    $('adminTabTeachers').hidden = admTab !== 'teachers';
    $('adminTabCodes').hidden = admTab !== 'codes';
    $('adminTabHolidays').hidden = admTab !== 'holidays';
    $('adminTabMarks').hidden = admTab !== 'marks';

    if (admTab === 'students') renderAdminStudents();
    else if (admTab === 'teachers') renderAdminTeachers();
    else if (admTab === 'codes') renderAdminCodes();
    else if (admTab === 'holidays') renderAdminHolidays();
    else if (admTab === 'marks') renderAdminMarks();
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

  async function runAdminMutation(payload) {
    if (busy) return null;
    busy = true;
    showAlert($('attAdminAlert'), '', '');
    let res = await apiPost({...payload, code: activeCode});
    busy = false;
    if ((!res || !res.ok) && res && /unknown admin action/i.test(String(res.message || '')) &&
        (payload.action === 'save_teacher' || payload.action === 'remove_teacher')) {
      const localRes = applyLocalTeacherMutation(payload);
      if (localRes && localRes.ok) {
        renderAdminView();
        showAlert($('attAdminAlert'), 'ok', localRes.notice);
        return localRes;
      }
    }
    if (!res || !res.ok) {
      showAlert($('attAdminAlert'), 'error', (res && res.message) || 'Could not save changes.');
      return res;
    }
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
          sp.style.color = '#5f6775';
          sp.style.fontSize = '12px';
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
      sp.style.fontSize = '12px';
      sp.style.color = '#4a5160';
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
        admClass = c.name;
        if (admRosterScope === 'unassigned') admRosterScope = 'batch';
        editingStudentId = '';
        $('admClassForm').hidden = true;
        renderAdminStudents();
      });
      pills.append(b);
    });

    const cObj = allClasses.find(c => c.name === admClass);
    $('admEditClassBtn').hidden = !cObj;
    $('admAddStuCard').hidden = !cObj;
    $('admRosterCard').hidden = !allClasses.length;
    renderFacultyStrip($('admBatchFacultyBar'), cObj, '__ALL__', true);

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

    const entries = rawEntries.filter(({stu, cls}) =>
      !admRosterQuery ||
      stu.name.toLowerCase().indexOf(admRosterQuery) !== -1 ||
      cls.name.toLowerCase().indexOf(admRosterQuery) !== -1 ||
      String(stu.gradeLabel || '').toLowerCase().indexOf(admRosterQuery) !== -1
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
      el('th', 'col-left', 'Class'),
      el('th', 'col-left', 'Batch'),
      el('th', 'col-left', (effectiveScope === 'batch' && cObj && isDailyOnlyBatch(cObj)) ? 'Mode / Opted Subjects' : 'Subjects / Mode'),
      el('th', 'col-left', 'Assigned Teacher(s)'),
      el('th', '', 'Actions')
    );
    thead.append(hr);

    const tbody = el('tbody');
    entries.forEach(({stu, cls}, idx) => {
      const parsed = splitClassBatch(cls.name);
      const classLabel = cls.classGroup || parsed.classGroup || cls.name;
      const batchLabel = (cls.batchName !== undefined ? cls.batchName : parsed.batchName) || '—';
      const pending = isStudentPendingAssignment(stu, cls);

      const tr = el('tr');
      const nameTd = el('td', 'col-name');
      nameTd.append(document.createTextNode(stu.name));
      if (stu.gradeLabel) {
        nameTd.append(el('span', 'att-grade-tag', stu.gradeLabel));
      }

      const subTd = el('td', 'col-left');
      subTd.append(document.createTextNode(formatStudentSubjectsLabel(stu, cls)));
      if (isDailyOnlyBatch(cls) && stu.optedSubjects) {
        const optLine = el('div', '', 'Opted: ' + stu.optedSubjects);
        optLine.style.fontSize = '11.5px';
        optLine.style.color = '#666d7a';
        optLine.style.marginTop = '2px';
        subTd.append(optLine);
      }

      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        nameTd,
        el('td', 'col-left', classLabel),
        el('td', 'col-left', batchLabel),
        subTd,
        buildStudentAssignedTeachersCell(stu, cls)
      );

      const actTd = el('td');
      const actWrap = el('div', 'att-roster-actions');
      const editLabel = editingStudentId === stu.id ? 'Close' : (pending ? 'Assign' : 'Assign / Edit');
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

      const delBtn = el('button', 'att-sm-btn', 'Remove');
      delBtn.type = 'button';
      delBtn.style.color = '#c8161d';
      delBtn.addEventListener('click', () => {
        if (window.confirm('Remove ' + stu.name + ' from ' + cls.name + '?')) {
          runAdminMutation({action: 'remove_student', studentId: stu.id});
        }
      });

      actWrap.append(editBtn, delBtn);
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
    grid.style.gridTemplateColumns = '1.1fr 1.3fr 1fr';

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

    const gradeCtrl = el('div', 'att-control');
    const gradeLbl = el('label', '', "Student's Class / Board (optional)");
    const gradeInp = document.createElement('input');
    gradeInp.type = 'text';
    gradeInp.maxLength = 60;
    gradeInp.placeholder = 'e.g. ICSE Class 10 / CBSE Class 9';
    gradeInp.value = stu.gradeLabel || '';
    gradeCtrl.append(gradeLbl, gradeInp);

    grid.append(nameCtrl, clsCtrl, gradeCtrl);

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
    const saveBtn = el('button', 'btn btn-primary att-compact-btn', 'Save Assignment');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', async () => {
      const targetObj = (portalData.classes || []).find(c => c.name === clsSel.value) || currentClassObj;
      const chosenTeachers = readStudentTeachersPicker(tchrGrid);
      if (isUnassignedPoolBatch(targetObj) && chosenTeachers.length > 0) {
        showAlert($('attAdminAlert'), 'error', 'Please also change "Assign to Class & Batch" from "' + UNASSIGNED_CLASS_NAME + '" to the student\'s active course (e.g. "' + ONE_TO_ONE_CLASS_NAME + '" or a batch) so their assigned teacher(s) can see them.');
        clsSel.focus();
        return;
      }
      const chosen = Array.from(subRow.querySelectorAll('input:checked')).map(i => i.value);
      const res = await runAdminMutation({
        action: 'update_student',
        studentId: stu.id,
        name: nameInp.value,
        className: clsSel.value,
        subjects: chosen,
        gradeLabel: gradeInp.value.trim(),
        optedSubjects: optedInp.value.trim(),
        studentTeachers: chosenTeachers
      });
      if (res && res.ok) {
        editingStudentId = '';
        renderAdminStudents();
      }
    });

    btnRow.append(cancelBtn, saveBtn);
    panel.append(grid, optedCtrl, subField, tchrField, btnRow);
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

  $('admEditClassBtn').addEventListener('click', () => {
    const cObj = (portalData.classes || []).find(c => c.name === admClass);
    if (!cObj) return;
    const parsed = splitClassBatch(cObj.name);
    const dailyOnly = isDailyOnlyBatch(cObj);
    $('admClassFormTitle').textContent = 'Edit Class / Batch — ' + cObj.name;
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
    const subsVal = ($('admClsDailyOnly') && $('admClsDailyOnly').checked)
      ? DAILY_ATT_SUBJECT
      : $('admClsSubjects').value;
    const res = await runAdminMutation({
      action: 'save_class',
      originalName: $('admClsOriginalName').value.trim(),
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
    if (!window.confirm('Delete "' + admClass + '" and all students inside this batch?')) return;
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
    const res = await runAdminMutation({
      action: 'add_students',
      className: admClass,
      names: names,
      subjects: subjects.length ? subjects : [DAILY_ATT_SUBJECT],
      gradeLabel: gradeLabel,
      optedSubjects: optedSubjects,
      studentTeachers: studentTeachers
    });
    if (res && res.ok) {
      $('admStuNames').value = '';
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
        chip.style.height = '30px';
        chip.style.padding = '0 9px';
        chip.style.fontSize = '11.5px';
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
    return 'Ascend Coaching Institute — Faculty Attendance & Marks Portal\n' +
      'Teacher: ' + formatTeacherLabel(t) + (t.subjectsText ? ' (' + t.subjectsText + ')' : '') + '\n' +
      '1-Tap Direct Link: ' + oneTap + '\n' +
      '(Or open ' + manual + ' and enter your 7-digit Teacher Code: ' + code + ')\n' +
      'Mark daily student attendance (your teacher attendance is marked automatically), post test marks, or add/remove students in your subject.';
  }

  function renderAdminTeachers() {
    const teachers = getTeachers();
    const attLog = Array.isArray(portalData.teacherAttendance) ? portalData.teacherAttendance : [];
    $('admTeacherSummary').textContent = teachers.length + (teachers.length === 1 ? ' Teacher' : ' Teachers') +
      ' configured · ' + attLog.length + (attLog.length === 1 ? ' class session' : ' total class sessions') + ' recorded automatically.';

    const box = $('admTeachersList');
    box.replaceChildren();
    if (!teachers.length) {
      box.append(el('div', 'att-empty', 'No teachers added yet. Click "+ Add Teacher" above.'));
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
        el('th', '', 'WhatsApp Share'),
        el('th', '', 'Actions')
      );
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
        subAssign.style.fontSize = '11.5px';
        subAssign.style.color = '#666d7a';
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

        const actTd = el('td');
        const actWrap = el('div', 'att-roster-actions');
        const editBtn = el('button', 'att-sm-btn', 'Edit');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => openTeacherForm(t));

        const delBtn = el('button', 'att-sm-btn', 'Remove');
        delBtn.type = 'button';
        delBtn.style.color = '#c8161d';
        delBtn.addEventListener('click', () => {
          if (window.confirm('Remove ' + t.name + ' from the teachers list?')) {
            runAdminMutation({action: 'remove_teacher', teacherId: t.id});
          }
        });
        actWrap.append(editBtn, delBtn);
        actTd.append(actWrap);

        tr.append(
          el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
          nameTd,
          codeTd,
          subTd,
          countTd,
          shareTd,
          actTd
        );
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
      el('th', 'col-left', 'Topic Covered'),
      el('th', '', 'Action')
    );
    thead.append(hr);

    const tbody = el('tbody');
    filtered.forEach(row => {
      const tr = el('tr');
      const dtTd = el('td', 'col-left');
      dtTd.style.whiteSpace = 'nowrap';
      dtTd.textContent = humanDate(row.date);

      const presTd = el('td');
      presTd.append(makePctBadge(Number(row.presentCount) || 0, Number(row.totalCount) || 0));

      const actTd = el('td');
      const delBtn = el('button', 'att-sm-btn', 'Remove');
      delBtn.type = 'button';
      delBtn.style.color = '#c8161d';
      delBtn.addEventListener('click', () => {
        if (window.confirm('Remove teacher attendance entry for ' + row.teacherName + ' on ' + humanDate(row.date) + '?')) {
          runAdminMutation({
            action: 'remove_teacher_attendance',
            date: row.date,
            teacherId: row.teacherId,
            className: row.className,
            subject: row.subject
          });
        }
      });
      actTd.append(delBtn);

      tr.append(
        dtTd,
        el('td', 'col-left', row.teacherName || '—'),
        el('td', 'col-left', row.className || '—'),
        el('td', 'col-left', formatTeacherLogSubject(row)),
        presTd,
        el('td', 'col-left', row.topic || '—'),
        actTd
      );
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

  function renderAdminCodes() {
    const ac = portalData.adminConfig || {parentCode: '', teacherPin: ''};
    $('admPreviewShareWarn').hidden = !demoMode;
    $('shareParentCodeDisplay').textContent = 'Code: ' + ac.parentCode;
    $('shareParentUrlDisplay').textContent = buildShareUrl('parent', ac.parentCode || '');
    $('shareTeacherPinDisplay').textContent = 'Code: ' + ac.teacherPin;
    $('shareTeacherUrlDisplay').textContent = buildShareUrl('teacher', ac.teacherPin || '');
    $('admParentCode').value = ac.parentCode;
    $('admTeacherPin').value = ac.teacherPin;
    $('admNewAdminPin').value = '';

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

  $('copyParentLinkBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    copyText(buildShareUrl('parent', ac.parentCode || ''), e.currentTarget);
  });

  $('copyParentMsgBtn').addEventListener('click', e => {
    const ac = portalData.adminConfig || {};
    const oneTap = buildShareUrl('parent', ac.parentCode || '');
    const manual = buildManualUrl('parent');
    const msg = 'Ascend Coaching Institute — Student Attendance Portal\n' +
      '1-Tap Direct Link: ' + oneTap + '\n' +
      '(Or open ' + manual + ' and enter Access Code: ' + (ac.parentCode || '') + ')';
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

  // Admin Tab 3: Holidays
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

  // Admin Tab 4: Marks
  function renderAdminMarks() {
    const classes = activeClassesForTeaching();
    const clsSel = $('admMkClass');
    const subSel = $('admMkSubject');
    clsSel.replaceChildren();
    if (!classes.length) {
      clsSel.append(new Option('Add students first', ''));
      subSel.replaceChildren(new Option('—', ''));
      $('admMarksEntryList').replaceChildren(el('div', 'att-empty', 'Add students in "1. Students & Batches" first.'));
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
    const existingBar = $('admExistingTestsBar');
    if (existingBar) {
      const seenTests = [];
      (portalData.marks || []).forEach(m => {
        if (m.className === cObj.name && m.subject === subject && !seenTests.some(t => t.testName.toLowerCase() === m.testName.toLowerCase())) {
          seenTests.push({testName: m.testName, maxMarks: m.maxMarks || '', date: m.date || ''});
        }
      });
      existingBar.replaceChildren();
      if (seenTests.length) {
        existingBar.hidden = false;
        existingBar.append(el('span', '', 'Saved tests in ' + subject + ' (tap to edit):'));
        seenTests.forEach(t => {
          const chip = el('button', 'att-filter-chip', t.testName + (t.maxMarks ? ' (/' + t.maxMarks + ')' : ''));
          chip.type = 'button';
          chip.addEventListener('click', () => {
            $('admMkTest').value = t.testName;
            $('admMkMax').value = t.maxMarks;
            if (t.date) $('admMkDate').value = t.date;
            renderAdminMarksRoster(cObj, subject);
          });
          existingBar.append(chip);
        });
      } else {
        existingBar.hidden = true;
      }
    }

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

  $('admMkTest').addEventListener('input', () => {
    const classes = activeClassesForTeaching();
    const cObj = classes.find(c => c.name === $('admMkClass').value);
    if (cObj) renderAdminMarksRoster(cObj, $('admMkSubject').value);
  });

  $('admMkClass').addEventListener('change', e => {
    e.target.dataset.cur = e.target.value;
    if ($('admMarksSaveAlert')) showAlert($('admMarksSaveAlert'), '', '');
    renderAdminMarks();
  });
  $('admMkSubject').addEventListener('change', e => {
    e.target.dataset.cur = e.target.value;
    if ($('admMarksSaveAlert')) showAlert($('admMarksSaveAlert'), '', '');
    renderAdminMarks();
  });

  $('admSaveMarksBtn').addEventListener('click', async () => {
    if ($('admMarksSaveAlert')) showAlert($('admMarksSaveAlert'), '', '');
    const entries = Array.from(document.querySelectorAll('#admMarksEntryList .att-mk-grid')).map(r => ({
      studentId: r.dataset.studentId,
      score: r.querySelector('.mk-score').value.trim(),
      remarks: r.querySelector('.mk-rem').value.trim()
    }));
    const res = await runAdminMutation({
      action: 'save_marks',
      className: $('admMkClass').value,
      subject: $('admMkSubject').value,
      testName: $('admMkTest').value.trim(),
      maxMarks: $('admMkMax').value.trim(),
      date: $('admMkDate').value,
      entries: entries
    });
    if ($('admMarksSaveAlert') && res) {
      if (res.ok) showAlert($('admMarksSaveAlert'), 'ok', res.notice || 'Saved test marks.');
      else showAlert($('admMarksSaveAlert'), 'error', res.message || 'Could not save test marks.');
    }
  });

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
      tTab = btn.dataset.teacherTab;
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
    if (!card || !pills) return;
    pills.replaceChildren();
    const pairs = [];
    classes.forEach(c => {
      (c.subjects || []).forEach(sub => {
        pairs.push({className: c.name, subject: sub, dailyOnly: isDailyOnlyBatch(c)});
      });
    });

    if (!portalData.activeTeacher || pairs.length <= 1) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    pairs.forEach(p => {
      const active = p.className === tClass && p.subject === tSubject;
      const lbl = p.dailyOnly ? p.className : (p.className.replace(' · Winter Crash Course', '') + ' · ' + p.subject);
      const b = el('button', 'att-pill' + (active ? ' is-active' : ''), lbl);
      b.type = 'button';
      b.addEventListener('click', () => {
        tClass = p.className;
        tSubject = p.subject;
        rememberSelection(tClass, tSubject);
        clearTeacherAlerts();
        renderTeacherView();
      });
      pills.append(b);
    });
  }

  function renderTeacherView() {
    if (!portalData) return;
    const me = portalData.activeTeacher || null;
    const sess = 'FACULTY PORTAL · SESSION ' + (portalData.sessionLabel || '2026–27');
    $('attTeacherSession').textContent = sess;

    if (me) {
      $('attTeacherHeading').textContent = formatTeacherLabel(me);
      $('attTeacherSubheading').textContent = (me.subjectsText ? (me.subjectsText + ' · ') : '') +
        'Tap P (Present) or A (Absent) for each student and press Save Attendance (your teacher attendance is marked automatically).';
    } else {
      $('attTeacherHeading').textContent = 'Mark Attendance & Subject Marks';
      $('attTeacherSubheading').textContent = 'Tap P (Present) or A (Absent) for each student — all start P by default — then press Save Attendance.';
    }

    const hasMyLog = Boolean(me) || unlockedRole === 'admin';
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

  function renderTeacherAttendanceTab(classes) {
    const dateInput = $('attMarkDate');
    const classSel = $('attMarkClass');
    const subjSel = $('attMarkSubject');
    const tchrSel = $('attMarkTeacher');

    dateInput.value = tDate;
    classSel.replaceChildren();
    if (!classes.length) {
      classSel.append(new Option('No classes assigned yet', ''));
      subjSel.replaceChildren(new Option('—', ''));
      if (tchrSel) tchrSel.replaceChildren(new Option('—', ''));
      $('attMarkRollWrap').hidden = true;
      showAlert($('attMarkHolidayNotice'), 'warn', 'No classes or students available yet. Open "3. Students" to add students.');
      return;
    }

    classes.forEach(c => classSel.append(new Option(c.name, c.name, c.name === tClass, c.name === tClass)));
    const cObj = classes.find(c => c.name === tClass) || classes[0];
    const dailyOnly = isDailyOnlyBatch(cObj);
    subjSel.replaceChildren();
    (cObj.subjects || []).forEach(s => subjSel.append(new Option(s, s, s === tSubject, s === tSubject)));
    if ($('attMarkSubjectWrap')) $('attMarkSubjectWrap').hidden = dailyOnly;
    if ($('attTeacherControlsGrid')) $('attTeacherControlsGrid').classList.toggle('is-four', !dailyOnly);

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
    const me = portalData.activeTeacher || null;
    const myTeacherLog = me
      ? ((portalData.teacherAttendance || []).find(ta =>
          ta.date === tDate && ta.className === tClass && ta.subject === tSubject && ta.teacherId === me.id
        ) || null)
      : null;
    tHasSavedRecord = me ? Boolean(myTeacherLog) : Boolean(rec);
    tAbsentSet = new Set(rec ? rec.absentIds : []);
    $('attMarkNote').value = me
      ? (myTeacherLog ? (myTeacherLog.topic || '') : '')
      : (rec && rec.topic !== undefined ? rec.topic : parsedNote.topic);
    renderTeacherTapList(cObj);
  }

  function renderTeacherTapList(cObj) {
    const classes = classesForTeacherPortal();
    const cls = cObj || classes.find(c => c.name === tClass);
    if (!cls) return;
    const enrolled = (cls.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
    const listEl = $('attTapList');
    listEl.replaceChildren();

    const absentCount = enrolled.filter(s => tAbsentSet.has(s.id)).length;
    const presentCount = enrolled.length - absentCount;

    $('attMarkCounts').replaceChildren(
      el('span', 'cnt-chip', enrolled.length + ' Enrolled'),
      el('span', 'cnt-chip p', presentCount + ' Present'),
      el('span', 'cnt-chip a', absentCount + ' Absent')
    );

    $('attSavedState').textContent = tHasSavedRecord ? '✓ Student & Teacher Attendance Recorded (tap Save to update)' : '';
    $('attResetPresentBtn').hidden = absentCount === 0;
    $('attClearDateBtn').hidden = !tHasSavedRecord;

    enrolled.forEach((stu, idx) => {
      const isAbs = tAbsentSet.has(stu.id);
      const row = el('div', 'att-tap-row' + (isAbs ? ' is-absent' : ''));
      const left = el('div', 'att-tap-left');
      const nameSpan = el('span', 'att-tap-name', stu.name);
      const ctxTag = studentContextTagText(stu);
      if (ctxTag) nameSpan.append(el('span', 'att-grade-tag', ctxTag));
      left.append(el('span', 'att-tap-num', String(idx + 1).padStart(2, '0')), nameSpan);

      const paGroup = el('div', 'att-pa-group');
      paGroup.setAttribute('role', 'group');
      paGroup.setAttribute('aria-label', 'Attendance for ' + stu.name);

      const pBtn = el('button', 'att-pa-btn is-p' + (!isAbs ? ' is-selected' : ''), 'P');
      pBtn.type = 'button';
      pBtn.title = 'Mark Present';
      pBtn.setAttribute('aria-pressed', String(!isAbs));
      pBtn.addEventListener('click', () => {
        if (tAbsentSet.has(stu.id)) {
          tAbsentSet.delete(stu.id);
          if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
          renderTeacherTapList(cls);
        }
      });

      const aBtn = el('button', 'att-pa-btn is-a' + (isAbs ? ' is-selected' : ''), 'A');
      aBtn.type = 'button';
      aBtn.title = 'Mark Absent';
      aBtn.setAttribute('aria-pressed', String(isAbs));
      aBtn.addEventListener('click', () => {
        if (!tAbsentSet.has(stu.id)) {
          tAbsentSet.add(stu.id);
          if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
          renderTeacherTapList(cls);
        }
      });

      paGroup.append(pBtn, aBtn);
      row.append(left, paGroup);
      listEl.append(row);
    });
  }

  $('attMarkDate').addEventListener('change', e => {
    tDate = e.target.value;
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attMarkClass').addEventListener('change', e => {
    tClass = e.target.value;
    const cls = classesForTeacherPortal().find(c => c.name === tClass);
    tSubject = cls && cls.subjects[0] ? cls.subjects[0] : '';
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attMarkSubject').addEventListener('change', e => {
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('attResetPresentBtn').addEventListener('click', () => {
    tAbsentSet.clear();
    if ($('tAttSaveAlert')) showAlert($('tAttSaveAlert'), '', '');
    renderTeacherTapList();
  });

  async function submitTeacherMark(clearFlag) {
    if (busy || !portalData) return;
    busy = true;
    const saveBtn = $('attSaveBtn');
    const attAlertBox = $('tAttSaveAlert') || $('attTeacherAlert');
    saveBtn.disabled = true;
    saveBtn.textContent = clearFlag ? 'Clearing...' : 'Saving...';
    clearTeacherAlerts();

    const me = portalData.activeTeacher || null;
    const chosenTeacherName = me ? me.name : ($('attMarkTeacher') ? $('attMarkTeacher').value : '');
    const chosenTeacherObj = me || getTeachers().find(t => t.name === chosenTeacherName) || null;
    const rawTopic = $('attMarkNote').value.trim();
    const finalNote = composeTeacherNote(chosenTeacherName, rawTopic);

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
    saveBtn.textContent = 'Save Attendance';

    if (!res || !res.ok) {
      showAlert(attAlertBox, 'error', (res && res.message) || 'Could not save attendance.');
      return;
    }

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

  // Teacher Tab 2: Easy Test / Exam Marks Entry (Date, Total Marks, Marks Obtained)
  function renderTeacherMarksTab(classes) {
    const clsSel = $('tMkClass');
    const subSel = $('tMkSubject');
    clsSel.replaceChildren();
    subSel.replaceChildren();

    if (!classes.length) {
      clsSel.append(new Option('No classes assigned', ''));
      subSel.append(new Option('—', ''));
      $('tMarksEntryList').replaceChildren(el('div', 'att-empty', 'Add students in "3. Students" first.'));
      $('tExistingTestsBar').hidden = true;
      $('tDeleteTestBtn').hidden = true;
      return;
    }

    classes.forEach(c => clsSel.append(new Option(c.name, c.name, c.name === tClass, c.name === tClass)));
    const cObj = classes.find(c => c.name === tClass) || classes[0];
    const dailyOnly = isDailyOnlyBatch(cObj);
    (cObj.subjects || []).forEach(s => subSel.append(new Option(s, s, s === tSubject, s === tSubject)));
    if ($('tMkSubjectWrap')) $('tMkSubjectWrap').hidden = dailyOnly;
    if ($('tMarksControlsGrid')) $('tMarksControlsGrid').classList.toggle('is-five', !dailyOnly);
    if ($('tMarksControlsGrid')) $('tMarksControlsGrid').classList.toggle('is-four', dailyOnly);

    if (!$('tMkDate').value) {
      $('tMkDate').value = portalData.today || new Date().toISOString().slice(0, 10);
    }

    renderTeacherMarksRoster(cObj, tSubject);
  }

  function renderTeacherMarksRoster(cObj, subject) {
    const existingBar = $('tExistingTestsBar');
    const dailyOnly = isDailyOnlyBatch(cObj);
    const me = portalData.activeTeacher || null;
    const seenTests = [];
    (portalData.marks || []).forEach(m => {
      if (dailyOnly && me && m.teacherId && m.teacherId !== me.id) return;
      if (m.className === cObj.name && m.subject === subject && !seenTests.some(t => t.testName.toLowerCase() === m.testName.toLowerCase())) {
        seenTests.push({testName: m.testName, maxMarks: m.maxMarks || '', date: m.date || ''});
      }
    });
    seenTests.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    existingBar.replaceChildren();
    const curTestInput = $('tMkTest').value.trim();
    const matchedSaved = curTestInput
      ? seenTests.find(t => t.testName.toLowerCase() === curTestInput.toLowerCase())
      : null;
    tLoadedExistingTest = matchedSaved ? matchedSaved.testName : '';
    $('tDeleteTestBtn').hidden = !tLoadedExistingTest;

    if (seenTests.length) {
      existingBar.hidden = false;
      existingBar.append(el('span', '', 'Saved Tests (tap to view or edit):'));
      seenTests.forEach(t => {
        const isCurrent = tLoadedExistingTest && t.testName.toLowerCase() === tLoadedExistingTest.toLowerCase();
        const dtPart = t.date ? (' · ' + shortDateParts(t.date).dayMonth) : '';
        const mxPart = t.maxMarks ? (' (Total ' + t.maxMarks + ')') : '';
        const chip = el('button', 'att-filter-chip' + (isCurrent ? ' is-active' : ''), t.testName + dtPart + mxPart);
        chip.type = 'button';
        chip.addEventListener('click', () => {
          $('tMkTest').value = t.testName;
          $('tMkMax').value = t.maxMarks;
          if (t.date) $('tMkDate').value = t.date;
          renderTeacherMarksRoster(cObj, subject);
        });
        existingBar.append(chip);
      });
    } else {
      existingBar.hidden = true;
    }

    const box = $('tMarksEntryList');
    box.replaceChildren();
    const enrolled = (cObj.students || []).filter(s => s.subjects.indexOf(subject) !== -1);
    if (!enrolled.length) {
      box.append(el('div', 'att-empty', 'No students listed in this subject yet. Open "3. Students" to add students.'));
      return;
    }

    const head = el('div', 'att-tmk-head');
    head.append(
      el('span', '', '#'),
      el('span', '', 'Student Name'),
      el('span', '', 'Marks Obtained'),
      el('span', '', 'Remark (Optional)')
    );
    box.append(head);

    const curMaxStr = $('tMkMax').value.trim();
    const testKey = curTestInput.toLowerCase();

    enrolled.forEach((stu, idx) => {
      const existing = testKey
        ? (portalData.marks || []).find(m =>
            m.className === cObj.name &&
            m.subject === subject &&
            m.testName.toLowerCase() === testKey &&
            m.studentId === stu.id &&
            !(dailyOnly && me && m.teacherId && m.teacherId !== me.id)
          )
        : null;

      const row = el('div', 'att-tmk-row');
      row.dataset.studentId = stu.id;
      row.dataset.studentName = stu.name;

      const numSpan = el('span', 'att-tap-num', String(idx + 1).padStart(2, '0'));
      const nmStrong = el('strong', '', stu.name);
      nmStrong.style.fontSize = '14px';
      const ctxTag = studentContextTagText(stu);
      if (ctxTag) nmStrong.append(el('span', 'att-grade-tag', ctxTag));

      const scoreWrap = el('div', 'att-tmk-score-wrap');
      const scInp = document.createElement('input');
      scInp.type = 'text';
      scInp.inputMode = 'decimal';
      scInp.className = 'tmk-score';
      scInp.placeholder = 'Marks';
      scInp.value = existing ? existing.score : '';

      const ofSpan = el('span', 'att-tmk-of', curMaxStr ? ('/ ' + curMaxStr) : '');
      const liveBadgeWrap = el('span');

      function refreshLiveScoreState() {
        const mxVal = $('tMkMax').value.trim();
        ofSpan.textContent = mxVal ? ('/ ' + mxVal) : '';
        liveBadgeWrap.replaceChildren();
        scInp.classList.remove('is-over');
        const raw = scInp.value.trim();
        if (!raw) return;
        if (/^(ab|absent)$/i.test(raw)) {
          liveBadgeWrap.append(el('span', 'att-status-word a', 'AB'));
          return;
        }
        const sNum = Number(raw);
        const mNum = Number(mxVal);
        if (Number.isFinite(sNum) && Number.isFinite(mNum) && mNum > 0) {
          if (sNum > mNum || sNum < 0) {
            scInp.classList.add('is-over');
          } else {
            const pct = Math.round((sNum / mNum) * 100);
            const cls = pct >= 80 ? 'pct-pill good' : pct < 50 ? 'pct-pill low' : 'pct-pill';
            liveBadgeWrap.append(el('span', cls, pct + '%'));
          }
        }
      }

      scInp.addEventListener('input', () => {
        if ($('tMarksSaveAlert')) showAlert($('tMarksSaveAlert'), '', '');
        refreshLiveScoreState();
      });
      refreshLiveScoreState();
      scoreWrap.append(scInp, ofSpan, liveBadgeWrap);

      const rmInp = document.createElement('input');
      rmInp.type = 'text';
      rmInp.className = 'att-tmk-rem tmk-rem';
      rmInp.placeholder = 'Remark (optional)';
      rmInp.value = existing ? (existing.remarks || '') : '';

      row.append(numSpan, nmStrong, scoreWrap, rmInp);
      box.append(row);
    });
  }

  $('tMkClass').addEventListener('change', e => {
    tClass = e.target.value;
    const cls = classesForTeacherPortal().find(c => c.name === tClass);
    tSubject = cls && cls.subjects[0] ? cls.subjects[0] : '';
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('tMkSubject').addEventListener('change', e => {
    tSubject = e.target.value;
    rememberSelection(tClass, tSubject);
    clearTeacherAlerts();
    renderTeacherView();
  });

  $('tMkMax').addEventListener('input', () => {
    const mxVal = $('tMkMax').value.trim();
    document.querySelectorAll('#tMarksEntryList .att-tmk-row').forEach(r => {
      const inp = r.querySelector('.tmk-score');
      if (inp) inp.dispatchEvent(new Event('input'));
      const ofEl = r.querySelector('.att-tmk-of');
      if (ofEl) ofEl.textContent = mxVal ? ('/ ' + mxVal) : '';
    });
  });

  $('tMkTest').addEventListener('input', () => {
    const cObj = classesForTeacherPortal().find(c => c.name === tClass);
    if (cObj) renderTeacherMarksRoster(cObj, tSubject);
  });

  $('tNewTestClearBtn').addEventListener('click', () => {
    $('tMkTest').value = '';
    $('tMkMax').value = '';
    $('tMkDate').value = portalData.today || new Date().toISOString().slice(0, 10);
    tLoadedExistingTest = '';
    clearTeacherAlerts();
    const cObj = classesForTeacherPortal().find(c => c.name === tClass);
    if (cObj) renderTeacherMarksRoster(cObj, tSubject);
    $('tMkMax').focus();
  });

  $('tSaveMarksBtn').addEventListener('click', async () => {
    if (busy || !portalData) return;
    const mkAlertBox = $('tMarksSaveAlert') || $('attTeacherAlert');
    const maxMarks = $('tMkMax').value.trim();
    const dateVal = $('tMkDate').value || portalData.today || new Date().toISOString().slice(0, 10);
    if (!maxMarks || Number(maxMarks) <= 0) {
      showAlert(mkAlertBox, 'error', 'Please enter Total Marks (e.g. 20, 50, 80) before saving.');
      $('tMkMax').focus();
      return;
    }

    let testName = $('tMkTest').value.trim();
    if (!testName) {
      const dp = shortDateParts(dateVal);
      const me = portalData.activeTeacher || null;
      const subPrefix = (isDailyOnlySubjectName(tSubject) && me && me.subjectsText) ? (me.subjectsText + ' · ') : '';
      testName = subPrefix + 'Test (' + dp.dayMonth + ')';
      $('tMkTest').value = testName;
    }

    const rows = Array.from(document.querySelectorAll('#tMarksEntryList .att-tmk-row'));
    const numMax = Number(maxMarks);
    const entries = [];
    for (const r of rows) {
      const sc = r.querySelector('.tmk-score').value.trim();
      const rm = r.querySelector('.tmk-rem').value.trim();
      if (sc && !/^(ab|absent)$/i.test(sc)) {
        const sNum = Number(sc);
        if (!Number.isFinite(sNum) || sNum < 0 || sNum > numMax) {
          showAlert(mkAlertBox, 'error', 'Check marks for ' + r.dataset.studentName + ': "' + sc + '" must be between 0 and Total Marks (' + maxMarks + '), or AB.');
          return;
        }
      }
      entries.push({studentId: r.dataset.studentId, score: sc, remarks: rm});
    }

    busy = true;
    $('tSaveMarksBtn').disabled = true;
    $('tSaveMarksBtn').textContent = 'Saving...';
    clearTeacherAlerts();

    const res = await apiPost({
      action: 'save_marks',
      code: activeCode,
      className: tClass,
      subject: tSubject,
      date: dateVal,
      maxMarks: maxMarks,
      testName: testName,
      entries: entries
    });

    busy = false;
    $('tSaveMarksBtn').disabled = false;
    $('tSaveMarksBtn').textContent = 'Save Marks';

    if (!res || !res.ok) {
      showAlert(mkAlertBox, 'error', (res && res.message) || 'Could not save marks.');
      return;
    }
    if (res.savedTestName) $('tMkTest').value = res.savedTestName;
    applyPortalData(res, false);
    showAlert(mkAlertBox, 'ok', res.notice || 'Saved test marks.');
  });

  $('tDeleteTestBtn').addEventListener('click', async () => {
    if (busy || !tLoadedExistingTest) return;
    if (!window.confirm('Delete all saved marks for "' + tLoadedExistingTest + '"?')) return;
    const mkAlertBox = $('tMarksSaveAlert') || $('attTeacherAlert');
    busy = true;
    clearTeacherAlerts();
    const res = await apiPost({
      action: 'delete_test_marks',
      code: activeCode,
      className: tClass,
      subject: tSubject,
      testName: tLoadedExistingTest
    });
    busy = false;
    if (!res || !res.ok) {
      showAlert(mkAlertBox, 'error', (res && res.message) || 'Could not delete test.');
      return;
    }
    $('tMkTest').value = '';
    $('tMkMax').value = '';
    applyPortalData(res, false);
    showAlert(mkAlertBox, 'ok', res.notice || 'Deleted test marks.');
  });

  // Teacher Tab 3: Add or Remove Students in Teacher's Subject List
  function renderTeacherStudentsTab(classes) {
    const clsSel = $('tStuClass');
    const subSel = $('tStuSubject');
    const box = $('tStudentsRosterBox');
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
    const availSubs = (portalData.activeTeacher ? cObj.subjects : (cObj.allSubjects || cObj.subjects)) || [];
    availSubs.forEach(s => subSel.append(new Option(s, s, s === tSubject, s === tSubject)));
    if ($('tStuSubjectWrap')) $('tStuSubjectWrap').hidden = dailyOnly;
    if ($('tStuSelectGrid')) $('tStuSelectGrid').style.gridTemplateColumns = dailyOnly ? '1fr' : '1fr 1fr';

    const scopeTitle = dailyOnly ? cObj.name : (cObj.name + ' · ' + tSubject);
    $('tStuAddHeading').textContent = 'Add Student(s) to ' + scopeTitle;

    const enrolled = (cObj.students || []).filter(s => s.subjects.indexOf(tSubject) !== -1);
    $('tStuListHeading').textContent = scopeTitle + ' (' + enrolled.length + (enrolled.length === 1 ? ' Student)' : ' Students)');

    if (!enrolled.length) {
      box.append(el('div', 'att-empty', 'No students in ' + scopeTitle + ' yet. Add student names above.'));
      return;
    }

    const wrap = el('div', 'att-table-wrap');
    const tbl = el('table', 'att-table');
    const thead = el('thead');
    const hr = el('tr');
    hr.append(
      el('th', 'col-idx', '#'),
      el('th', 'col-name', 'Student Name'),
      el('th', 'col-left', dailyOnly ? 'Attendance Mode' : 'Subject'),
      el('th', '', 'Action')
    );
    thead.append(hr);

    const tbody = el('tbody');
    enrolled.forEach((stu, idx) => {
      const tr = el('tr');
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
        const res = await apiPost({
          action: 'teacher_remove_student',
          code: activeCode,
          studentId: stu.id,
          className: cObj.name,
          subject: tSubject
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
        el('td', 'col-left', modeText),
        actTd
      );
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
    const res = await apiPost({
      action: 'teacher_add_students',
      code: activeCode,
      className: tClass,
      subject: tSubject,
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
      el('th', 'col-left', 'Topic Covered')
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
      tr.append(
        el('td', 'col-idx', String(idx + 1).padStart(2, '0')),
        dtTd,
        el('td', 'col-left', l.className || '—'),
        el('td', 'col-left', formatTeacherLogSubject(l)),
        stTd,
        el('td', 'col-left', l.topic || '—')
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
    const nextObj = classes.find(x => x.name === pClass);
    if (pSubject !== '__ALL__' && (!nextObj || nextObj.subjects.indexOf(pSubject) === -1)) {
      pSubject = '__ALL__';
    }
    rememberSelection(pClass, pSubject === '__ALL__' ? '' : pSubject);
    renderParentView();
  });

  $('attParentStudentSelect').addEventListener('change', e => {
    pStudentId = e.target.value;
    pProfileSub = '__ALL__';
    renderParentView();
  });

  $('attSearchInput').addEventListener('input', e => {
    pSearch = e.target.value.trim().toLowerCase();
    renderParentTable();
  });

  function openStudentProfile(studentId) {
    pStudentId = studentId;
    pProfileSub = pSubject !== '__ALL__' ? pSubject : '__ALL__';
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

  function renderParentView() {
    if (!portalData) return;
    document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(b => {
      b.classList.toggle('is-active', b.dataset.tab === pTab);
    });

    $('attParentHeading').textContent = pTab === 'marks' ? 'Subject-Wise Test Marks' : 'Student Attendance';
    $('attParentSubheading').textContent = pTab === 'marks'
      ? 'Track subject-wise test scores and remarks across the batch or for an individual student.'
      : 'Track subject-wise summary and date-wise daily attendance records.';

    const classes = activeClassesForTeaching();
    const clsSel = $('attParentClassSelect');
    const stuSel = $('attParentStudentSelect');
    const subjPills = $('attSubjectPills');
    clsSel.replaceChildren();
    stuSel.replaceChildren();
    subjPills.replaceChildren();

    if (!classes.length) {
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
      $('attTableCard').hidden = true;
      $('attStudentProfileWrap').hidden = false;
      const stu = cObj.students.find(s => s.id === pStudentId);
      renderStudentCompleteProfile(cObj, stu);
      return;
    }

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
  // A. Individual Student Complete Report (Subject-Wise + Date-Wise + Marks)
  // -------------------------------------------------------------------------
  function renderStudentCompleteProfile(cObj, stu) {
    const container = $('attStudentProfileWrap');
    container.replaceChildren();
    if (!stu) return;

    const stuSubjects = cObj.subjects.filter(sub => stu.subjects.indexOf(sub) !== -1);
    const batchRecords = (portalData.records || []).filter(r => r.className === cObj.name && stu.subjects.indexOf(r.subject) !== -1);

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

    const stuMarks = (portalData.marks || []).filter(m => m.className === cObj.name && m.studentId === stu.id);
    let mkObt = 0, mkMax = 0;
    stuMarks.forEach(m => {
      const p = parseNumericScore(m.score, m.maxMarks);
      if (p && !p.absent && !p.textOnly) { mkObt += p.score; mkMax += p.max; }
    });
    const mkAvgPct = mkMax > 0 ? Math.round((mkObt / mkMax) * 100) : null;
    const overallPct = totalHeld > 0 ? Math.round((totalPres / totalHeld) * 100) : null;

    // 1. Summary Card
    const dailyOnly = isDailyOnlyBatch(cObj);
    const headCard = el('div', 'att-card');
    const topRow = el('div', 'att-profile-top');
    const infoLeft = el('div');
    const profileSubtitle = dailyOnly
      ? [cObj.name, stu.gradeLabel || '', 'Daily Attendance (1-to-1)', stu.optedSubjects ? ('Opted: ' + stu.optedSubjects) : ''].filter(Boolean).join(' · ')
      : [cObj.name, stu.gradeLabel || '', 'Enrolled in: ' + stuSubjects.join(', ')].filter(Boolean).join(' · ');
    infoLeft.append(
      el('span', 'eyebrow', 'INDIVIDUAL STUDENT RECORD'),
      el('h2', 'att-profile-name', stu.name),
      el('div', 'att-profile-sub', profileSubtitle)
    );
    const rightBtns = el('div', 'att-btn-group');
    const backBtn = el('button', 'att-sm-btn', '← Back to Full Batch');
    backBtn.type = 'button';
    backBtn.addEventListener('click', () => {
      pStudentId = '';
      renderParentView();
    });
    const printBtn = el('button', 'att-sm-btn', 'Print Report');
    printBtn.type = 'button';
    printBtn.addEventListener('click', () => window.print());
    rightBtns.append(backBtn, printBtn);
    topRow.append(infoLeft, rightBtns);

    let stuFacultyBar = null;
    if (Array.isArray(stu.studentTeachers) && stu.studentTeachers.length > 0) {
      stuFacultyBar = el('div', 'att-faculty-strip');
      stuFacultyBar.style.marginTop = '12px';
      stuFacultyBar.style.marginBottom = '4px';
      stuFacultyBar.append(el('span', 'att-faculty-strip-label', 'Assigned Faculty:'));
      stu.studentTeachers.forEach(st => {
        const tObj = getTeachers().find(x => x.id === st.teacherId) || {name: st.teacherName || 'Teacher', qualification: ''};
        const chip = el('span', 'att-faculty-chip');
        if (st.subjects) chip.append(el('b', '', st.subjects + ':'));
        chip.append(makeTeacherDom(tObj));
        stuFacultyBar.append(chip);
      });
    }

    const statGrid = el('div', 'att-stat-grid');
    const s1 = el('div', 'att-stat-box' + (overallPct !== null && overallPct >= 75 ? ' is-good' : ''));
    s1.append(
      el('span', '', 'Overall Attendance'),
      el('strong', '', overallPct !== null ? overallPct + '%' : '—'),
      el('small', '', totalHeld
        ? (totalPres + ' of ' + totalHeld + (dailyOnly ? ' days attended' : ' classes attended'))
        : (dailyOnly ? 'No attendance days recorded yet' : 'No classes recorded yet'))
    );

    const s2 = el('div', 'att-stat-box');
    s2.append(
      el('span', '', dailyOnly ? 'Days Present' : 'Classes Present'),
      el('strong', '', String(totalPres)),
      el('small', '', dailyOnly
        ? 'Daily attendance'
        : ('Across ' + stuSubjects.length + (stuSubjects.length === 1 ? ' subject' : ' subjects')))
    );

    const totalAbs = totalHeld - totalPres;
    const s3 = el('div', 'att-stat-box' + (totalAbs > 0 ? ' is-absent' : ''));
    s3.append(
      el('span', '', dailyOnly ? 'Days Absent' : 'Classes Absent'),
      el('strong', '', String(totalAbs)),
      el('small', '', totalAbs === 0 ? 'Zero absences recorded' : (dailyOnly ? 'Missed days' : 'Missed classes'))
    );

    const s4 = el('div', 'att-stat-box');
    s4.append(
      el('span', '', 'Test Performance'),
      el('strong', '', mkAvgPct !== null ? mkAvgPct + '%' : (stuMarks.length ? stuMarks.length + ' Test(s)' : '—')),
      el('small', '', stuMarks.length ? (stuMarks.length + (stuMarks.length === 1 ? ' test posted' : ' tests posted')) : 'No test marks posted yet')
    );
    statGrid.append(s1, s2, s3, s4);
    if (stuFacultyBar) headCard.append(topRow, stuFacultyBar, statGrid);
    else headCard.append(topRow, statGrid);
    container.append(headCard);

    if (pTab === 'marks') {
      renderStudentSubjectMarksSection(container, cObj, stu, stuSubjects, stuMarks);
      return;
    }

    // 2. Subject-Wise Attendance Cards (omitted for One-to-One / Daily-Only students!)
    if (!dailyOnly) {
      const subCard = el('div', 'att-card');
      const subHead = el('div', 'att-row-between');
      subHead.style.marginBottom = '12px';
      subHead.append(
        el('h3', 'att-sec-title', 'Subject-Wise Attendance'),
        el('span', 'att-help-line', 'Tap any subject card to filter the date-wise attendance log below')
      );
      subHead.querySelector('.att-sec-title').style.margin = '0';

      const subGrid = el('div', 'att-subj-grid');
      subStats.forEach(st => {
        const item = el('div', 'att-subj-card' + (pProfileSub === st.subject ? ' is-selected' : ''));
        const top = el('div', 'att-subj-card-top');
        top.append(el('b', '', st.subject), makePctBadge(st.present, st.held));
        const matchedTeachers = teachersForClassSubject(cObj, st.subject);
        let tchrLine = null;
        if (matchedTeachers.length) {
          tchrLine = el('div', 'att-subj-teacher', matchedTeachers.map(m => formatTeacherLabel(m.teacher)).join(' · '));
        }
        const track = el('div', 'att-prog-track');
        const fill = el('div', 'att-prog-fill' + (st.pct !== null && st.pct < 65 ? ' low' : (st.pct !== null && st.pct < 80 ? ' mid' : '')));
        fill.style.width = (st.pct !== null ? st.pct : 0) + '%';
        track.append(fill);
        const meta = el('div', 'att-subj-card-meta');
        meta.append(
          el('span', '', st.held ? (st.present + ' Present · ' + st.absent + ' Absent') : 'No classes recorded yet'),
          el('span', '', st.held + (st.held === 1 ? ' Class' : ' Classes'))
        );
        if (tchrLine) item.append(top, tchrLine, track, meta);
        else item.append(top, track, meta);
        item.addEventListener('click', () => {
          pProfileSub = pProfileSub === st.subject ? '__ALL__' : st.subject;
          renderStudentCompleteProfile(cObj, stu);
        });
        subGrid.append(item);
      });
      subCard.append(subHead, subGrid);
      container.append(subCard);
    }

    // 3. Date-Wise Attendance Log
    const dateCard = el('div', 'att-card');
    const dateTop = el('div', 'att-row-between');
    dateTop.style.marginBottom = '12px';
    const dTitle = el('h3', 'att-sec-title', dailyOnly ? 'Date-Wise Daily Attendance Record' : 'Date-Wise Attendance Record');
    dTitle.style.margin = '0';
    dateTop.append(dTitle);
    if (!dailyOnly) {
      const dPills = el('div', 'att-pill-row');
      const allChip = el('button', 'att-filter-chip' + (pProfileSub === '__ALL__' ? ' is-active' : ''), 'All Subjects');
      allChip.type = 'button';
      allChip.addEventListener('click', () => { pProfileSub = '__ALL__'; renderStudentCompleteProfile(cObj, stu); });
      dPills.append(allChip);
      stuSubjects.forEach(sub => {
        const ch = el('button', 'att-filter-chip' + (pProfileSub === sub ? ' is-active' : ''), sub);
        ch.type = 'button';
        ch.addEventListener('click', () => { pProfileSub = sub; renderStudentCompleteProfile(cObj, stu); });
        dPills.append(ch);
      });
      dateTop.append(dPills);
    }
    dateCard.append(dateTop);

    const filteredRecs = batchRecords
      .filter(r => dailyOnly || pProfileSub === '__ALL__' || r.subject === pProfileSub)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject));

    if (!filteredRecs.length) {
      dateCard.append(el('div', 'att-empty', 'No date-wise attendance records yet' + (!dailyOnly && pProfileSub !== '__ALL__' ? ' for ' + pProfileSub : '') + '.'));
    } else {
      const tWrap = el('div', 'att-table-wrap');
      const tbl = el('table', 'att-table');
      const thead = el('thead');
      const hr = el('tr');
      if (dailyOnly) {
        hr.append(
          el('th', 'col-left', 'Date'),
          el('th', '', 'Status'),
          el('th', 'col-left', 'Teacher / Note')
        );
      } else {
        hr.append(
          el('th', 'col-left', 'Date'),
          el('th', 'col-left', 'Subject'),
          el('th', '', 'Status'),
          el('th', 'col-left', 'Teacher / Topic Note')
        );
      }
      thead.append(hr);
      const tbody = el('tbody');
      filteredRecs.forEach(r => {
        const isAbs = r.absentIds.indexOf(stu.id) !== -1;
        const tr = el('tr');
        const dtTd = el('td', 'col-left');
        dtTd.style.whiteSpace = 'nowrap';
        dtTd.textContent = humanDate(r.date);
        const stTd = el('td');
        stTd.append(el('span', 'att-status-word ' + (isAbs ? 'a' : 'p'), isAbs ? 'Absent' : 'Present'));
        if (dailyOnly) {
          tr.append(dtTd, stTd, el('td', 'col-left', r.note || '—'));
        } else {
          tr.append(
            dtTd,
            el('td', 'col-left', r.subject),
            stTd,
            el('td', 'col-left', r.note || '—')
          );
        }
        tbody.append(tr);
      });
      tbl.append(thead, tbody);
      tWrap.append(tbl);
      dateCard.append(tWrap);
    }
    container.append(dateCard);

    // 4. Also show Subject-Wise Test Marks at bottom of Student Profile if any marks exist!
    if (stuMarks.length) {
      renderStudentSubjectMarksSection(container, cObj, stu, stuSubjects, stuMarks);
    }
  }

  function renderStudentSubjectMarksSection(container, cObj, stu, stuSubjects, stuMarks) {
    const dailyOnly = isDailyOnlyBatch(cObj);
    const mkCard = el('div', 'att-card');
    mkCard.append(el('h3', 'att-sec-title', (dailyOnly ? 'Test Marks — ' : 'Subject-Wise Test Marks — ') + stu.name));

    if (!stuMarks.length) {
      mkCard.append(el('div', 'att-empty', 'No test marks have been posted yet for ' + stu.name + '.'));
      container.append(mkCard);
      return;
    }

    stuSubjects.forEach(sub => {
      const rows = stuMarks
        .filter(m => m.subject === sub)
        .slice()
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      if (!rows.length) return;

      let obt = 0, mx = 0;
      rows.forEach(m => {
        const p = parseNumericScore(m.score, m.maxMarks);
        if (p && !p.absent && !p.textOnly) { obt += p.score; mx += p.max; }
      });

      const block = el('div', 'att-marks-subj-block');
      const head = el('div', 'att-marks-subj-head');
      const headLeft = el('div');
      const headTitle = isDailyOnlySubjectName(sub) ? 'Tests' : sub;
      headLeft.append(el('b', '', headTitle + ' (' + rows.length + (rows.length === 1 ? ' Test)' : ' Tests)')));
      const mkTeachers = teachersForClassSubject(cObj, sub);
      if (mkTeachers.length) {
        const subTchr = el('div', 'att-subj-teacher', mkTeachers.map(m => formatTeacherLabel(m.teacher)).join(' · '));
        subTchr.style.marginTop = '2px';
        headLeft.append(subTchr);
      }
      head.append(
        headLeft,
        mx > 0 ? makeMarksBadge(obt, mx) : el('span', 'att-help-line', '')
      );

      const tWrap = el('div', 'att-table-wrap');
      const tbl = el('table', 'att-table');
      const thead = el('thead');
      const hr = el('tr');
      hr.append(
        el('th', 'col-left', 'Test Name'),
        el('th', 'col-left', 'Date'),
        el('th', '', 'Marks'),
        el('th', 'col-left', 'Remarks')
      );
      thead.append(hr);
      const tbody = el('tbody');
      rows.forEach(m => {
        const tr = el('tr');
        const scoreTd = el('td');
        scoreTd.append(makeMarksBadge(m.score, m.maxMarks));
        tr.append(
          el('td', 'col-left', m.testName),
          el('td', 'col-left', m.date ? humanDate(m.date) : '—'),
          scoreTd,
          el('td', 'col-left', m.remarks || '—')
        );
        tbody.append(tr);
      });
      tbl.append(thead, tbody);
      tWrap.append(tbl);
      block.append(head, tWrap);
      mkCard.append(block);
    });

    container.append(mkCard);
  }

  // -------------------------------------------------------------------------
  // B. Batch-Wide Subject-Wise & Date-Wise Tables
  // -------------------------------------------------------------------------
  function renderParentTable() {
    const cObj = activeClassesForTeaching().find(c => c.name === pClass);
    const wrap = $('attTableWrap');
    const titleBox = $('attTableTitle');
    const legend = $('attTableLegend');
    wrap.replaceChildren();
    titleBox.replaceChildren();
    if (!cObj) return;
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
    const subMarks = (portalData.marks || []).filter(m => m.className === cObj.name && m.subject === subject);
    const tests = [];
    subMarks.forEach(m => {
      if (!tests.some(t => t.testName.toLowerCase() === m.testName.toLowerCase())) {
        tests.push({testName: m.testName, maxMarks: m.maxMarks || '', date: m.date || ''});
      }
    });
    tests.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const dailyOnly = isDailyOnlyBatch(cObj) || isDailyOnlySubjectName(subject);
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
      const subMeta = [t.maxMarks ? 'Max ' + t.maxMarks : '', t.date ? shortDateParts(t.date).dayMonth : ''].filter(Boolean).join(' · ');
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
        const entry = subMarks.find(m => m.studentId === stu.id && m.testName.toLowerCase() === t.testName.toLowerCase());
        if (!entry) { td.append(el('span', 'badge-na', '—')); return td; }
        const p = parseNumericScore(entry.score, entry.maxMarks);
        if (p && !p.absent && !p.textOnly) { sObt += p.score; sMax += p.max; }
        td.append(makeMarksBadge(entry.score, entry.maxMarks));
        if (entry.remarks) {
          const rem = el('div', '', entry.remarks);
          rem.style.fontSize = '11px';
          rem.style.color = '#6f7682';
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
  // Initial Boot
  // -------------------------------------------------------------------------
  renderAuthCard();
  if (urlCode && hasLiveEndpoint()) {
    unlockWithCode(urlCode, authRole, false);
  } else if (hasLiveEndpoint()) {
    if (authRole === 'admin' && localStorage.getItem(STORAGE_ADMIN_PIN)) unlockWithCode(localStorage.getItem(STORAGE_ADMIN_PIN), 'admin', true);
    else if (authRole === 'teacher' && (localStorage.getItem(STORAGE_TEACHER_PIN) || localStorage.getItem(STORAGE_ADMIN_PIN))) unlockWithCode(localStorage.getItem(STORAGE_TEACHER_PIN) || localStorage.getItem(STORAGE_ADMIN_PIN), 'teacher', true);
    else if (authRole === 'parent') {
      const saved = localStorage.getItem(STORAGE_ADMIN_PIN) || localStorage.getItem(STORAGE_TEACHER_PIN) || localStorage.getItem(STORAGE_PARENT_CODE);
      if (saved) unlockWithCode(saved, 'parent', true);
    }
  }
})();
