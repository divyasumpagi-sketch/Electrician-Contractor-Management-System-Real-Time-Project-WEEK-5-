/* =========================================
   ElecPro — Frontend JS — Flask Backend API
   ========================================= */
'use strict';

const API_BASE = '';

async function api(method, endpoint, body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' };
  if (body) opts.body = JSON.stringify(body);
  try {
    const res = await fetch(API_BASE + endpoint, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  } catch (err) { throw err; }
}

const GET  = (url)       => api('GET',    url);
const POST = (url, body) => api('POST',   url, body);
const PUT  = (url, body) => api('PUT',    url, body);
const DEL  = (url)       => api('DELETE', url);

// ─── Session ─────────────────────────────────────────────────────────
let currentUser = null;

async function loadSession() {
  try {
    const data = await GET('/api/me');
    currentUser = data;
    return currentUser;
  } catch { currentUser = null; return null; }
}

function getSession() { return currentUser; }

// Determine the correct base path depending on where we are
function getBasePath() {
  const path = window.location.pathname;
  // If we are inside /pages/ or served via /pages/<file>, go up one level
  if (path.includes('/pages/')) return '../';
  return '';
}

function redirectDashboard(role) {
  const base = getBasePath();
  const map = {
    admin:       base + 'pages/admin-dashboard.html',
    electrician: base + 'pages/elec-dashboard.html',
    user:        base + 'pages/user-dashboard.html',
  };
  window.location.href = map[role] || (base + 'pages/login.html');
}

function goTo(page) {
  // Navigate to a pages/ file relative to current location
  const path = window.location.pathname;
  if (path.includes('/pages/')) {
    window.location.href = page;
  } else {
    window.location.href = 'pages/' + page;
  }
}

// ─── Auth Guards ─────────────────────────────────────────────────────
async function requireAuth() {
  const u = await loadSession();
  if (!u) { goTo('login.html'); return false; }
  return true;
}

async function requireRole(...roles) {
  const u = await loadSession();
  if (!u || !roles.includes(u.role)) { goTo('login.html'); return false; }
  return true;
}

// ─── Toast ────────────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const icons = { success:'fa-check-circle', error:'fa-times-circle', info:'fa-info-circle', warning:'fa-exclamation-circle' };
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type]} toast-icon"></i><span class="toast-msg">${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0'; toast.style.transition = '.3s';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ─── Modals ───────────────────────────────────────────────────────────
function openModal(id)  { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

// ─── Sidebar ──────────────────────────────────────────────────────────
function initSidebar() {
  const sidebar   = document.querySelector('.sidebar');
  const overlay   = document.querySelector('.sidebar-overlay');
  const hamburger = document.querySelector('.hamburger');
  if (!sidebar) return;

  hamburger?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay?.classList.toggle('open');
  });
  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  });

  // Delegation: nav is often injected after load — one listener covers all pages
  if (!sidebar.dataset.navDelegation) {
    sidebar.dataset.navDelegation = '1';
    sidebar.addEventListener('click', (e) => {
      const item = e.target.closest('.nav-item[data-page]');
      if (item) window.location.href = item.dataset.page;
    });
  }

  document.querySelector('.logout-btn')?.addEventListener('click', async () => {
    await POST('/api/logout');
    window.location.href = getBasePath() + 'index.html';
  });
}

function renderSidebarUser() {
  const u = getSession();
  if (!u) return;
  const nameEl   = document.querySelector('.sidebar-user .name');
  const roleEl   = document.querySelector('.sidebar-user .role');
  const avatarEl = document.querySelector('.sidebar-user .user-avatar');
  const badgeEl  = document.querySelector('.sidebar-user .role-badge');
  if (nameEl)   nameEl.textContent   = u.name;
  if (roleEl)   roleEl.textContent   = u.role;
  if (avatarEl) avatarEl.textContent = u.avatar || u.name[0];
  if (badgeEl)  { badgeEl.textContent = u.role; badgeEl.className = `role-badge role-${u.role}`; }
  // Also update top-bar avatar if present
  const topAv = document.querySelector('.top-bar-actions .user-avatar');
  if (topAv) topAv.textContent = u.avatar || u.name[0];
}

// ─── Helpers ──────────────────────────────────────────────────────────
function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusBadge(status) {
  const map   = { active:'badge-active', pending:'badge-pending', completed:'badge-completed', cancelled:'badge-cancelled', inprogress:'badge-inprogress', inactive:'badge-cancelled' };
  const label = { active:'Active', pending:'Pending', completed:'Completed', cancelled:'Cancelled', inprogress:'In Progress', inactive:'Inactive' };
  return `<span class="status-badge ${map[status]||''}">${label[status]||status}</span>`;
}

function priorityBadge(p) {
  const map = { high:'badge-cancelled', medium:'badge-pending', low:'badge-completed' };
  return `<span class="status-badge ${map[p]||''}">${p||'—'}</span>`;
}

function avatarColor(idx) {
  const colors = ['#1e6fd9','#00b37d','#f5a623','#e5303a','#7c3aed','#0ea5e9'];
  return colors[idx % colors.length];
}

function confirmAction(msg, callback) { if (confirm(msg)) callback(); }

function initScrollNav() {
  const nav = document.querySelector('.top-nav');
  if (!nav) return;
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 20));
}

