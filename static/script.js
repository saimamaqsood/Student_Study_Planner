// ════════════════════════════════════════════════════════════════
// ── 1. GLOBAL NAVBAR & MOBILE MENU LOGIC
// ════════════════════════════════════════════════════════════════
const menuBtn     = document.getElementById('menuBtn');
const closeBtn    = document.getElementById('closeBtn');
const popup       = document.getElementById('popup');
const overlay     = document.getElementById('overlay');
const modalOverlay = document.getElementById('modalOverlay');

function openMenu() {
    if (popup && overlay) {
        popup.classList.add('open');
        overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
    }
}

function closeMenu() {
    if (popup && overlay) {
        popup.classList.remove('open');
        overlay.classList.remove('open');
        document.body.style.overflow = '';
    }
}

if (menuBtn)  menuBtn.addEventListener('click', openMenu);
if (closeBtn) closeBtn.addEventListener('click', closeMenu);
if (overlay)  overlay.addEventListener('click', closeMenu);

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeMenu(); closeModal(); }
});

if (modalOverlay) {
    modalOverlay.addEventListener('click', function(e) {
        if (e.target === this) closeModal();
    });
}

function esc(s) {
    return String(s)
        .replace(/&/g,'&amp;')
        .replace(/</g,'&lt;')
        .replace(/>/g,'&gt;');
}

function todayStr() { return new Date().toISOString().slice(0, 10); }

function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ════════════════════════════════════════════════════════════════
// ── 2. SHARED MODAL CLOSE
// ════════════════════════════════════════════════════════════════
function closeModal() {
    if (modalOverlay) modalOverlay.classList.remove('open');
    editingAssignId = null;
    editExamId      = null;
    editTaskId      = null;
}

// Generic openModal — detects which page we're on
function openModal() {
    if (document.getElementById('examGrid') || document.getElementById('examListView')) {
        openExamModal(null);
    } else if (document.getElementById('taskContainer')) {
        openTaskModal(null);
    } else if (document.getElementById('assignmentList')) {
        openAssignModal(null);
    }
}

// ════════════════════════════════════════════════════════════════
// ── 3. TASKS LOGIC
// ════════════════════════════════════════════════════════════════
const TASK_KEY = 'ssp_tasks';
let tasks      = [];
let editTaskId = null;
let activeCat  = 'all';

if (document.getElementById('taskContainer')) {
    loadTasks();
    renderTasks();
    if (document.getElementById('searchInput'))   document.getElementById('searchInput').addEventListener('input', renderTasks);
    if (document.getElementById('filterStatus'))  document.getElementById('filterStatus').addEventListener('change', renderTasks);
    if (document.getElementById('filterPriority'))document.getElementById('filterPriority').addEventListener('change', renderTasks);
}

function loadTasks() {
    try { tasks = JSON.parse(localStorage.getItem(TASK_KEY)) || []; }
    catch { tasks = []; }
}

function saveTasks() { localStorage.setItem(TASK_KEY, JSON.stringify(tasks)); }

function isOverdue(t)  { return t.due && t.due < todayStr() && t.status !== 'done'; }
function isDueToday(t) { return t.due === todayStr() && t.status !== 'done'; }

