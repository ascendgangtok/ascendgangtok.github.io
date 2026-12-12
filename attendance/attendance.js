/*
  Ascend Coaching Institute — Subject-Wise Attendance & Test Marks Portal
  -----------------------------------------------------------------------
  Connects to the private Google Sheet via the Apps Script Web App URL in
  attendance-config.js. Zero student data or passcodes live in this repo.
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
  const STORAGE_LAST_SEL = 'ascend_att_last_selection';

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
  let authRole = params.get('mode') === 'teacher' ? 'teacher' : 'parent';
  const urlCode = (params.get('code') || '').trim();
  if (urlCode) {
    // Strip ?code=... from the address bar immediately so shoulder-surfing / screenshots do not leak it.
    params.delete('code');
    const cleanQuery = params.toString();
    history.replaceState(null, '', location.pathname + (cleanQuery ? '?' + cleanQuery : ''));
  }

  let activeCode = '';
  let unlockedRole = '';
  let activeScreen = 'parent'; // 'teacher' | 'parent'
  let portalData = null;

  // Parent view state
  let pTab = 'attendance'; // 'attendance' | 'marks'
  let pClass = '';
  let pSubject = '__ALL__';
  let pSearch = '';

  // Teacher view state
  let tDate = '';
  let tClass = '';
  let tSubject = '';
  let tAbsentSet = new Set();
  let tHasSavedRecord = false;
  let busy = false;

  const yearEl = $('attYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // -------------------------------------------------------------------------
  // API Transport
  // -------------------------------------------------------------------------
  async function apiPost(payload) {
    if (testHook && typeof testHook.handler === 'function') {
      return await testHook.handler(payload);
    }
    if (!isConfigured) {
      return {
        ok: false,
        error: 'not_configured',
        message: 'Attendance portal setup is in progress. Please contact Ascend Coaching Institute at 77978 98999.'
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
      if (!res.ok) return {ok: false, error: 'http_error', message: 'Could not connect to attendance service. Please try again.'};
      return await res.json();
    } catch (err) {
      return {
        ok: false,
        error: ctrl.signal.aborted ? 'timeout' : 'network',
        message: ctrl.signal.aborted
          ? 'Request timed out. Please check your connection and try again.'
          : 'Network error. Please check your internet connection and try again.'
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

  // -------------------------------------------------------------------------
  // Date & Holiday Helpers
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
        if (h.date === iso && (/^all$/i.test(h.appliesTo) || h.appliesTo.toLowerCase() === classObj.name.toLowerCase())) {
          return humanDate(iso) + ' is an institute holiday (' + h.name + ').';
        }
      }
    }
    if (classObj) {
      if (classObj.startDate && iso < classObj.startDate) {
        return classObj.name + ' starts on ' + humanDate(classObj.startDate) + '.';
      }
      if (classObj.endDate && iso > classObj.endDate) {
        return classObj.name + ' concluded on ' + humanDate(classObj.endDate) + '.';
      }
    }
    return '';
  }

  // -------------------------------------------------------------------------
  // Auth / Role Switching
  // -------------------------------------------------------------------------
  function renderAuthCard() {
    const isT = authRole === 'teacher';
    $('attAuthEyebrow').textContent = isT ? 'TEACHER QUICK ATTENDANCE' : 'STUDENT ATTENDANCE';
    $('attAuthTitle').textContent = isT ? 'Mark Class Absentees' : 'Attendance Portal';
    $('attAuthLabel').textContent = isT ? 'Teacher PIN' : 'Access Code';
    const input = $('attCodeInput');
    input.placeholder = isT ? 'Enter 6-digit Teacher PIN' : 'Enter access code';
    input.inputMode = isT ? 'numeric' : 'text';
    $('attAuthSubmit').textContent = isT ? 'Open Teacher Sheet' : 'View Attendance';
    $('attAuthHint').textContent = isT ? 'For Ascend faculty only' : 'Shared with enrolled parents & students';
    $('attToggleRoleBtn').textContent = isT ? 'Parent / Student View →' : 'Teacher Login →';
  }

  $('attToggleRoleBtn').addEventListener('click', () => {
    authRole = authRole === 'teacher' ? 'parent' : 'teacher';
    showAlert($('attAuthAlert'), '', '');
    $('attCodeInput').value = '';
    renderAuthCard();
    $('attCodeInput').focus();
  });

  async function unlockWithCode(code, role, silentFail) {
    if (busy || !code) return;
    busy = true;
    const btn = $('attAuthSubmit');
    const prevLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Checking...';
    showAlert($('attAuthAlert'), '', '');

    const res = await apiPost({action: 'load', code: code, role: role});
    busy = false;
    btn.disabled = false;
    btn.textContent = prevLabel;

    if (!res || !res.ok) {
      if (role === 'teacher') localStorage.removeItem(STORAGE_TEACHER_PIN);
      else localStorage.removeItem(STORAGE_PARENT_CODE);
      if (!silentFail) {
        showAlert($('attAuthAlert'), 'error', (res && res.message) || 'Incorrect code. Please try again.');
      }
      return;
    }

    activeCode = code;
    unlockedRole = role;
    if (role === 'teacher') localStorage.setItem(STORAGE_TEACHER_PIN, code);
    else localStorage.setItem(STORAGE_PARENT_CODE, code);

    applyPortalData(res, true);
    showScreen(role === 'teacher' ? 'teacher' : 'parent');
  }

  $('attAuthForm').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('attCodeInput').value.trim();
    if (!code) return;
    unlockWithCode(code, authRole, false);
  });

  $('attLockBtn').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_PARENT_CODE);
    localStorage.removeItem(STORAGE_TEACHER_PIN);
    activeCode = '';
    unlockedRole = '';
    portalData = null;
    $('attCodeInput').value = '';
    $('attHeaderActions').hidden = true;
    $('attTeacherSection').hidden = true;
    $('attParentSection').hidden = true;
    $('attAuthSection').hidden = false;
    showAlert($('attAuthAlert'), '', '');
    renderAuthCard();
  });

  $('attRefreshBtn').addEventListener('click', async () => {
    if (busy || !activeCode) return;
    busy = true;
    $('attRefreshBtn').textContent = 'Syncing...';
    const res = await apiPost({action: 'load', code: activeCode, role: unlockedRole});
    busy = false;
    $('attRefreshBtn').textContent = 'Refresh';
    if (res && res.ok) {
      applyPortalData(res, false);
    } else {
      const box = activeScreen === 'teacher' ? $('attTeacherAlert') : $('attParentAlert');
      showAlert(box, 'error', (res && res.message) || 'Could not refresh right now.');
    }
  });

  $('attSwitchViewBtn').addEventListener('click', () => {
    if (unlockedRole !== 'teacher') return;
    showScreen(activeScreen === 'teacher' ? 'parent' : 'teacher');
  });

  function showScreen(screen) {
    activeScreen = screen;
    $('attAuthSection').hidden = true;
    $('attHeaderActions').hidden = false;
    const isTeacherRole = unlockedRole === 'teacher';
    const badge = $('attRoleBadge');
    badge.textContent = isTeacherRole ? 'Teacher Mode' : 'Student & Parent View';
    badge.classList.toggle('is-teacher', isTeacherRole);

    const switchBtn = $('attSwitchViewBtn');
    switchBtn.hidden = !isTeacherRole;
    if (isTeacherRole) {
      switchBtn.textContent = screen === 'teacher' ? 'View Parent Table' : 'Mark Absentees';
    }

    $('attTeacherSection').hidden = screen !== 'teacher';
    $('attParentSection').hidden = screen !== 'parent';
    if (screen === 'teacher') renderTeacherView();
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

    const classes = data.classes || [];
    let savedSel = {};
    try { savedSel = JSON.parse(localStorage.getItem(STORAGE_LAST_SEL) || '{}') || {}; } catch (e) {}

    if (initial || !classes.some(c => c.name === pClass)) {
      pClass = classes.some(c => c.name === savedSel.className) ? savedSel.className : (classes[0] ? classes[0].name : '');
      pSubject = '__ALL__';
    }
    if (initial || !tDate) {
      tDate = data.today || new Date().toISOString().slice(0, 10);
    }
    if (initial || !classes.some(c => c.name === tClass)) {
      tClass = classes.some(c => c.name === savedSel.className) ? savedSel.className : (classes[0] ? classes[0].name : '');
    }
    const tClassObj = classes.find(c => c.name === tClass);
    if (tClassObj && (!tSubject || tClassObj.subjects.indexOf(tSubject) === -1)) {
      tSubject = tClassObj.subjects.indexOf(savedSel.subject) !== -1 ? savedSel.subject : (tClassObj.subjects[0] || '');
    }

    const hasMarks = Array.isArray(data.marks) && data.marks.length > 0;
    $('attDataTabs').hidden = !hasMarks;
    if (!hasMarks) pTab = 'attendance';

    if (!initial) {
      if (activeScreen === 'teacher') renderTeacherView();
      else renderParentView();
    }
  }

  function rememberSelection(className, subject) {
    try {
      localStorage.setItem(STORAGE_LAST_SEL, JSON.stringify({className: className, subject: subject}));
    } catch (e) {}
  }

  // -------------------------------------------------------------------------
  // Teacher Quick-Mark View
  // -------------------------------------------------------------------------
  function getClassObj(name) {
    return (portalData && portalData.classes || []).find(c => c.name === name) || null;
  }

  function findRecord(date, className, subject) {
    if (!portalData || !Array.isArray(portalData.records)) return null;
    return portalData.records.find(r => r.date === date && r.className === className && r.subject === subject) || null;
  }

  function syncTeacherRollFromRecord() {
    const rec = findRecord(tDate, tClass, tSubject);
    tHasSavedRecord = Boolean(rec);
    tAbsentSet = new Set(rec ? rec.absentIds : []);
    $('attMarkNote').value = rec && rec.note ? rec.note : '';
  }

  function renderTeacherView() {
    if (!portalData) return;
    const classes = portalData.classes || [];
    const dateInput = $('attMarkDate');
    const classSel = $('attMarkClass');
    const subjSel = $('attMarkSubject');

    dateInput.value = tDate;
    classSel.replaceChildren();
    if (!classes.length) {
      classSel.append(new Option('No active classes in Students sheet', ''));
      subjSel.replaceChildren(new Option('—', ''));
      $('attMarkRollWrap').hidden = true;
      showAlert($('attMarkHolidayNotice'), 'warn', 'Add enrolled students in the Students tab of the Google Sheet to begin taking attendance.');
      return;
    }

    classes.forEach(c => classSel.append(new Option(c.name, c.name)));
    if (!classes.some(c => c.name === tClass)) tClass = classes[0].name;
    classSel.value = tClass;

    const cObj = getClassObj(tClass);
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
    syncTeacherRollFromRecord();
    renderTeacherTapList();
  }

  function renderTeacherTapList() {
    const cObj = getClassObj(tClass);
    if (!cObj) return;
    const enrolled = cObj.students.filter(s => s.subjects.indexOf(tSubject) !== -1);
    const listEl = $('attTapList');
    listEl.replaceChildren();

    const absentCount = enrolled.filter(s => tAbsentSet.has(s.id)).length;
    const presentCount = enrolled.length - absentCount;

    const countsEl = $('attMarkCounts');
    countsEl.replaceChildren(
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
      left.append(
        el('span', 'att-tap-num', String(idx + 1).padStart(2, '0')),
        el('span', 'att-tap-name', stu.name)
      );
      const state = el('span', 'att-tap-state', isAbs ? 'ABSENT' : 'PRESENT');
      btn.append(left, state);

      btn.addEventListener('click', () => {
        if (tAbsentSet.has(stu.id)) tAbsentSet.delete(stu.id);
        else tAbsentSet.add(stu.id);
        renderTeacherTapList();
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
    const cObj = getClassObj(tClass);
    tSubject = cObj && cObj.subjects[0] ? cObj.subjects[0] : '';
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
    const clearBtn = $('attClearDateBtn');
    saveBtn.disabled = true;
    clearBtn.disabled = true;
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
    clearBtn.disabled = false;
    saveBtn.textContent = 'Save Attendance';

    if (!res || !res.ok) {
      showAlert($('attTeacherAlert'), 'error', (res && res.message) || 'Could not save attendance. Please try again.');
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
      showAlert(
        $('attTeacherAlert'),
        'ok',
        'Saved · ' + s.className + ' · ' + s.subject + ' · ' + humanDate(s.date) + ' — ' + s.presentCount + '/' + s.totalCount + ' Present (' + absText + ').'
      );
    }
  }

  $('attSaveBtn').addEventListener('click', () => submitTeacherMark(false));
  $('attClearDateBtn').addEventListener('click', () => submitTeacherMark(true));

  // -------------------------------------------------------------------------
  // Parent & Student Clean Attendance (+ Future Marks) View
  // -------------------------------------------------------------------------
  document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      pTab = btn.dataset.tab;
      document.querySelectorAll('#attDataTabs .att-mode-tab').forEach(b => b.classList.toggle('is-active', b === btn));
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
    const classes = portalData.classes || [];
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
        const nextObj = getClassObj(pClass);
        if (pSubject !== '__ALL__' && (!nextObj || nextObj.subjects.indexOf(pSubject) === -1)) {
          pSubject = '__ALL__';
        }
        rememberSelection(pClass, pSubject === '__ALL__' ? '' : pSubject);
        renderParentView();
      });
      classPills.append(b);
    });

    const cObj = getClassObj(pClass);
    const allPill = el('button', 'att-pill is-sub' + (pSubject === '__ALL__' ? ' is-active' : ''), 'All Subjects');
    allPill.type = 'button';
    allPill.addEventListener('click', () => {
      pSubject = '__ALL__';
      renderParentView();
    });
    subjPills.append(allPill);

    cObj.subjects.forEach(sub => {
      const b = el('button', 'att-pill is-sub' + (pSubject === sub ? ' is-active' : ''), sub);
      b.type = 'button';
      b.addEventListener('click', () => {
        pSubject = sub;
        rememberSelection(pClass, sub);
        renderParentView();
      });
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
    const cObj = getClassObj(pClass);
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

    if (pSubject === '__ALL__') {
      renderAllSubjectsSummaryTable(cObj, wrap, titleBox);
    } else {
      renderSubjectDateMatrix(cObj, pSubject, wrap, titleBox);
    }
  }

  function renderAllSubjectsSummaryTable(cObj, wrap, titleBox) {
    const strong = el('strong', '', cObj.name + ' · Subject-Wise Summary');
    titleBox.append(strong);

    const students = cObj.students.filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);
    if (!students.length) {
      wrap.append(el('div', 'att-empty', 'No matching student found.'));
      return;
    }

    // Index records by subject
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
      btn.title = 'Open date-wise attendance for ' + sub;
      btn.addEventListener('click', () => {
        pSubject = sub;
        renderParentView();
      });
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
        if (stu.subjects.indexOf(sub) === -1) {
          td.append(el('span', 'badge-na', '—'));
          return td;
        }
        const recs = recsBySub[sub];
        if (!recs.length) {
          td.append(el('span', 'badge-na', '0/0'));
          return td;
        }
        let pres = 0;
        recs.forEach(r => {
          if (r.absentIds.indexOf(stu.id) === -1) pres++;
        });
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

    const strong = el('strong', '', cObj.name + ' · ' + subject);
    const countNote = el('span', '', '  (' + recs.length + (recs.length === 1 ? ' working day recorded)' : ' working days recorded)'));
    titleBox.append(strong, countNote);

    const enrolled = cObj.students
      .filter(s => s.subjects.indexOf(subject) !== -1)
      .filter(s => !pSearch || s.name.toLowerCase().indexOf(pSearch) !== -1);

    if (!enrolled.length) {
      wrap.append(el('div', 'att-empty', 'No matching student enrolled in ' + subject + '.'));
      return;
    }
    if (!recs.length) {
      wrap.append(el('div', 'att-empty', 'No classes have been recorded yet for ' + cObj.name + ' · ' + subject + '.'));
      return;
    }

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

    // Only scroll to the latest dates when many working days (> 8) have accumulated.
    if (recs.length > 8) {
      requestAnimationFrame(() => {
        if (wrap.scrollWidth > wrap.clientWidth + 40) {
          wrap.scrollLeft = wrap.scrollWidth;
        }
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

    if (!rows.length) {
      wrap.append(el('div', 'att-empty', 'No test marks posted for this selection yet.'));
      return;
    }

    const table = el('table', 'att-table');
    const thead = el('thead');
    const hRow = el('tr');
    hRow.append(
      el('th', 'col-name', 'Student Name'),
      el('th', 'col-sum', 'Marks'),
      el('th', '', 'Test'),
      el('th', '', 'Subject'),
      el('th', '', 'Date'),
      el('th', '', 'Remarks')
    );
    thead.append(hRow);

    const tbody = el('tbody');
    rows.forEach(m => {
      const tr = el('tr');
      const scoreLabel = m.maxMarks ? m.score + ' / ' + m.maxMarks : String(m.score);
      tr.append(
        el('td', 'col-name', m.studentName),
        el('td', 'col-sum', scoreLabel),
        el('td', '', m.testName),
        el('td', '', m.subject),
        el('td', '', m.date ? shortDateParts(m.date).dayMonth : '—'),
        el('td', '', m.remarks || '—')
      );
      tbody.append(tr);
    });

    table.append(thead, tbody);
    wrap.append(table);
  }

  // -------------------------------------------------------------------------
  // Initial Boot (Auto-unlock via ?code=... or stored credential)
  // -------------------------------------------------------------------------
  renderAuthCard();
  if (urlCode) {
    unlockWithCode(urlCode, authRole, false);
  } else if (authRole === 'teacher' && localStorage.getItem(STORAGE_TEACHER_PIN)) {
    unlockWithCode(localStorage.getItem(STORAGE_TEACHER_PIN), 'teacher', true);
  } else if (authRole === 'parent' && localStorage.getItem(STORAGE_PARENT_CODE)) {
    unlockWithCode(localStorage.getItem(STORAGE_PARENT_CODE), 'parent', true);
  }
})();