// ─── LOGIN ────────────────────────────────────────────────────────────
function initLoginForm() {
  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email    = form.querySelector('#loginEmail').value.trim();
    const password = form.querySelector('#loginPass').value;
    if (!email || !password) { showToast('Please fill in all fields.', 'error'); return; }
    try {
      const data = await POST('/api/login', { email, password });
      showToast(`Welcome back, ${data.user.name}!`, 'success');
      currentUser = data.user;
      setTimeout(() => redirectDashboard(data.user.role), 700);
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.querySelectorAll('.demo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      form.querySelector('#loginEmail').value = btn.dataset.email;
      form.querySelector('#loginPass').value  = btn.dataset.pass;
    });
  });

  form.querySelectorAll('.toggle-pass').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      if (input.type === 'password') { input.type = 'text'; btn.innerHTML = '<i class="fas fa-eye-slash"></i>'; }
      else { input.type = 'password'; btn.innerHTML = '<i class="fas fa-eye"></i>'; }
    });
  });
}

// ─── REGISTER ────────────────────────────────────────────────────────
function initRegisterForm() {
  const form = document.getElementById('registerForm');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const pass    = document.getElementById('regPass')?.value;
    const confirm = document.getElementById('regPassConfirm')?.value;
    const agreed  = document.getElementById('agreeTerms')?.checked;
    if (confirm && pass !== confirm) { showToast('Passwords do not match.', 'error'); return; }
    if (!agreed) { showToast('Please agree to the Terms of Service.', 'error'); return; }

    const data = {
      name:     form.querySelector('#regName').value.trim(),
      phone:    form.querySelector('#regPhone')?.value.trim() || '',
      email:    form.querySelector('#regEmail').value.trim(),
      role:     form.querySelector('#regRole').value,
      password: pass,
    };
    if (!data.name || !data.email || !data.password || !data.role) {
      showToast('Please fill all required fields.', 'error'); return;
    }
    if (data.password.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }

    try {
      const result = await POST('/api/register', data);
      showToast('Account created! Redirecting...', 'success');
      currentUser = result.user;
      setTimeout(() => redirectDashboard(result.user.role), 800);
    } catch (err) { showToast(err.message, 'error'); }
  });

  const roleDescs = {
    admin:       '👑 Full system access — manage all electricians, jobs, tasks, materials, and reports.',
    electrician: '⚡ View and update your assigned jobs and tasks, track materials on your projects.',
    user:        '👤 Browse available electricians and view overall job statuses (read-only).',
  };
  document.getElementById('regRole')?.addEventListener('change', e => {
    const desc = roleDescs[e.target.value];
    const box  = document.getElementById('roleDesc');
    const text = document.getElementById('roleDescText');
    if (desc && box && text) { text.textContent = desc; box.style.display = 'block'; }
    else if (box) box.style.display = 'none';
  });

  document.querySelectorAll('.toggle-pass').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      if (input.type === 'password') { input.type = 'text'; btn.innerHTML = '<i class="fas fa-eye-slash"></i>'; }
      else { input.type = 'password'; btn.innerHTML = '<i class="fas fa-eye"></i>'; }
    });
  });
}

// ─── ADMIN DASHBOARD ─────────────────────────────────────────────────
async function initAdminDashboard() {
  if (!await requireRole('admin')) return;
  renderSidebarUser();
  try {
    const [stats, jobs] = await Promise.all([ GET('/api/dashboard/stats'), GET('/api/jobs') ]);
    const el = id => document.getElementById(id);
    if (el('stat-electricians')) el('stat-electricians').textContent = stats.electricians;
    if (el('stat-active-jobs'))  el('stat-active-jobs').textContent  = stats.active_jobs;
    if (el('stat-pending'))      el('stat-pending').textContent      = stats.pending_tasks;
    if (el('stat-completed'))    el('stat-completed').textContent    = stats.completed_jobs;

    const tbody = document.getElementById('recentJobsTable');
    if (tbody) {
      tbody.innerHTML = jobs.slice(0, 5).map((j, i) => `
        <tr>
          <td><span class="avatar-cell">
            <span class="avatar-sm" style="background:${avatarColor(i)}">${j.electricianAvatar || '?'}</span>
            ${j.title}
          </span></td>
          <td>${j.location || '—'}</td>
          <td>${j.electricianName || 'Unassigned'}</td>
          <td>${formatDate(j.deadline)}</td>
          <td>${statusBadge(j.status)}</td>
        </tr>`).join('');
    }

    const feed = document.getElementById('activityFeed');
    if (feed) {
      const activities = [
        { type:'blue',   icon:'fa-bolt',     text:'Kavya started Residential Rewiring', time:'2 hours ago' },
        { type:'green',  icon:'fa-check',    text:'Solar Installation marked as completed', time:'5 hours ago' },
        { type:'yellow', icon:'fa-user-plus',text:'New electrician Prema registered', time:'Yesterday' },
        { type:'blue',   icon:'fa-tasks',    text:'Task "Install new conduit" updated', time:'Yesterday' },
        { type:'red',    icon:'fa-times',    text:'Office Renovation job cancelled', time:'2 days ago' },
      ];
      feed.innerHTML = activities.map(a => `
        <div class="activity-item">
          <div class="activity-dot ${a.type}"><i class="fas ${a.icon}"></i></div>
          <div class="activity-content">
            <div class="act-title">${a.text}</div>
            <div class="act-time">${a.time}</div>
          </div>
        </div>`).join('');
    }
  } catch (err) { showToast('Failed to load dashboard data.', 'error'); }
}