/* ── RENDER TASKS ── */
function renderTasks() {
    const container = document.getElementById('taskContainer');
    if (!container) return;

    const search   = (document.getElementById('searchInput')    || {value:''}).value.toLowerCase();
    const fStatus  = (document.getElementById('filterStatus')   || {value:'all'}).value;
    const fPri     = (document.getElementById('filterPriority') || {value:'all'}).value;

    let list = tasks.filter(t => {
        const ms   = t.title.toLowerCase().includes(search) || (t.category||'').toLowerCase().includes(search);
        const mCat = activeCat === 'all' || t.category === activeCat;
        const mSt  = fStatus === 'all'     ? true
                   : fStatus === 'active'  ? (t.status === 'active' && !isOverdue(t))
                   : fStatus === 'done'    ? t.status === 'done'
                   : isOverdue(t);
        const mPr  = fPri === 'all' || t.priority === fPri;
        return ms && mCat && mSt && mPr;
    });

    container.innerHTML = '';

    if (!tasks.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-icon">📝</div><h3>Koi task nahi hai abhi!</h3><p>Upar se naya task add karein.</p></div>`;
        updateTaskStats(); return;
    }
    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>Filter ke mutabiq koi task nahi mila.</p></div>`;
        updateTaskStats(); return;
    }

    list.forEach(t => {
        const overdue = isOverdue(t);
        const priIcon = t.priority === 'High' ? '🔴' : t.priority === 'Medium' ? '🟡' : '🟢';
        const div = document.createElement('div');
        div.className = 'assignment-item' + (t.status === 'done' ? ' done' : '') + (overdue ? ' overdue' : '');
        div.innerHTML = `
            <div class="a-check ${t.status === 'done' ? 'checked' : ''}" onclick="toggleTaskStatus('${t.id}')">
                ${t.status === 'done' ? '✓' : ''}
            </div>
            <div class="a-info">
                <div class="a-title" style="${t.status==='done' ? 'text-decoration:line-through;opacity:0.55;' : ''}">${esc(t.title)}</div>
                <div class="a-meta">
                    ${t.category ? `📁 ${esc(t.category)}` : ''}
                    ${t.due      ? ` | 📅 ${t.due}` : ''}
                    ${overdue    ? ' <span style="color:#f87171;font-weight:600;">⚠️ Overdue</span>' : ''}
                    | ${priIcon} ${t.priority}
                </div>
            </div>
            <div class="a-actions">
                <button class="icon-btn" onclick="openTaskModal('${t.id}')">✏️</button>
                <button class="icon-btn" onclick="deleteTask('${t.id}')">🗑️</button>
            </div>`;
        container.appendChild(div);
    });

    updateTaskStats();
}

/* ── TASK STATS (FIXED — all 5 counters + progress bar) ── */
function updateTaskStats() {
    if (!document.getElementById('statTotal')) return;

    const today   = todayStr();
    const total   = tasks.length;
    const done    = tasks.filter(t => t.status === 'done').length;
    const todayT  = tasks.filter(t => isDueToday(t)).length;
    const overdue = tasks.filter(t => isOverdue(t)).length;
    const highPri = tasks.filter(t => t.priority === 'High' && t.status !== 'done').length;

    document.getElementById('statTotal').textContent = total;
    if (document.getElementById('statToday'))   document.getElementById('statToday').textContent   = todayT;
    if (document.getElementById('statOverdue')) document.getElementById('statOverdue').textContent = overdue;
    if (document.getElementById('statDone'))    document.getElementById('statDone').textContent    = done;
    if (document.getElementById('statHigh'))    document.getElementById('statHigh').textContent    = highPri;

    // Progress bar
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (document.getElementById('progressFill'))
        document.getElementById('progressFill').style.width = pct + '%';
    if (document.getElementById('progressText'))
        document.getElementById('progressText').textContent = `${done} of ${total} done`;

    // Rebuild category pills
    buildCatPills();
}

function buildCatPills() {
    const pillsEl = document.getElementById('catPills');
    if (!pillsEl) return;
    const cats = ['all', ...new Set(tasks.map(t => t.category).filter(Boolean))];
    pillsEl.innerHTML = cats.map(c =>
        `<span class="cat-pill ${activeCat === c ? 'active' : ''}" onclick="setActiveCat('${c}')">${c === 'all' ? '🗂 All' : esc(c)}</span>`
    ).join('');
}

function setActiveCat(cat) { activeCat = cat; renderTasks(); }

/* ── QUICK ADD ── */
function quickAdd() {
    const titleInput = document.getElementById('quickTitle');
    if (!titleInput) return;
    const title    = titleInput.value.trim();
    const priority = (document.getElementById('quickPriority') || {value:'Medium'}).value;

    if (!title) { showToast('⚠️ Task ka naam likhna lazmi hai!'); return; }

    const uid = Date.now().toString(36) + Math.random().toString(36).slice(2);
    tasks.unshift({ id: uid, title, priority, status: 'active', category: '', due: '', notes: '' });
    titleInput.value = '';
    saveTasks(); renderTasks(); showToast('⚡ Quick Task add ho gaya!');
}

if (document.getElementById('quickTitle')) {
    document.getElementById('quickTitle').addEventListener('keypress', e => {
        if (e.key === 'Enter') quickAdd();
    });
}

/* ── TASK MODAL ── */
function openTaskModal(id) {
    editTaskId = id || null;
    const t = id ? tasks.find(x => x.id === id) : null;
    if (!document.getElementById('fTitle')) return;

    document.getElementById('modalTitle').innerHTML = id ? 'Edit <span>Task</span>' : 'Add <span>Task</span>';
    document.getElementById('fTitle').value = t ? t.title : '';
    if (document.getElementById('fCategory')) document.getElementById('fCategory').value = t ? (t.category||'') : '';
    if (document.getElementById('fDue'))      document.getElementById('fDue').value      = t ? (t.due||'')      : '';
    if (document.getElementById('fPriority')) document.getElementById('fPriority').value = t ? t.priority : 'Medium';
    if (document.getElementById('fStatus'))   document.getElementById('fStatus').value   = t ? t.status   : 'active';
    if (document.getElementById('fNotes'))    document.getElementById('fNotes').value    = t ? (t.notes||'')    : '';

    if (modalOverlay) modalOverlay.classList.add('open');
}

function saveTask() {
    const title    = document.getElementById('fTitle').value.trim();
    const priority = (document.getElementById('fPriority')||{value:'Medium'}).value;
    const status   = (document.getElementById('fStatus')  ||{value:'active'}).value;
    const category = (document.getElementById('fCategory')||{value:''}).value.trim();
    const due      = (document.getElementById('fDue')     ||{value:''}).value;
    const notes    = (document.getElementById('fNotes')   ||{value:''}).value.trim();

    if (!title) { showToast('⚠️ Title likhna lazmi hai!'); return; }

    if (editTaskId) {
        const idx = tasks.findIndex(t => t.id === editTaskId);
        if (idx > -1) tasks[idx] = { ...tasks[idx], title, priority, status, category, due, notes };
        showToast('✅ Task update ho gaya!');
    } else {
        const uid = Date.now().toString(36) + Math.random().toString(36).slice(2);
        tasks.unshift({ id: uid, title, priority, status, category, due, notes });
        showToast('🎉 Task kamyabi se add ho gaya!');
    }
    saveTasks(); closeModal(); renderTasks();
}

function toggleTaskStatus(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.status = t.status === 'active' ? 'done' : 'active';
    saveTasks(); renderTasks();
    showToast(t.status === 'done' ? '✅ Complete!' : '↩️ Active kiya gaya');
}

function deleteTask(id) {
    if (!confirm('Kya is task ko delete karna hai?')) return;
    tasks = tasks.filter(t => t.id !== id);
    saveTasks(); renderTasks(); showToast('🗑️ Task delete ho gaya.');
}

function markAllDone() {
    if (!tasks.length) { showToast('Koi task nahi hai.'); return; }
    tasks.forEach(t => t.status = 'done');
    saveTasks(); renderTasks(); showToast('✅ Saare tasks complete ho gaye!');
}

function clearDone() {
    const count = tasks.filter(t => t.status === 'done').length;
    if (!count) { showToast('Koi completed task nahi mila.'); return; }
    if (!confirm(`Kya saare ${count} completed tasks delete kar dein?`)) return;
    tasks = tasks.filter(t => t.status !== 'done');
    saveTasks(); renderTasks(); showToast('🗑️ Completed tasks saaf kar diye.');
}

// ════════════════════════════════════════════════════════════════
// ── 4. EXAMS LOGIC
// ════════════════════════════════════════════════════════════════
const EXAM_KEY = 'ssp_exams';
let exams      = [];
let editExamId = null;
let curExamView = 'grid';

if (document.getElementById('examGrid') || document.getElementById('examListView')) {
    loadExams();
    renderExams();
    if (document.getElementById('filterTime'))  document.getElementById('filterTime').addEventListener('change', renderExams);
    if (document.getElementById('searchInput')) document.getElementById('searchInput').addEventListener('input', renderExams);
}

function loadExams() {
    try { exams = JSON.parse(localStorage.getItem(EXAM_KEY)) || []; }
    catch { exams = []; }
}
function saveExams() { localStorage.setItem(EXAM_KEY, JSON.stringify(exams)); }

function daysUntil(dateStr) {
    if (!dateStr) return 999;
    const now = new Date(); now.setHours(0,0,0,0);
    return Math.round((new Date(dateStr + 'T00:00:00') - now) / 86400000);
}

function getExamStatus(dateStr) {
    const d = daysUntil(dateStr);
    if (d < 0)  return 'past';
    if (d === 0) return 'today';
    if (d <= 3)  return 'soon';
    return 'upcoming';
}

function renderExams() {
    const grid     = document.getElementById('examGrid');
    const listView = document.getElementById('examListView');
    if (!grid && !listView) return;

    const search = (document.getElementById('searchInput') || {value:''}).value.toLowerCase();
    const fTime  = (document.getElementById('filterTime')  || {value:'all'}).value;

    let list = exams.filter(e => {
        if (!e.subject) return false;
        const ms = e.subject.toLowerCase().includes(search) || (e.venue||'').toLowerCase().includes(search);
        const st = getExamStatus(e.date);
        const mt = (!fTime || fTime === 'all') ? true
                 : fTime === 'soon' ? (st === 'soon' || st === 'today')
                 : st === fTime;
        return ms && mt;
    }).sort((a,b) => a.date.localeCompare(b.date));

    if (grid)     grid.innerHTML     = '';
    if (listView) listView.innerHTML = '';

    const emptyHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-icon">📝</div><h3>Koi exam nahi mila!</h3><p style="opacity:0.7;">Naya exam add karein ya filter "All" par set karein.</p></div>`;

    if (!list.length) {
        if (grid)     grid.innerHTML     = emptyHTML;
        if (listView) listView.innerHTML = emptyHTML;
        updateExamStats(); updateNextExamBanner(); return;
    }

    list.forEach(e => {
        const st        = getExamStatus(e.date);
        const badgeText = st === 'today' ? '🔥 AAJ!' : st === 'soon' ? `${daysUntil(e.date)}d baki` : st === 'upcoming' ? 'Upcoming' : 'Past';
        const badgeClass = `badge-${st}`;

        if (grid) {
            const div = document.createElement('div');
            div.className = 'exam-card' + (st==='past'?' past':'') + (st==='today'?' today':'');
            div.innerHTML = `
                <div class="card-accent accent-${e.color||'green'}"></div>
                <div class="card-top">
                    <div class="card-subject">${esc(e.subject)}</div>
                    <span class="card-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="card-row">📅 ${e.date||'—'}</div>
                <div class="card-row">🕐 ${e.time||'—'} ${e.duration ? '· ('+esc(e.duration)+')' : ''}</div>
                ${e.venue  ? `<div class="card-row">📍 ${esc(e.venue)}</div>`  : ''}
                ${e.alert  ? `<div class="card-alert">🔔 ${esc(e.alert)}</div>` : ''}
                <div class="card-actions">
                    <button class="icon-btn" onclick="openExamModal('${e.id}')">✏️ Edit</button>
                    <button class="icon-btn" onclick="deleteExam('${e.id}')">🗑️ Delete</button>
                </div>`;
            grid.appendChild(div);
        }
    });

    updateExamStats();
    updateNextExamBanner();
}