// ─── ELECTRICIANS ─────────────────────────────────────────────────────
async function initElectricians() {
  if (!await requireAuth()) return;
  renderSidebarUser();
  const isAdmin = getSession()?.role === 'admin';
  // Show add button only for admin
  if (!isAdmin) {
    const btn = document.getElementById('addElecBtn');
    if (btn) btn.style.display = 'none';
  }

  let electricians = [];
  let editingId = null;

  async function loadElectricians() {
    electricians = await GET('/api/electricians');
    renderTable(electricians);
    // Update stat cards
    const totalEl    = document.getElementById('total-elec');
    const activeEl   = document.getElementById('active-elec');
    const inactiveEl = document.getElementById('inactive-elec');
    const onjobEl    = document.getElementById('onjob-elec');
    if (totalEl)    totalEl.textContent    = electricians.length;
    if (activeEl)   activeEl.textContent   = electricians.filter(e => e.status === 'active').length;
    if (inactiveEl) inactiveEl.textContent = electricians.filter(e => e.status === 'inactive').length;
    if (onjobEl)    onjobEl.textContent    = electricians.filter(e => e.activeJobs > 0).length;
    // Show Add button only for admin
    const addBtn = document.getElementById('addElecBtn');
    if (addBtn && isAdmin) addBtn.style.display = '';
  }

  function renderTable(elecs) {
    const tbody = document.querySelector('#elecTable tbody');
    if (!tbody) return;
    const actionsCol = isAdmin
      ? `<td>
          <div style="display:flex;gap:8px">
            <button class="btn btn-ghost btn-sm" onclick="editElec(${e.id})"><i class="fas fa-edit"></i> Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteElec(${e.id})"><i class="fas fa-trash"></i></button>
          </div>
        </td>`
      : '<td><span style="font-size:.82rem;color:var(--grey-text)">View only</span></td>';
    tbody.innerHTML = elecs.length ? elecs.map(e => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:36px;height:36px;border-radius:50%;background:${avatarColor(e.id)};display:grid;place-items:center;color:#fff;font-weight:700;font-size:.82rem">${e.avatar}</div>
            <div>
              <div style="font-weight:600">${e.name}</div>
              <div style="font-size:.8rem;color:var(--grey-text)">${e.email}</div>
            </div>
          </div>
        </td>
        <td>${e.phone || '—'}</td>
        <td><span class="status-badge badge-active" style="background:rgba(30,111,217,.1);color:var(--blue-main)">${e.specialization || 'General'}</span></td>
        <td>${e.activeJobs || 0}</td>
        <td>${statusBadge(e.status)}</td>
        ${actionsCol}
      </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--grey-text);padding:30px">No electricians found.</td></tr>`;
  }

  document.querySelector('#elecSearch input')?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    renderTable(electricians.filter(el => `${el.name} ${el.email} ${el.specialization}`.toLowerCase().includes(q)));
  });
  document.getElementById('specFilter')?.addEventListener('change', e => {
    renderTable(e.target.value ? electricians.filter(el => el.specialization === e.target.value) : electricians);
  });
  document.getElementById('statusElecFilter')?.addEventListener('change', e => {
    renderTable(e.target.value ? electricians.filter(el => el.status === e.target.value) : electricians);
  });

  document.getElementById('addElecBtn')?.addEventListener('click', () => {
    editingId = null;
    document.getElementById('elecModalTitle').textContent = 'Add Electrician';
    document.getElementById('elecForm').reset();
    openModal('elecModal');
  });

  document.getElementById('elecForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const body = {
      name:           document.getElementById('ef-name').value.trim(),
      email:          document.getElementById('ef-email').value.trim(),
      phone:          document.getElementById('ef-phone').value.trim(),
      specialization: document.getElementById('ef-spec').value,
      status:         document.getElementById('ef-status').value,
    };
    try {
      if (editingId) { await PUT(`/api/electricians/${editingId}`, body); showToast('Electrician updated!', 'success'); }
      else           { await POST('/api/electricians', body); showToast('Electrician added!', 'success'); }
      closeModal('elecModal');
      await loadElectricians();
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.getElementById('cancelElecModal')?.addEventListener('click', () => closeModal('elecModal'));

  window.editElec = (id) => {
    editingId = id;
    const e = electricians.find(x => x.id === id);
    if (!e) return;
    document.getElementById('elecModalTitle').textContent = 'Edit Electrician';
    document.getElementById('ef-name').value   = e.name;
    document.getElementById('ef-email').value  = e.email;
    document.getElementById('ef-phone').value  = e.phone || '';
    document.getElementById('ef-spec').value   = e.specialization || '';
    document.getElementById('ef-status').value = e.status;
    openModal('elecModal');
  };

  window.deleteElec = (id) => {
    confirmAction('Delete this electrician? This cannot be undone.', async () => {
      try { await DEL(`/api/electricians/${id}`); showToast('Electrician deleted.', 'success'); await loadElectricians(); }
      catch (err) { showToast(err.message, 'error'); }
    });
  };

  await loadElectricians();
}