function updateExamStats() {
    if (!document.getElementById('statTotal')) return;
    document.getElementById('statTotal').textContent = exams.length;
    if (document.getElementById('statToday'))    document.getElementById('statToday').textContent    = exams.filter(e => getExamStatus(e.date) === 'today').length;
    if (document.getElementById('statSoon'))     document.getElementById('statSoon').textContent     = exams.filter(e => { const s=getExamStatus(e.date); return s==='soon'||s==='today'; }).length;
    if (document.getElementById('statUpcoming')) document.getElementById('statUpcoming').textContent = exams.filter(e => getExamStatus(e.date) === 'upcoming').length;
}

function updateNextExamBanner() {
    const banner = document.getElementById('nextExamBanner');
    if (!banner) return;
    const upcoming = exams.filter(e => daysUntil(e.date) >= 0).sort((a,b) => a.date.localeCompare(b.date));
    if (!upcoming.length) { banner.style.display = 'none'; return; }

    banner.style.display = 'flex';
    const next = upcoming[0];
    const days = daysUntil(next.date);

    if (document.getElementById('nextExamTitle')) document.getElementById('nextExamTitle').textContent = next.subject;
    if (document.getElementById('nextExamSub'))   document.getElementById('nextExamSub').textContent   = `${next.date} @ ${next.time}`;
    if (document.getElementById('countdownNum'))  document.getElementById('countdownNum').textContent  = days;
    if (document.getElementById('countdownSub'))  document.getElementById('countdownSub').textContent  = days === 0 ? 'TODAY!' : 'days left';
}

function openExamModal(id) {
    editExamId = id || null;
    const e = id ? exams.find(x => x.id === id) : null;
    if (!document.getElementById('fSubject')) return;

    document.getElementById('modalTitle').innerHTML = id ? 'Edit <span>Exam</span>' : 'Add <span>Exam</span>';
    document.getElementById('fSubject').value = e ? e.subject : '';
    document.getElementById('fDate').value    = e ? e.date    : '';
    document.getElementById('fTime').value    = e ? e.time    : '';
    if (document.getElementById('fVenue'))    document.getElementById('fVenue').value    = e ? (e.venue||'')    : '';
    if (document.getElementById('fDuration')) document.getElementById('fDuration').value = e ? (e.duration||'') : '';
    if (document.getElementById('fAlert'))    document.getElementById('fAlert').value    = e ? (e.alert||'')    : '';
    if (document.getElementById('fColor'))    document.getElementById('fColor').value    = e ? (e.color||'green') : 'green';

    if (modalOverlay) modalOverlay.classList.add('open');
}

function saveExam() {
    const subject  = document.getElementById('fSubject').value.trim();
    const date     = document.getElementById('fDate').value;
    const time     = document.getElementById('fTime').value;
    const venue    = (document.getElementById('fVenue')    ||{value:''}).value.trim();
    const duration = (document.getElementById('fDuration') ||{value:''}).value.trim();
    const alert    = (document.getElementById('fAlert')    ||{value:''}).value.trim();
    const color    = (document.getElementById('fColor')    ||{value:'green'}).value;

    if (!subject) { showToast('⚠️ Subject name likhna zaroor hai!'); return; }
    if (!date)    { showToast('⚠️ Date select karein!'); return; }
    if (!time)    { showToast('⚠️ Time select karein!'); return; }

    if (editExamId) {
        const idx = exams.findIndex(e => e.id === editExamId);
        if (idx > -1) exams[idx] = { ...exams[idx], subject, date, time, venue, duration, alert, color };
        showToast('✅ Exam update ho gaya!');
    } else {
        const uid = Date.now().toString(36) + Math.random().toString(36).slice(2);
        exams.push({ id: uid, subject, date, time, venue, duration, alert, color });
        showToast('🎉 Exam kamyabi se add ho gaya!');
    }
    saveExams(); closeModal(); renderExams();
}

function deleteExam(id) {
    if (!confirm('Kya aap ye exam delete karna chahte hain?')) return;
    exams = exams.filter(e => e.id !== id);
    saveExams(); renderExams(); showToast('🗑️ Exam delete ho gaya.');
}

function clearPast() {
    const count = exams.filter(e => getExamStatus(e.date) === 'past').length;
    if (!count) { showToast('Purana (past) koi exam nahi mila.'); return; }
    if (!confirm(`Kya saare ${count} purane exams delete kar dein?`)) return;
    exams = exams.filter(e => getExamStatus(e.date) !== 'past');
    saveExams(); renderExams(); showToast('🗑️ Purane exams saaf kar diye.');
}

// ════════════════════════════════════════════════════════════════
// ── 5. ASSIGNMENTS LOGIC
// ════════════════════════════════════════════════════════════════
const ASSIGN_KEY   = 'ssp_assignments';
let assignments    = [];
let editingAssignId = null;

if (document.getElementById('assignmentList')) {
    loadAssignments();
    renderAssignments();
    if (document.getElementById('searchInput')) document.getElementById('searchInput').addEventListener('input', renderAssignments);
    if (document.getElementById('filterStatus')) document.getElementById('filterStatus').addEventListener('change', renderAssignments);
}

function loadAssignments() {
    try { assignments = JSON.parse(localStorage.getItem(ASSIGN_KEY)) || []; }
    catch { assignments = []; }
}
function saveAssignments() { localStorage.setItem(ASSIGN_KEY, JSON.stringify(assignments)); }