// ─── JOBS ─────────────────────────────────────────────────────────────
async function initJobs() {
  if (!await requireAuth()) return;
  renderSidebarUser();

  let allJobs = [];
  let allElecs = [];
  const role    = getSession()?.role;
  const isAdmin = role === 'admin';
  const isElec  = role === 'electrician';

  async function loadJobs() {
    [allJobs, allElecs] = await Promise.all([GET('/api/jobs'), GET('/api/electricians')]);
    applyJobFilters();
    populateElecDropdown(allElecs);
  }

  function currentJobFilters() {
    const statusEl = document.getElementById('statusFilter');
    const priEl    = document.getElementById('jobPriorityFilter');
    const searchEl = document.getElementById('jobSearchInput');
    return {
      status: statusEl?.value || '',
      priority: priEl?.value || '',
      q: (searchEl?.value || '').toLowerCase().trim(),
    };
  }

  function applyJobFilters() {
    const { status, priority, q } = currentJobFilters();
    let list = allJobs;
    if (status) list = list.filter(j => j.status === status);
    if (priority) list = list.filter(j => j.priority === priority);
    if (q) list = list.filter(j => `${j.title} ${j.location || ''}`.toLowerCase().includes(q));
    renderJobTable(list);
  }

  function populateElecDropdown(elecs) {
    const sel = document.getElementById('jf-electrician');
    if (!sel) return;
    sel.innerHTML = '<option value="">Unassigned</option>' +
      elecs.map(e => `<option value="${e.id}">${e.name} — ${e.specialization}</option>`).join('');
  }

  function renderJobTable(jobs) {
    const tbody = document.querySelector('#jobTable tbody');
    if (!tbody) return;
    tbody.innerHTML = jobs.length ? jobs.map(j => `
      <tr>
        <td style="font-weight:600">${j.title}</td>
        <td><i class="fas fa-map-marker-alt" style="color:var(--grey-text);margin-right:5px"></i>${j.location || '—'}</td>
        <td>${j.electricianName || 'Unassigned'}</td>
        <td>${formatDate(j.deadline)}</td>
        <td>${priorityBadge(j.priority)}</td>
        <td>${statusBadge(j.status)}</td>
        <td>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${isAdmin ? `
              <button class="btn btn-ghost btn-sm" onclick="editJob(${j.id})"><i class="fas fa-edit"></i></button>
              <button class="btn btn-danger btn-sm" onclick="deleteJob(${j.id})"><i class="fas fa-trash"></i></button>
            ` : isElec ? `
              <select class="form-control" style="max-width:140px;padding:6px 10px;font-size:.8rem" id="job-st-${j.id}"
                onchange="window.updateMyJobStatus(${j.id}, this.value)">
                <option value="pending" ${j.status==='pending'?'selected':''}>Pending</option>
                <option value="inprogress" ${j.status==='inprogress'?'selected':''}>In Progress</option>
                <option value="completed" ${j.status==='completed'?'selected':''}>Completed</option>
                <option value="cancelled" ${j.status==='cancelled'?'selected':''}>Cancelled</option>
              </select>
            ` : `<span style="font-size:.82rem;color:var(--grey-text)">View only</span>`}
          </div>
        </td>
      </tr>`).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--grey-text);padding:30px">No jobs found.</td></tr>';
  }

  if (isAdmin) {
    document.getElementById('addJobBtn')?.addEventListener('click', () => {
      window._editingJobId = null;
      document.getElementById('jobModalTitle').textContent = 'Add Job';
      document.getElementById('jobForm').reset();
      openModal('jobModal');
    });

    document.getElementById('jobForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const body = {
        title:      document.getElementById('jf-title').value.trim(),
        location:   document.getElementById('jf-location').value.trim(),
        deadline:   document.getElementById('jf-deadline').value,
        priority:   document.getElementById('jf-priority').value,
        assignedTo: Number(document.getElementById('jf-electrician').value) || null,
        status:     document.getElementById('jf-status').value,
        desc:       document.getElementById('jf-desc').value.trim(),
      };
      try {
        if (window._editingJobId) { await PUT(`/api/jobs/${window._editingJobId}`, body); showToast('Job updated!', 'success'); }
        else                      { await POST('/api/jobs', body); showToast('Job created!', 'success'); }
        closeModal('jobModal');
        await loadJobs();
      } catch (err) { showToast(err.message, 'error'); }
    });

    window.editJob = (id) => {
      window._editingJobId = id;
      const j = allJobs.find(x => x.id === id);
      if (!j) return;
      document.getElementById('jobModalTitle').textContent = 'Edit Job';
      document.getElementById('jf-title').value       = j.title;
      document.getElementById('jf-location').value    = j.location || '';
      document.getElementById('jf-deadline').value    = j.deadline || '';
      document.getElementById('jf-priority').value    = j.priority;
      document.getElementById('jf-electrician').value = j.assignedTo || '';
      document.getElementById('jf-status').value      = j.status;
      document.getElementById('jf-desc').value        = j.desc || '';
      openModal('jobModal');
    };

    window.deleteJob = (id) => {
      confirmAction('Delete this job and all its tasks?', async () => {
        try { await DEL(`/api/jobs/${id}`); showToast('Job deleted.', 'success'); await loadJobs(); }
        catch (err) { showToast(err.message, 'error'); }
      });
    };
  }

  window.updateMyJobStatus = async (jid, status) => {
    try {
      await PUT(`/api/jobs/${jid}`, { status });
      showToast('Job status updated.', 'success');
      await loadJobs();
    } catch (err) { showToast(err.message, 'error'); }
  };

  document.getElementById('statusFilter')?.addEventListener('change', applyJobFilters);
  document.getElementById('jobPriorityFilter')?.addEventListener('change', applyJobFilters);
  document.getElementById('cancelJobModal')?.addEventListener('click', () => closeModal('jobModal'));
  document.getElementById('jobSearchInput')?.addEventListener('input', applyJobFilters);

  await loadJobs();
}