function renderAssignments() {
    const container = document.getElementById('assignmentList');
    if (!container) return;

    const search  = (document.getElementById('searchInput')  || {value:''}).value.toLowerCase();
    const fStatus = (document.getElementById('filterStatus') || {value:'all'}).value;

    let list = assignments.filter(a => {
        const ms  = (a.title||'').toLowerCase().includes(search) || (a.subject||'').toLowerCase().includes(search);
        const mst = fStatus === 'all' || a.status === fStatus;
        return ms && mst;
    });

    container.innerHTML = '';

    if (!assignments.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-icon">📁</div><h3>Koi assignment nahi hai abhi!</h3></div>`;
        updateAssignStats(); return;
    }
    if (!list.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>Is filter se koi assignment nahi mili.</p></div>`;
        updateAssignStats(); return;
    }

    list.forEach(a => {
        const div = document.createElement('div');
        div.className = 'assignment-item' + (a.done ? ' done' : '');
        div.innerHTML = `
            <div class="a-check ${a.done ? 'checked' : ''}" onclick="toggleAssignDone('${a.id}')">${a.done ? '✓' : ''}</div>
            <div class="a-info">
                <div class="a-title">${esc(a.title||a.subject)}</div>
                <div class="a-meta">📚 ${esc(a.subject||'')} | 📅 ${a.due||'—'} | ${a.status||''}</div>
            </div>
            <div class="a-actions">
                <button class="icon-btn" onclick="openAssignModal('${a.id}')">✏️</button>
                <button class="icon-btn" onclick="deleteAssignment('${a.id}')">🗑️</button>
            </div>`;
        container.appendChild(div);
    });

    updateAssignStats();
}

/* ── ASSIGNMENT STATS (FIXED — all 4 counters + progress bar) ── */
function updateAssignStats() {
    if (!document.getElementById('statTotal')) return;

    const total   = assignments.length;
    const done    = assignments.filter(a => a.done || a.status === 'Done').length;
    const urgent  = assignments.filter(a => a.status === 'Urgent' && !a.done).length;
    const dueSoon = assignments.filter(a => a.status === 'Due Soon' && !a.done).length;

    document.getElementById('statTotal').textContent = total;
    if (document.getElementById('statUrgent')) document.getElementById('statUrgent').textContent = urgent;
    if (document.getElementById('statDue'))    document.getElementById('statDue').textContent    = dueSoon;
    if (document.getElementById('statDone'))   document.getElementById('statDone').textContent   = done;

    // Progress bar
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (document.getElementById('progressFill'))
        document.getElementById('progressFill').style.width = pct + '%';
    if (document.getElementById('progressText'))
        document.getElementById('progressText').textContent = `${pct}% complete`;
}

function toggleAssignDone(id) {
    const a = assignments.find(x => x.id === id);
    if (!a) return;
    a.done   = !a.done;
    a.status = a.done ? 'Done' : 'In Progress';
    saveAssignments(); renderAssignments();
    showToast(a.done ? '✅ Complete!' : '↩️ Active kiya gaya');
}

function deleteAssignment(id) {
    if (!confirm('Kya is assignment ko delete karna hai?')) return;
    assignments = assignments.filter(a => a.id !== id);
    saveAssignments(); renderAssignments(); showToast('🗑️ Assignment delete ho gayi.');
}

function clearDoneAssignments() {
    const count = assignments.filter(a => a.done || a.status === 'Done').length;
    if (!count) { showToast('Koi completed assignment nahi mili.'); return; }
    if (!confirm(`Kya saari ${count} completed assignments delete kar dein?`)) return;
    assignments = assignments.filter(a => !a.done && a.status !== 'Done');
    saveAssignments(); renderAssignments(); showToast('🗑️ Completed assignments saaf kar diye.');
}

function openAssignModal(id) {
    editingAssignId = id || null;
    const a = id ? assignments.find(x => x.id === id) : null;
    if (!document.getElementById('fTitle')) return;

    document.getElementById('modalTitle').innerHTML = id ? 'Edit <span>Assignment</span>' : 'Add <span>Assignment</span>';
    document.getElementById('fTitle').value   = a ? (a.title||'')   : '';
    if (document.getElementById('fSubject')) document.getElementById('fSubject').value = a ? (a.subject||'') : '';
    if (document.getElementById('fDue'))     document.getElementById('fDue').value     = a ? (a.due||'')     : '';
    if (document.getElementById('fStatus'))  document.getElementById('fStatus').value  = a ? (a.status||'In Progress') : 'In Progress';
    if (document.getElementById('fPriority'))document.getElementById('fPriority').value= a ? (a.priority||'Medium')    : 'Medium';
    if (document.getElementById('fNotes'))   document.getElementById('fNotes').value   = a ? (a.notes||'')   : '';

    if (modalOverlay) modalOverlay.classList.add('open');
}

function saveAssignment() {
    const title    = (document.getElementById('fTitle')   ||{value:''}).value.trim();
    const subject  = (document.getElementById('fSubject') ||{value:''}).value.trim();
    const due      = (document.getElementById('fDue')     ||{value:''}).value;
    const status   = (document.getElementById('fStatus')  ||{value:'In Progress'}).value;
    const priority = (document.getElementById('fPriority')||{value:'Medium'}).value;
    const notes    = (document.getElementById('fNotes')   ||{value:''}).value.trim();

    if (!title)   { showToast('⚠️ Title likhna lazmi hai!'); return; }
    if (!subject) { showToast('⚠️ Subject likhna lazmi hai!'); return; }
    if (!due)     { showToast('⚠️ Due date select karein!'); return; }

    if (editingAssignId) {
        const idx = assignments.findIndex(a => a.id === editingAssignId);
        if (idx > -1) assignments[idx] = { ...assignments[idx], title, subject, due, status, priority, notes };
        showToast('✅ Assignment update ho gayi!');
    } else {
        const uid = Date.now().toString(36) + Math.random().toString(36).slice(2);
        assignments.push({ id: uid, title, subject, due, status, priority, notes, done: false });
        showToast('🎉 Assignment add ho gayi!');
    }
    saveAssignments(); closeModal(); renderAssignments();
}
(function loadDashboard() {

    /* ── helpers ── */
    function safeGet(key) {
        try { return JSON.parse(localStorage.getItem(key)) || []; }
        catch { return []; }
    }

    function todayStr() {
        return new Date().toISOString().slice(0, 10);
    }

    function daysUntil(dateStr) {
        if (!dateStr) return 999;
        const now = new Date(); now.setHours(0,0,0,0);
        const d   = new Date(dateStr + 'T00:00:00');
        return Math.round((d - now) / 86400000);
    }

    function esc(s) {
        return String(s)
            .replace(/&/g,'&amp;')
            .replace(/</g,'&lt;')
            .replace(/>/g,'&gt;');
    }

    function setNum(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    function fillList(id, items, emptyMsg) {
        const ul = document.getElementById(id);
        if (!ul) return;
        if (!items.length) {
            ul.innerHTML = `<li style="opacity:0.5">${emptyMsg}</li>`;
            return;
        }
        ul.innerHTML = items
            .map(html => `<li style="margin:6px 0;font-size:14px;">${html}</li>`)
            .join('');
    }

    /* ── TASKS ── */
    const tasks = safeGet('ssp_tasks');
    const today = todayStr();

    // "Today's tasks" = active tasks due today OR tasks with no due date that are still active (show max 5)
    const todayTasks = tasks.filter(t =>
        t.status !== 'done' && (t.due === today || !t.due)
    ).slice(0, 5);

    const doneTasks  = tasks.filter(t => t.status === 'done').length;

    setNum('dStatTasks', todayTasks.length);
    setNum('dStatDone',  doneTasks);

    fillList('dTaskList',
        todayTasks.map(t => {
            const pri = t.priority === 'High' ? '🔴' : t.priority === 'Medium' ? '🟡' : '🟢';
            return `${pri} ${esc(t.title)}`;
        }),
        'No active tasks for today.'
    );

    /* ── EXAMS ── */
    const exams = safeGet('ssp_exams');

    // Upcoming = not past, sorted by date, show next 5
    const upcomingExams = exams
        .filter(e => daysUntil(e.date) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5);

    setNum('dStatExams', upcomingExams.length);

    fillList('dExamList',
        upcomingExams.map(e => {
            const d = daysUntil(e.date);
            const tag = d === 0 ? '🔥 Today!'
                      : d === 1 ? '⚡ Tomorrow'
                      : `📅 ${e.date}`;
            return `${tag} — <strong>${esc(e.subject)}</strong>`;
        }),
        'No upcoming exams.'
    );

    /* ── ASSIGNMENTS ── */
    const assignments = safeGet('ssp_assignments');

    // Pending = not done
    const pending = assignments
        .filter(a => !a.done && a.status !== 'Done')
        .slice(0, 5);

    setNum('dStatAssign', pending.length);

    fillList('dAssignList',
        pending.map(a => {
            const urgency = a.status === 'Urgent' ? '🔴' : a.status === 'Due Soon' ? '🟡' : '📁';
            const due = a.due ? ` <span style="opacity:0.6;font-size:12px;">(${a.due})</span>` : '';
            return `${urgency} ${esc(a.title || a.subject)}${due}`;
        }),
        'No pending assignments. 🎉'
    );

})();

// ════════════════════════════════════════════════════════════════
// ── 7. SAFE PROFILE LOGIC (100% WORKING EDIT MODE)
// ════════════════════════════════════════════════════════════════

const defaultProfile = {
    name: "Sonia Maqsood",
    course: "BS Computer Science",
    roll: "70140809",
    email: "70140809@student.uol.edu.pk",
    bio: "Passionate student managing tasks and goals efficiently."
};

function loadProfileData() {
    // Agar page par profile elements nahi hain (jaise dashboard par), toh chup-chaap return ho jao
    const nameEl = document.getElementById('display-name');
    if (!nameEl) return;

    let currentProfile = JSON.parse(localStorage.getItem('studentProfile')) || defaultProfile;

    // View mode elements mapping safely
    if(document.getElementById('display-name'))   document.getElementById('display-name').innerText = currentProfile.name;
    if(document.getElementById('display-course')) document.getElementById('display-course').innerText = currentProfile.course;
    if(document.getElementById('display-roll'))   document.getElementById('display-roll').innerText = currentProfile.roll;
    if(document.getElementById('display-email'))  document.getElementById('display-email').innerText = currentProfile.email;
    if(document.getElementById('display-bio'))    document.getElementById('display-bio').innerText = currentProfile.bio;

    // Edit form inputs mapping safely
    if (document.getElementById('input-name')) {
        document.getElementById('input-name').value = currentProfile.name;
        document.getElementById('input-course').value = currentProfile.course;
        document.getElementById('input-roll').value = currentProfile.roll;
        document.getElementById('input-email').value = currentProfile.email;
        document.getElementById('input-bio').value = currentProfile.bio;
    }
}

function switchMode(mode) {
    const viewMode = document.getElementById('profile-view-mode');
    const editMode = document.getElementById('profile-edit-mode');

    if (!viewMode || !editMode) return; 

    if (mode === 'edit') {
        viewMode.style.display = 'none';
        editMode.style.display = 'block';
        // Mode switch hote hi inputs ko update karo taake purani values na dikhein
        loadProfileData();
    } else {
        viewMode.style.display = 'block';
        editMode.style.display = 'none';
    }
}

// Global scope check for handling form submit event safely
document.addEventListener('submit', function(e) {
    if (e.target && e.target.id === 'profileForm') {
        e.preventDefault(); // Browser reload roko

        // Inputs se fresh data securely read karna
        const nameInput   = document.getElementById('input-name');
        const courseInput = document.getElementById('input-course');
        const rollInput   = document.getElementById('input-roll');
        const emailInput  = document.getElementById('input-email');
        const bioInput    = document.getElementById('input-bio');

        if (!nameInput || !courseInput) return; // double check verification

        const freshData = {
            name: nameInput.value.trim(),
            course: courseInput.value.trim(),
            roll: rollInput ? rollInput.value.trim() : "",
            email: emailInput ? emailInput.value.trim() : "",
            bio: bioInput ? bioInput.value.trim() : ""
        };

        // Cache browser override
        localStorage.setItem('studentProfile', JSON.stringify(freshData));

        // Sync view state back instantly
        loadProfileData();
        switchMode('view');
        
        if (typeof showToast === "function") {
            showToast('✨ Profile updated successfully!');
        } else {
            alert('✨ Profile updated successfully!');
        }
    }
});

// Windows and DOM standard event binder
window.addEventListener('DOMContentLoaded', loadProfileData);

// ════════════════════════════════════════════════════════════════
// ── 8. STUDENT FEEDBACK LOGIC
// ════════════════════════════════════════════════════════════════

document.addEventListener('submit', function (e) {
    // Check karna ke submit hone wala form Feedback form hi hai
    if (e.target && e.target.id === 'feedbackForm') {
        e.preventDefault(); // Page load hone se rokna

        // Form elements se data capture karna
        const experience = document.getElementById('feed-experience').value;
        const suggestions = document.getElementById('feed-suggestions').value.trim();
        const improvements = document.getElementById('feed-improvements').value.trim();

        // Naya feedback object taiyar karna
        const newFeedback = {
            rating: experience,
            suggestions: suggestions,
            improvements: improvements,
            date: new Date().toLocaleDateString()
        };

        // LocalStorage se purane feedbacks nikalna (agar hain) ya khali array banana
        let feedbackList = JSON.parse(localStorage.getItem('studentFeedbacks')) || [];
        
        // Naye feedback ko list mein shamil karna
        feedbackList.push(newFeedback);

        // Dubara LocalStorage mein save kar dena
        localStorage.setItem('studentFeedbacks', JSON.stringify(feedbackList));

        // Form ko khali (Reset) kar dena
        document.getElementById('feedbackForm').reset();

        // Success message dikhana
        alert('✨ Thank you! Your feedback & ideas have been submitted successfully.');
        
        // User ko automatic wapas dashboard par bhej dena (Optional)
        window.location.href = '/dashboard';
    }
});

// ════════════════════════════════════════════════════════════════
// ── STUDENT STUDY PLANNER - MAIN CORE JAVASCRIPT FILE
// ════════════════════════════════════════════════════════════════

// ── 1. PROFILE SUB-SYSTEM CONTROLS (VIEW / EDIT TOGGLE)
function switchMode(mode) {
    const viewMode = document.getElementById('profile-view-mode');
    const editMode = document.getElementById('profile-edit-mode');
    
    if (!viewMode || !editMode) return;

    if (mode === 'edit') {
        viewMode.style.display = 'none';
        editMode.style.display = 'block';
        
        // Form inputs mein current text values pre-fill karna
        document.getElementById('input-name').value = document.getElementById('display-name').innerText;
        document.getElementById('input-course').value = document.getElementById('display-course').innerText.replace('🎓 ', '');
        document.getElementById('input-roll').value = document.getElementById('display-roll').innerText;
        document.getElementById('input-email').value = document.getElementById('display-email').innerText;
        document.getElementById('input-bio').value = document.getElementById('display-bio').innerText;
    } else {
        viewMode.style.display = 'block';
        editMode.style.display = 'none';
    }
}

// Profile Save handler binding listener
if (document.getElementById('profileForm')) {
    document.getElementById('profileForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        // Values ko UI par transfer karna
        document.getElementById('display-name').innerText = document.getElementById('input-name').value;
        document.getElementById('display-course').innerText = document.getElementById('input-course').value;
        document.getElementById('display-roll').innerText = document.getElementById('input-roll').value;
        document.getElementById('display-email').innerText = document.getElementById('input-email').value;
        document.getElementById('display-bio').innerText = document.getElementById('input-bio').value;
        
        switchMode('view');
        alert("🎉 Profile updated successfully!");
    });
}


//learn and earn

/* ============================================================
   quiz.js  —  AI-Powered Topic Quiz Engine (Groq Version)
   Place this file in: /static/quiz.js
   ============================================================ */

// ── CONFIG ──────────────────────────────────────────────────
const GROQ_API_KEY = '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'; // 👈 Your Groq key
let NUM_QUESTIONS = 20; 
const COINS_PER_CORRECT = 10;

// ── STATE ────────────────────────────────────────────────────
let selectedTopic = '';
let questions     = [];
let currentIdx    = 0;
let correctCount  = 0;
let wrongCount    = 0;
let sessionCoins  = 0;
let answered      = false;
let reviewLog     = [];

// ── INIT ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('coin-balance')) return;
    refreshCoinUI();
});

// ── COIN UI ──────────────────────────────────────────────────
function refreshCoinUI() {
    const bal = parseInt(localStorage.getItem('studyCoins')) || 0;
    document.getElementById('coin-balance').textContent = `${bal} Coins`;
}

// ── TOPIC SELECTION ──────────────────────────────────────────
function selectTopic(el) {
    document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    document.getElementById('custom-topic').value = '';
    selectedTopic = el.dataset.topic;
    updateStartBtn();
}

function onCustomInput() {
    document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('selected'));
    selectedTopic = document.getElementById('custom-topic').value.trim();
    updateStartBtn();
}

function updateStartBtn() {
    const btn = document.getElementById('btn-start');
    if (selectedTopic.length > 1) {
        btn.disabled = false;
        btn.textContent = `🚀 Start "${selectedTopic}" Quiz`;
    } else {
        btn.disabled = true;
        btn.textContent = 'Choose a topic first';
    }
}

// ── SCREEN SWITCHER ──────────────────────────────────────────
function showScreen(id) {
    document.querySelectorAll('.quiz-screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

// ── QUIZ START ───────────────────────────────────────────────
async function startQuiz() {
    if (!selectedTopic) return;

    // 🎯 STEP 1: Look at what the user typed. If they wrote "20", "10", etc., use that!
    const customText = document.getElementById('custom-topic').value;
    const extractedNumber = customText.match(/\b(5|10|20|15|25|30)\b/);

    if (extractedNumber) {
        NUM_QUESTIONS = parseInt(extractedNumber[0]);
    } else {
        // 🎯 STEP 2: Fall back to checking the dynamic Dropdown selection value
        const qtySelect = document.getElementById('quiz-length');
        if (qtySelect) {
            NUM_QUESTIONS = parseInt(qtySelect.value) || 20;
        }
    }

    showScreen('screen-loading');
    document.getElementById('loading-topic-name').textContent = `${selectedTopic} (${NUM_QUESTIONS} Qs)`;

    questions = await generateQuestionsFromGroq(selectedTopic);

    if (!questions || questions.length === 0) {
        alert('❌ Could not generate questions. Check your Groq API key or try again.');
        showScreen('screen-topic');
        return;
    }

    currentIdx   = 0;
    correctCount = 0;
    wrongCount   = 0;
    sessionCoins = 0;
    reviewLog    = [];
    answered     = false;

    document.getElementById('quiz-topic-tag').textContent = selectedTopic;
    showScreen('screen-quiz');
    renderCurrentQuestion();
}

// ── GROQ AI QUESTION GENERATOR ───────────────────────────────
async function generateQuestionsFromGroq(topic) {
    const prompt = `Generate exactly ${NUM_QUESTIONS} multiple-choice quiz questions about the topic: "${topic}".

RESPOND ONLY WITH A RAW JSON ARRAY. No explanation, no markdown tags, no wrapping backticks. Just the raw JSON array data.

Required structure format:
[
  {
    "q": "The question text?",
    "o": ["Option A", "Option B", "Option C", "Option D"],
    "c": 0,
    "exp": "One sentence explanation of why this answer is correct."
  }
]

Rules:
- You must return exactly ${NUM_QUESTIONS} questions item objects inside the array list. No more, no less.
- "c" is the zero-based index of the correct answer in "o"
- All 4 options must be realistic and plausible
- Make the questions challenging, advanced, and difficult.
- "exp" must be a single helpful sentence context.`;

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: 'llama-3.1-8b-instant', 
                max_tokens: 4000,              // Safe headroom space for rendering up to 20 questions
                temperature: 0.2,              // Lowered temperature keeps formatting strict & accurate
                messages: [{ role: 'user', content: prompt }]
            })
        });

        const data = await response.json();

        if (!data.choices || data.choices.length === 0) {
            console.error('Groq API error:', data);
            return null;
        }

        const rawText = data.choices[0].message.content.trim();
        
        // Robust Extraction Regex Strategy
        const jsonMatch = rawText.match(/\[([\s\S]*)]/);
        if (!jsonMatch) {
            console.error('No valid JSON array parsed from response text:', rawText);
            return null;
        }

        return JSON.parse(jsonMatch[0]);

    } catch (err) {
        console.error('generateQuestionsFromGroq execution exception error:', err);
        return null;
    }
}

// ── RENDER QUESTION ──────────────────────────────────────────
function renderCurrentQuestion() {
    const q     = questions[currentIdx];
    const total = questions.length;
    answered    = false;

    const pct = (currentIdx / total) * 100;
    document.getElementById('prog-fill').style.width = `${pct}%`;

    document.getElementById('quiz-q-counter').textContent = `Q ${currentIdx + 1} / ${total}`;
    document.getElementById('quiz-coin-live').textContent  = `🪙 ${sessionCoins}`;
    document.getElementById('q-text').textContent          = q.q;

    document.getElementById('feedback-bar').style.display = 'none';
    document.getElementById('btn-next').style.display     = 'none';

    const letters = ['A', 'B', 'C', 'D'];
    const list    = document.getElementById('opts-list');
    list.innerHTML = '';

    q.o.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.className = 'opt-btn';
        btn.innerHTML = `<span class="opt-letter">${letters[i]}</span><span class="opt-text">${optText}</span>`;
        btn.onclick   = () => handleAnswer(i, btn);
        list.appendChild(btn);
    });
}

// ── ANSWER HANDLER ───────────────────────────────────────────
function handleAnswer(chosenIdx, clickedBtn) {
    if (answered) return;
    answered = true;

    const q       = questions[currentIdx];
    const allBtns = document.querySelectorAll('.opt-btn');
    const fb      = document.getElementById('feedback-bar');

    allBtns.forEach(b => b.disabled = true);

    if (chosenIdx === q.c) {
        clickedBtn.classList.add('correct');
        clickedBtn.querySelector('.opt-letter').textContent = '✓';

        correctCount++;
        sessionCoins += COINS_PER_CORRECT;

        const total = (parseInt(localStorage.getItem('studyCoins')) || 0) + COINS_PER_CORRECT;
        localStorage.setItem('studyCoins', total);
        refreshCoinUI();

        fb.className   = 'feedback-bar feedback-correct';
        fb.textContent = `✅ Correct! ${q.exp}`;
        reviewLog.push({ q: q.q, isCorrect: true, chosen: q.o[chosenIdx], right: q.o[q.c] });

    } else {
        clickedBtn.classList.add('wrong');
        clickedBtn.querySelector('.opt-letter').textContent = '✗';

        allBtns[q.c].classList.add('correct');
        allBtns[q.c].querySelector('.opt-letter').textContent = '✓';

        wrongCount++;

        fb.className   = 'feedback-bar feedback-wrong';
        fb.textContent = `❌ Wrong! Correct answer: "${q.o[q.c]}". ${q.exp}`;
        reviewLog.push({ q: q.q, isCorrect: false, chosen: q.o[chosenIdx], right: q.o[q.c] });
    }

    fb.style.display = 'block';
    document.getElementById('btn-next').style.display    = 'block';
    document.getElementById('quiz-coin-live').textContent = `🪙 ${sessionCoins}`;
}

// ── NEXT QUESTION ────────────────────────────────────────────
function nextQuestion() {
    currentIdx++;
    if (currentIdx < questions.length) {
        renderCurrentQuestion();
    } else {
        showResults();
    }
}

// ── RESULTS SCREEN ───────────────────────────────────────────
function showResults() {
    const total = questions.length;
    const pct   = Math.round((correctCount / total) * 100);

    let grade, trophy, heading, message;

    if (pct === 100) {
        grade = 'S'; trophy = '🏆';
        heading = 'Perfect Score!';
        message = 'Absolutely flawless — you nailed every single question!';
    } else if (pct >= 80) {
        grade = 'A'; trophy = '🥇';
        heading = 'Excellent Work!';
        message = 'Outstanding performance — you really know this topic!';
    } else if (pct >= 60) {
        grade = 'B'; trophy = '👏';
        heading = 'Good Job!';
        message = 'Solid effort! A bit more revision and you\'ll hit the top.';
    } else if (pct >= 40) {
        grade = 'C'; trophy = '📚';
        heading = 'Keep Practicing!';
        message = 'You\'re on the right track — review the answers below and try again.';
    } else {
        grade = 'D'; trophy = '💪';
        heading = 'Don\'t Give Up!';
        message = 'Everyone starts somewhere — study the material and try again!';
    }

    document.getElementById('result-trophy').textContent  = trophy;
    document.getElementById('result-grade').textContent   = grade;
    document.getElementById('result-heading').textContent = `${selectedTopic} — ${heading}`;
    document.getElementById('result-message').textContent = message;
    document.getElementById('res-correct').textContent    = correctCount;
    document.getElementById('res-wrong').textContent      = wrongCount;
    document.getElementById('res-coins').textContent      = `+${sessionCoins}`;
    document.getElementById('score-pct-label').textContent = `${pct}%`;

    showScreen('screen-result');

    setTimeout(() => {
        document.getElementById('score-bar-fill').style.width = `${pct}%`;
    }, 300);

    const rev = document.getElementById('review-section');
    rev.innerHTML = '<h3 class="review-heading">📋 Answer Review</h3>';

    reviewLog.forEach((item, i) => {
        const div = document.createElement('div');
        div.className = `review-item ${item.isCorrect ? 'review-correct' : 'review-wrong'}`;
        div.innerHTML = `
            <div class="review-q-text">Q${i + 1}. ${item.q}</div>
            <div class="review-answer-row">
                ${item.isCorrect
                    ? `<span class="review-tag correct-tag">✅ ${item.chosen}</span>`
                    : `<span class="review-tag wrong-tag">❌ You: ${item.chosen}</span>
                       <span class="review-tag right-tag">✅ Correct: ${item.right}</span>`
                }
            </div>
        `;
        rev.appendChild(div);
    });
}

// ── NAVIGATION ───────────────────────────────────────────────
function goHome() {
    document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('selected'));
    document.getElementById('custom-topic').value = '';
    selectedTopic = '';
    const btn = document.getElementById('btn-start');
    btn.disabled    = true;
    btn.textContent = 'Choose a topic first';
    showScreen('screen-topic');
}

// Fix: Dynamic loop restart referencing active NUM_QUESTIONS context length
function retryQuiz() {
    currentIdx   = 0;
    correctCount = 0;
    wrongCount   = 0;
    sessionCoins = 0;
    reviewLog    = [];
    answered     = false;
    document.getElementById('quiz-topic-tag').textContent = selectedTopic;
    showScreen('screen-quiz');
    renderCurrentQuestion();
}