// ─── TASKS ────────────────────────────────────────────────────────────
async function initTasks() {
  if (!await requireAuth()) return;
  renderSidebarUser();

  let allTasks = [];
  const role    = getSession()?.role;
  const isAdmin = role === 'admin';

  async function loadTasks() {
    const [tasks, jobs, elecs] = await Promise.all([GET('/api/tasks'), GET('/api/jobs'), GET('/api/electricians')]);
    allTasks = tasks;
    const el = id => document.getElementById(id);
    if (el('t-total'))   el('t-total').textContent   = tasks.length;
    if (el('t-pending')) el('t-pending').textContent = tasks.filter(t=>t.status==='pending').length;
    if (el('t-inprog'))  el('t-inprog').textContent  = tasks.filter(t=>t.status==='inprogress').length;
    if (el('t-done'))    el('t-done').textContent    = tasks.filter(t=>t.status==='completed').length;
    renderTaskTable(tasks);

    const jobSel  = document.getElementById('tf-job');
    const elecSel = document.getElementById('tf-elec');
    if (jobSel)  jobSel.innerHTML  = jobs.map(j  => `<option value="${j.id}">${j.title}</option>`).join('');
    if (elecSel) elecSel.innerHTML = '<option value="">Unassigned</option>' + elecs.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
  }

  function renderTaskTable(tasks) {
    const tbody = document.querySelector('#taskTable tbody');
    if (!tbody) return;
    tbody.innerHTML = tasks.length ? tasks.map(t => `
      <tr>
        <td style="font-weight:600">${t.title}</td>
        <td>${t.jobTitle || '—'}</td>
        <td>${t.electricianName || 'Unassigned'}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="progress-bar" style="flex:1"><div class="progress-fill" style="width:${t.progress}%"></div></div>
            <span style="font-size:.8rem;color:var(--grey-text);min-width:32px">${t.progress}%</span>
          </div>
        </td>
        <td>${statusBadge(t.status)}</td>
        <td>${formatDate(t.due)}</td>
        <td>
          <div style="display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm" onclick="editTask(${t.id})"><i class="fas fa-edit"></i></button>
            ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="deleteTask(${t.id})"><i class="fas fa-trash"></i></button>` : ''}
          </div>
        </td>
      </tr>`).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--grey-text);padding:30px">No tasks found.</td></tr>';
  }

  if (isAdmin) {
    document.getElementById('addTaskBtn')?.addEventListener('click', () => {
      window._editingTaskId = null;
      document.getElementById('taskModalTitle').textContent = 'Add Task';
      document.getElementById('taskForm')?.reset();
      openModal('taskModal');
    });

    document.getElementById('taskForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const body = {
        title:      document.getElementById('tf-title').value.trim(),
        jobId:      Number(document.getElementById('tf-job').value),
        assignedTo: Number(document.getElementById('tf-elec').value) || null,
        status:     document.getElementById('tf-status').value,
        progress:   Number(document.getElementById('tf-progress').value),
        due:        document.getElementById('tf-due').value,
      };
      try {
        if (window._editingTaskId) { await PUT(`/api/tasks/${window._editingTaskId}`, body); showToast('Task updated!', 'success'); }
        else                       { await POST('/api/tasks', body); showToast('Task created!', 'success'); }
        closeModal('taskModal');
        await loadTasks();
      } catch (err) { showToast(err.message, 'error'); }
    });

    window.deleteTask = (id) => {
      confirmAction('Delete this task?', async () => {
        try { await DEL(`/api/tasks/${id}`); showToast('Task deleted.', 'success'); await loadTasks(); }
        catch (err) { showToast(err.message, 'error'); }
      });
    };
  }

  window.editTask = (id) => {
    window._editingTaskId = id;
    const t = allTasks.find(x => x.id === id);
    if (!t) return;
    document.getElementById('taskModalTitle').textContent = window._editingTaskId ? 'Edit Task' : 'Add Task';
    const s = (sel, val) => { const el = document.getElementById(sel); if (el) el.value = val; };
    s('tf-title', t.title); s('tf-job', t.jobId); s('tf-elec', t.assignedTo || '');
    s('tf-status', t.status); s('tf-progress', t.progress); s('tf-due', t.due || '');
    openModal('taskModal');
  };

  document.getElementById('taskStatusFilter')?.addEventListener('change', e => {
    renderTaskTable(e.target.value ? allTasks.filter(t => t.status === e.target.value) : allTasks);
  });
  document.getElementById('taskSearchInput')?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    renderTaskTable(q ? allTasks.filter(t => t.title.toLowerCase().includes(q)) : allTasks);
  });

  await loadTasks();
}

// ─── MATERIALS ────────────────────────────────────────────────────────
async function initMaterials() {
  if (!await requireAuth()) return;
  renderSidebarUser();

  let allMats = [];
  const isAdmin = getSession()?.role === 'admin';

  function applyMatFilters() {
    const cat = document.getElementById('catFilter')?.value || '';
    const q = (document.getElementById('matSearchInput')?.value || '').toLowerCase().trim();
    let list = allMats;
    if (cat) list = list.filter(m => m.category === cat);
    if (q) list = list.filter(m => m.name.toLowerCase().includes(q));
    render(list);
  }

  async function loadMaterials() {
    allMats = await GET('/api/materials');
    const low = allMats.filter(m => m.lowStock).length;
    const el = id => document.getElementById(id);
    if (el('mat-total-types')) el('mat-total-types').textContent = allMats.length;
    if (el('mat-low-stock')) el('mat-low-stock').textContent = low;
    if (el('mat-well-stocked')) el('mat-well-stocked').textContent = Math.max(0, allMats.length - low);
    applyMatFilters();
  }

  function render(mats) {
    const tbody = document.querySelector('#matTable tbody');
    if (!tbody) return;
    tbody.innerHTML = mats.length ? mats.map(m => `
      <tr>
        <td style="font-weight:600">
          ${m.lowStock ? '<i class="fas fa-exclamation-triangle" style="color:var(--warning);margin-right:6px"></i>' : ''}
          ${m.name}
        </td>
        <td><span class="status-badge badge-active" style="background:rgba(30,111,217,.1);color:var(--blue-main)">${m.category}</span></td>
        <td>${m.qty} ${m.unit}</td>
        <td>${m.used} ${m.unit}</td>
        <td style="font-weight:600;color:${m.remaining < 20 ? 'var(--danger)' : 'var(--success)'}">${m.remaining} ${m.unit}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="progress-bar" style="flex:1"><div class="progress-fill ${m.pct>80?'yellow':''}" style="width:${m.pct}%"></div></div>
            <span style="font-size:.8rem">${m.pct}%</span>
          </div>
        </td>
        <td>
          ${isAdmin ? `
            <div style="display:flex;gap:6px">
              <button class="btn btn-ghost btn-sm" onclick="editMat(${m.id})"><i class="fas fa-edit"></i></button>
              <button class="btn btn-danger btn-sm" onclick="deleteMat(${m.id})"><i class="fas fa-trash"></i></button>
            </div>
          ` : '<span style="font-size:.82rem;color:var(--grey-text)">View only</span>'}
        </td>
      </tr>`).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--grey-text);padding:30px">No materials found.</td></tr>';
  }

  if (isAdmin) {
    document.getElementById('addMatBtn')?.addEventListener('click', () => {
      window._editingMatId = null;
      const title = document.getElementById('matModalTitle');
      if (title) title.textContent = 'Add Material';
      document.getElementById('matForm')?.reset();
      openModal('matModal');
    });

    document.getElementById('matForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const body = {
        name:     document.getElementById('mf-name').value.trim(),
        qty:      document.getElementById('mf-qty').value,
        unit:     document.getElementById('mf-unit').value.trim(),
        category: document.getElementById('mf-cat').value,
        used:     document.getElementById('mf-used')?.value ?? '0',
      };
      try {
        if (window._editingMatId) { await PUT(`/api/materials/${window._editingMatId}`, body); showToast('Material updated!', 'success'); }
        else                      { await POST('/api/materials', body); showToast('Material added!', 'success'); }
        closeModal('matModal');
        await loadMaterials();
      } catch (err) { showToast(err.message, 'error'); }
    });

    window.editMat = (id) => {
      window._editingMatId = id;
      const m = allMats.find(x => x.id === id);
      if (!m) return;
      const title = document.getElementById('matModalTitle');
      if (title) title.textContent = 'Edit Material';
      document.getElementById('mf-name').value = m.name;
      document.getElementById('mf-qty').value  = m.qty;
      document.getElementById('mf-unit').value = m.unit;
      document.getElementById('mf-cat').value  = m.category;
      const usedEl = document.getElementById('mf-used');
      if (usedEl) usedEl.value = m.used ?? 0;
      openModal('matModal');
    };

    window.deleteMat = (id) => {
      confirmAction('Delete this material?', async () => {
        try { await DEL(`/api/materials/${id}`); showToast('Material deleted.', 'success'); await loadMaterials(); }
        catch (err) { showToast(err.message, 'error'); }
      });
    };

    document.getElementById('cancelMatModal')?.addEventListener('click', () => closeModal('matModal'));
  }

  document.getElementById('catFilter')?.addEventListener('change', applyMatFilters);
  document.getElementById('matSearchInput')?.addEventListener('input', applyMatFilters);

  await loadMaterials();
}

function downloadCsv(filename, rows) {
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function bindReportsPageOnce() {
  if (window.__reportsPageBound) return;
  window.__reportsPageBound = true;
  document.getElementById('exportJobBreakdownBtn')?.addEventListener('click', () => {
    const rows = window._lastReportBreakdown;
    if (!rows?.length) { showToast('Nothing to export yet. Refresh first.', 'info'); return; }
    const header = ['Electrician', 'Pending', 'In Progress', 'Completed', 'Cancelled', 'Total'];
    const dataRows = rows.map((r) => [r.electrician, r.pending, r.inprogress, r.completed, r.cancelled, r.total]);
    downloadCsv('job-status-breakdown.csv', [header, ...dataRows]);
    showToast('CSV downloaded.', 'success');
  });
  document.querySelectorAll('.report-generic-export').forEach((btn) => {
    btn.addEventListener('click', () => showToast('Export for this report type is not implemented yet.', 'info'));
  });
  document.querySelectorAll('.report-generate-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      showToast('Refreshing report...', 'info');
      await initReports();
    });
  });
}

// ─── REPORTS ─────────────────────────────────────────────────────────
async function initReports() {
  if (!await requireRole('admin')) return;
  renderSidebarUser();
  bindReportsPageOnce();

  try {
    const data = await GET('/api/reports/summary');
    const t = data.totals || {};
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('rep-total-jobs', t.jobs ?? '—');
    set('rep-completed-jobs', t.completed_jobs ?? '—');
    set('rep-total-tasks', t.tasks ?? '—');
    set('rep-low-stock', t.low_stock ?? '—');

    const tbody = document.getElementById('jobBreakdown');
    if (tbody) {
      tbody.innerHTML = data.job_breakdown.map(row => `
        <tr>
          <td style="font-weight:600">${row.electrician}</td>
          <td>${row.pending}</td>
          <td>${row.inprogress}</td>
          <td style="color:var(--success);font-weight:600">${row.completed}</td>
          <td style="color:var(--danger)">${row.cancelled}</td>
          <td style="font-weight:700">${row.total}</td>
        </tr>`).join('');
    }

    const matList = document.getElementById('matUsageList');
    if (matList) {
      matList.innerHTML = data.material_usage.map(m => `
        <div style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;margin-bottom:5px">
            <span style="font-size:.85rem;font-weight:500">${m.name}</span>
            <span style="font-size:.8rem;color:var(--grey-text)">${m.used}/${m.qty} ${m.unit} (${m.pct}%)</span>
          </div>
          <div class="progress-bar"><div class="progress-fill ${m.pct>80?'yellow':''}" style="width:${m.pct}%"></div></div>
        </div>`).join('');
    }
    window._lastReportBreakdown = data.job_breakdown || [];
  } catch (err) { showToast('Failed to load reports.', 'error'); }

  const chartBar = document.getElementById('chartBar');
  if (chartBar) {
    const months = ['Jan','Feb','Mar','Apr','May','Jun'];
    const vals   = [12, 19, 8, 24, 16, 22];
    chartBar.innerHTML = months.map((m, i) => `
      <div style="display:flex;align-items:center;gap:14px">
        <div style="width:40px;font-size:.82rem;color:var(--grey-text);text-align:right">${m}</div>
        <div style="flex:1">
          <div class="progress-bar" style="height:22px;border-radius:6px">
            <div class="progress-fill" style="width:${(vals[i]/30)*100}%;height:100%;border-radius:6px;display:flex;align-items:center;padding-left:10px">
              <span style="font-size:.78rem;font-weight:700;color:#fff">${vals[i]} tasks</span>
            </div>
          </div>
        </div>
      </div>`).join('');
  }
}

// ─── PROFILE ─────────────────────────────────────────────────────────
async function initProfile() {
  if (!await requireAuth()) return;
  renderSidebarUser();

  const u  = getSession();
  const el = id => document.getElementById(id);

  if (el('prof-avatar')) el('prof-avatar').textContent = u.avatar || u.name[0];
  if (el('prof-name'))   el('prof-name').textContent   = u.name;
  if (el('prof-role'))   el('prof-role').textContent   = u.role;
  if (el('prof-email'))  el('prof-email').textContent  = u.email;
  if (el('pf-name'))     el('pf-name').value           = u.name;
  if (el('pf-email'))    el('pf-email').value          = u.email;
  if (el('pf-phone'))    el('pf-phone').value          = u.phone || '';

  document.getElementById('profileForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const body = { name: el('pf-name').value.trim(), phone: el('pf-phone').value.trim() };
    const pass = el('pf-pass')?.value;
    if (pass) body.password = pass;
    try {
      const data = await PUT('/api/me', body);
      currentUser = data.user;
      showToast('Profile updated!', 'success');
      if (el('prof-name')) el('prof-name').textContent = data.user.name;
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.getElementById('profileLogout')?.addEventListener('click', async () => {
    await POST('/api/logout');
    window.location.href = '../index.html';
  });
}

// ─── ELEC DASHBOARD ───────────────────────────────────────────────────
async function initElecDashboard() {
  if (!await requireRole('electrician')) return;
  renderSidebarUser();

  try {
    const [stats, jobs, tasks] = await Promise.all([GET('/api/dashboard/stats'), GET('/api/jobs'), GET('/api/tasks')]);
    const el = id => document.getElementById(id);
    if (el('my-jobs-count'))   el('my-jobs-count').textContent   = stats.total_jobs;
    if (el('my-active-count')) el('my-active-count').textContent = stats.active_jobs;
    if (el('my-tasks-count'))  el('my-tasks-count').textContent  = stats.pending_tasks;
    if (el('my-done-count'))   el('my-done-count').textContent   = stats.completed_tasks;

    const grid = document.getElementById('myJobsGrid');
    if (grid) {
      grid.innerHTML = jobs.length ? jobs.map(j => `
        <div class="my-job-card">
          <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:10px">
            <div class="job-title">${j.title}</div>
            ${statusBadge(j.status)}
          </div>
          <div class="job-meta">
            <div class="job-meta-item"><i class="fas fa-map-marker-alt"></i>${j.location || '—'}</div>
            <div class="job-meta-item"><i class="fas fa-calendar"></i>${formatDate(j.deadline)}</div>
            <div class="job-meta-item"><i class="fas fa-flag"></i>${j.priority}</div>
          </div>
          <div style="font-size:.85rem;color:var(--grey-text)">${j.desc || ''}</div>
        </div>`).join('') : '<div style="color:var(--grey-text);padding:20px">No jobs assigned yet.</div>';
    }

    const taskList = document.getElementById('myTaskList');
    if (taskList) {
      taskList.innerHTML = tasks.length ? tasks.map(t => `
        <div class="activity-item">
          <div class="activity-dot ${t.status==='completed'?'green':t.status==='inprogress'?'blue':'yellow'}">
            <i class="fas ${t.status==='completed'?'fa-check':t.status==='inprogress'?'fa-spinner':'fa-clock'}"></i>
          </div>
          <div class="activity-content" style="flex:1">
            <div style="display:flex;justify-content:space-between;align-items:start">
              <div class="act-title">${t.title}</div>
              ${statusBadge(t.status)}
            </div>
            <div class="act-time">Due: ${formatDate(t.due)}</div>
            <div class="progress-bar" style="margin-top:8px">
              <div class="progress-fill ${t.progress>=100?'green':''}" style="width:${t.progress}%"></div>
            </div>
          </div>
        </div>`).join('') : '<div style="color:var(--grey-text);padding:20px">No tasks assigned yet.</div>';
    }
  } catch (err) { showToast('Failed to load dashboard.', 'error'); }
}

// ─── USER DASHBOARD ───────────────────────────────────────────────────
async function initUserDashboard() {
  if (!await requireRole('user')) return;
  const u = getSession();

  const el = id => document.getElementById(id);
  if (el('welcomeMsg'))    el('welcomeMsg').textContent    = `Welcome back, ${u?.name || 'Client'}!`;
  if (el('navAvatar'))     el('navAvatar').textContent     = (u?.name || 'U')[0].toUpperCase();
  if (el('sidebarAvatar')) el('sidebarAvatar').textContent = (u?.name || 'U')[0].toUpperCase();
  if (el('sidebarName'))   el('sidebarName').textContent   = u?.name || 'Client';

  try {
    const [stats, elecs, jobs] = await Promise.all([GET('/api/dashboard/stats'), GET('/api/electricians'), GET('/api/jobs')]);
    if (el('statElec'))  el('statElec').textContent  = stats.active_electricians;
    if (el('statOpen'))  el('statOpen').textContent  = stats.open_jobs;
    if (el('statDone'))  el('statDone').textContent  = stats.completed_jobs;
    if (el('statProg'))  el('statProg').textContent  = stats.inprogress_jobs;
    if (el('elecCount')) el('elecCount').textContent = elecs.length + ' specialists';

    const elecGrid = el('elecGrid');
    if (elecGrid) {
      elecGrid.innerHTML = elecs.map((e, i) => `
        <div class="feature-card" style="text-align:center;padding:28px 20px">
          <div style="width:64px;height:64px;border-radius:50%;background:${avatarColor(i)};display:grid;place-items:center;margin:0 auto 14px;color:#fff;font-size:1.4rem;font-weight:800">${e.avatar}</div>
          <h3 style="font-size:1rem;margin-bottom:4px;color:var(--blue-dark)">${e.name}</h3>
          <p style="font-size:.82rem;color:var(--grey-text);margin-bottom:10px">${e.specialization || 'General'}</p>
          <div style="display:flex;justify-content:center;gap:3px;margin-bottom:12px">
            ${Array.from({length:5},(_,j) => `<i class="fas fa-star" style="color:${j<Math.floor(e.rating||4)?'var(--warning)':'var(--grey-mid)'};font-size:.78rem"></i>`).join('')}
          </div>
          ${statusBadge(e.status)}
        </div>`).join('');
    }

    const tbody = el('jobsTableBody');
    if (tbody) {
      tbody.innerHTML = jobs.slice(0, 5).map(j => `
        <tr>
          <td><strong>${j.title}</strong></td>
          <td><i class="fa-solid fa-location-dot" style="color:var(--grey-text);margin-right:4px"></i>${j.location || '—'}</td>
          <td>${j.electricianName || 'Unassigned'}</td>
          <td>${formatDate(j.deadline)}</td>
          <td>${statusBadge(j.status)}</td>
        </tr>`).join('');
    }
  } catch (err) { showToast('Failed to load dashboard.', 'error'); }
}

// ─── User dashboard logout (inline handler) ───────────────────────────
window.logout = async function() {
  await POST('/api/logout');
  window.location.href = '../index.html';
};

// ─── DOMContentLoaded ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initScrollNav();
  initSidebar();
  initLoginForm();
  initRegisterForm();

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });
  });
});

// ─── Global exports ───────────────────────────────────────────────────
window.initAdminDashboard = initAdminDashboard;
window.initElectricians   = initElectricians;
window.initJobs           = initJobs;
window.initTasks          = initTasks;
window.initMaterials      = initMaterials;
window.initReports        = initReports;
window.initProfile        = initProfile;
window.initElecDashboard  = initElecDashboard;
window.initUserDashboard  = initUserDashboard;
window.renderSidebarUser  = renderSidebarUser;
window.getSession         = getSession;
window.loadSession        = loadSession;
window.showToast          = showToast;
window.openModal          = openModal;
window.closeModal         = closeModal;
