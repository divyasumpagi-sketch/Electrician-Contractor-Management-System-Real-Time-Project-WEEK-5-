"""
ElecPro — Electrician Contractor Management System
Flask Backend using raw sqlite3 (no extra packages needed!)
Run: python app.py
"""

from flask import Flask, request, jsonify, session, send_from_directory
import sqlite3
import os
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps

app = Flask(__name__)
app.secret_key = 'elecpro_secret_2026'   # Change in production

DB_PATH = os.path.join(os.path.dirname(__file__), 'elecpro.db')

# ─── Database Helper ──────────────────────────────────────────────────
def get_db():
    """Open a database connection. Returns (connection, cursor)."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row      # Rows act like dicts
    conn.execute("PRAGMA foreign_keys = ON")
    return conn, conn.cursor()


def query(sql, params=()):
    """Run a SELECT and return all rows as dicts."""
    conn, cur = get_db()
    cur.execute(sql, params)
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


def execute(sql, params=()):
    """Run INSERT/UPDATE/DELETE. Returns last inserted row id."""
    conn, cur = get_db()
    cur.execute(sql, params)
    conn.commit()
    last_id = cur.lastrowid
    conn.close()
    return last_id

# ─── Auth Decorators ──────────────────────────────────────────────────
def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized. Please login.'}), 401
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized. Please login.'}), 401
        if session.get('role') != 'admin':
            return jsonify({'error': 'Admin access required.'}), 403
        return f(*args, **kwargs)
    return decorated


def elec_or_admin(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized. Please login.'}), 401
        if session.get('role') not in ('admin', 'electrician'):
            return jsonify({'error': 'Electrician or Admin access required.'}), 403
        return f(*args, **kwargs)
    return decorated

# ─── Serve Static Frontend Files ──────────────────────────────────────
@app.route('/')
def home():
    return send_from_directory('static', 'index.html')

@app.route('/pages/<path:filename>')
def serve_pages(filename):
    return send_from_directory('static/pages', filename)

@app.route('/css/<path:filename>')
def serve_css(filename):
    return send_from_directory('static/css', filename)

@app.route('/js/<path:filename>')
def serve_js(filename):
    return send_from_directory('static/js', filename)

# ─── Auth API ─────────────────────────────────────────────────────────
@app.route('/api/register', methods=['POST'])
def api_register():
    """Register a new user. Body: {name, email, password, phone, role}"""
    d = request.get_json()

    for f in ('name', 'email', 'password', 'role'):
        if not d.get(f):
            return jsonify({'error': f'{f} is required.'}), 400

    if d['role'] not in ('admin', 'electrician', 'user'):
        return jsonify({'error': 'Invalid role.'}), 400

    if len(d['password']) < 6:
        return jsonify({'error': 'Password must be at least 6 characters.'}), 400

    existing = query("SELECT id FROM users WHERE email=?", (d['email'].lower(),))
    if existing:
        return jsonify({'error': 'Email already registered.'}), 409

    parts  = d['name'].strip().split()
    avatar = ''.join(p[0] for p in parts[:2]).upper()

    uid = execute(
        "INSERT INTO users (name, email, password_hash, phone, role, avatar, status) VALUES (?,?,?,?,?,?,?)",
        (d['name'].strip(), d['email'].lower(), generate_password_hash(d['password']),
         d.get('phone',''), d['role'], avatar, 'active')
    )

    if d['role'] == 'electrician':
        execute(
            "INSERT OR IGNORE INTO electricians (name, email, phone, specialization, status, rating, avatar) VALUES (?,?,?,?,?,?,?)",
            (d['name'].strip(), d['email'].lower(), d.get('phone',''), 'General', 'active', 0.0, avatar)
        )

    user = query("SELECT * FROM users WHERE id=?", (uid,))[0]
    session['user_id'] = uid
    session['role']    = d['role']
    session['name']    = d['name']

    return jsonify({'message': 'Account created!', 'user': safe_user(user)}), 201


@app.route('/api/login', methods=['POST'])
def api_login():
    """Login. Body: {email, password}"""
    d     = request.get_json()
    email = d.get('email','').strip().lower()
    pw    = d.get('password','')

    if not email or not pw:
        return jsonify({'error': 'Email and password are required.'}), 400

    rows = query("SELECT * FROM users WHERE email=?", (email,))
    if not rows:
        return jsonify({'error': 'Invalid email or password.'}), 401

    user = rows[0]
    if not check_password_hash(user['password_hash'], pw):
        return jsonify({'error': 'Invalid email or password.'}), 401

    if user['status'] == 'inactive':
        return jsonify({'error': 'Account inactive. Contact admin.'}), 403

    session['user_id'] = user['id']
    session['role']    = user['role']
    session['name']    = user['name']

    return jsonify({'message': f"Welcome back, {user['name']}!", 'user': safe_user(user)}), 200


@app.route('/api/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({'message': 'Logged out.'}), 200


@app.route('/api/me', methods=['GET'])
@login_required
def api_me():
    rows = query("SELECT * FROM users WHERE id=?", (session['user_id'],))
    if not rows:
        return jsonify({'error': 'User not found.'}), 404
    return jsonify(safe_user(rows[0])), 200


@app.route('/api/me', methods=['PUT'])
@login_required
def api_update_profile():
    d    = request.get_json()
    uid  = session['user_id']
    user = query("SELECT * FROM users WHERE id=?", (uid,))[0]

    name  = d.get('name', user['name']).strip()
    phone = d.get('phone', user['phone'] or '').strip()
    pw    = d.get('password')

    if pw:
        if len(pw) < 6:
            return jsonify({'error': 'Password must be at least 6 characters.'}), 400
        execute("UPDATE users SET name=?, phone=?, password_hash=? WHERE id=?",
                (name, phone, generate_password_hash(pw), uid))
    else:
        execute("UPDATE users SET name=?, phone=? WHERE id=?", (name, phone, uid))

    updated = query("SELECT * FROM users WHERE id=?", (uid,))[0]
    return jsonify({'message': 'Profile updated!', 'user': safe_user(updated)}), 200


def safe_user(u):
    """Return user dict without password_hash."""
    return {k: v for k, v in dict(u).items() if k != 'password_hash'}

# ─── Electricians API ─────────────────────────────────────────────────
def enrich_elec(e):
    e = dict(e)
    e['activeJobs'] = len(query(
        "SELECT id FROM jobs WHERE assigned_to=? AND status IN ('pending','inprogress')", (e['id'],)
    ))
    return e


@app.route('/api/electricians', methods=['GET'])
@login_required
def api_get_electricians():
    rows = query("SELECT * FROM electricians ORDER BY name")
    return jsonify([enrich_elec(r) for r in rows]), 200


@app.route('/api/electricians', methods=['POST'])
@admin_required
def api_add_electrician():
    d = request.get_json()
    if not d.get('name') or not d.get('email'):
        return jsonify({'error': 'Name and email are required.'}), 400

    if query("SELECT id FROM electricians WHERE email=?", (d['email'].lower(),)):
        return jsonify({'error': 'Electrician with this email already exists.'}), 409

    parts  = d['name'].strip().split()
    avatar = ''.join(p[0] for p in parts[:2]).upper()

    eid = execute(
        "INSERT INTO electricians (name, email, phone, specialization, status, rating, avatar) VALUES (?,?,?,?,?,?,?)",
        (d['name'].strip(), d['email'].lower(), d.get('phone',''),
         d.get('specialization','General'), d.get('status','active'), 0.0, avatar)
    )

    if not query("SELECT id FROM users WHERE email=?", (d['email'].lower(),)):
        default_pw = d['name'].split()[0].lower() + '123'
        execute(
            "INSERT INTO users (name, email, password_hash, phone, role, avatar, status) VALUES (?,?,?,?,?,?,?)",
            (d['name'].strip(), d['email'].lower(), generate_password_hash(default_pw),
             d.get('phone',''), 'electrician', avatar, d.get('status','active'))
        )

    row = query("SELECT * FROM electricians WHERE id=?", (eid,))[0]
    return jsonify({'message': 'Electrician added!', 'electrician': enrich_elec(row)}), 201


@app.route('/api/electricians/<int:eid>', methods=['PUT'])
@admin_required
def api_update_electrician(eid):
    d = request.get_json()
    rows = query("SELECT * FROM electricians WHERE id=?", (eid,))
    if not rows:
        return jsonify({'error': 'Electrician not found.'}), 404
    e = rows[0]

    execute(
        "UPDATE electricians SET name=?, phone=?, specialization=?, status=? WHERE id=?",
        (d.get('name', e['name']), d.get('phone', e['phone']),
         d.get('specialization', e['specialization']), d.get('status', e['status']), eid)
    )
    updated = query("SELECT * FROM electricians WHERE id=?", (eid,))[0]
    return jsonify({'message': 'Updated!', 'electrician': enrich_elec(updated)}), 200


@app.route('/api/electricians/<int:eid>', methods=['DELETE'])
@admin_required
def api_delete_electrician(eid):
    if not query("SELECT id FROM electricians WHERE id=?", (eid,)):
        return jsonify({'error': 'Not found.'}), 404
    execute("DELETE FROM electricians WHERE id=?", (eid,))
    return jsonify({'message': 'Electrician deleted.'}), 200

# ─── Jobs API ─────────────────────────────────────────────────────────
def enrich_job(j):
    j = dict(j)
    if j.get('assigned_to'):
        rows = query("SELECT name, avatar FROM electricians WHERE id=?", (j['assigned_to'],))
        j['electricianName']   = rows[0]['name']   if rows else 'Unassigned'
        j['electricianAvatar'] = rows[0]['avatar'] if rows else '?'
    else:
        j['electricianName']   = 'Unassigned'
        j['electricianAvatar'] = '?'
    j['assignedTo'] = j.pop('assigned_to', None)
    j['desc']       = j.pop('description', '')
    return j


@app.route('/api/jobs', methods=['GET'])
@login_required
def api_get_jobs():
    role = session.get('role')
    uid  = session.get('user_id')

    if role == 'electrician':
        user_rows = query("SELECT email FROM users WHERE id=?", (uid,))
        if user_rows:
            elec = query("SELECT id FROM electricians WHERE email=?", (user_rows[0]['email'],))
            rows = query("SELECT * FROM jobs WHERE assigned_to=? ORDER BY id DESC", (elec[0]['id'],)) if elec else []
        else:
            rows = []
    else:
        rows = query("SELECT * FROM jobs ORDER BY id DESC")

    return jsonify([enrich_job(r) for r in rows]), 200


@app.route('/api/jobs', methods=['POST'])
@admin_required
def api_add_job():
    d = request.get_json()
    if not d.get('title'):
        return jsonify({'error': 'Job title is required.'}), 400

    jid = execute(
        "INSERT INTO jobs (title, location, description, deadline, priority, status, assigned_to) VALUES (?,?,?,?,?,?,?)",
        (d['title'].strip(), d.get('location',''), d.get('desc',''),
         d.get('deadline'), d.get('priority','medium'), d.get('status','pending'),
         d.get('assignedTo') or None)
    )
    row = query("SELECT * FROM jobs WHERE id=?", (jid,))[0]
    return jsonify({'message': 'Job created!', 'job': enrich_job(row)}), 201


@app.route('/api/jobs/<int:jid>', methods=['PUT'])
@login_required
def api_update_job(jid):
    rows = query("SELECT * FROM jobs WHERE id=?", (jid,))
    if not rows: return jsonify({'error': 'Job not found.'}), 404
    j    = rows[0]
    d    = request.get_json()
    role = session.get('role')

    if role == 'admin':
        execute(
            "UPDATE jobs SET title=?, location=?, description=?, deadline=?, priority=?, status=?, assigned_to=? WHERE id=?",
            (d.get('title', j['title']), d.get('location', j['location']),
             d.get('desc', j['description']), d.get('deadline', j['deadline']),
             d.get('priority', j['priority']), d.get('status', j['status']),
             d.get('assignedTo', j['assigned_to']), jid)
        )
    else:
        if d.get('status'):
            execute("UPDATE jobs SET status=? WHERE id=?", (d['status'], jid))

    updated = query("SELECT * FROM jobs WHERE id=?", (jid,))[0]
    return jsonify({'message': 'Job updated!', 'job': enrich_job(updated)}), 200


@app.route('/api/jobs/<int:jid>', methods=['DELETE'])
@admin_required
def api_delete_job(jid):
    if not query("SELECT id FROM jobs WHERE id=?", (jid,)):
        return jsonify({'error': 'Not found.'}), 404
    execute("DELETE FROM tasks WHERE job_id=?", (jid,))
    execute("DELETE FROM jobs WHERE id=?", (jid,))
    return jsonify({'message': 'Job deleted.'}), 200

# ─── Tasks API ────────────────────────────────────────────────────────
def enrich_task(t):
    t = dict(t)
    jrows = query("SELECT title FROM jobs WHERE id=?", (t['job_id'],))
    t['jobTitle'] = jrows[0]['title'] if jrows else '—'
    if t.get('assigned_to'):
        erows = query("SELECT name, avatar FROM electricians WHERE id=?", (t['assigned_to'],))
        t['electricianName']   = erows[0]['name']   if erows else 'Unassigned'
        t['electricianAvatar'] = erows[0]['avatar'] if erows else '?'
    else:
        t['electricianName']   = 'Unassigned'
        t['electricianAvatar'] = '?'
    t['jobId']      = t.pop('job_id')
    t['assignedTo'] = t.pop('assigned_to', None)
    t['due']        = t.pop('due_date', None)
    return t


@app.route('/api/tasks', methods=['GET'])
@login_required
def api_get_tasks():
    role = session.get('role')
    uid  = session.get('user_id')

    if role == 'electrician':
        user_rows = query("SELECT email FROM users WHERE id=?", (uid,))
        if user_rows:
            elec = query("SELECT id FROM electricians WHERE email=?", (user_rows[0]['email'],))
            rows = query("SELECT * FROM tasks WHERE assigned_to=? ORDER BY id DESC", (elec[0]['id'],)) if elec else []
        else:
            rows = []
    else:
        rows = query("SELECT * FROM tasks ORDER BY id DESC")

    return jsonify([enrich_task(r) for r in rows]), 200


@app.route('/api/tasks', methods=['POST'])
@admin_required
def api_add_task():
    d = request.get_json()
    if not d.get('title') or not d.get('jobId'):
        return jsonify({'error': 'Title and Job ID are required.'}), 400

    tid = execute(
        "INSERT INTO tasks (title, job_id, assigned_to, progress, status, due_date) VALUES (?,?,?,?,?,?)",
        (d['title'].strip(), d['jobId'], d.get('assignedTo') or None,
         d.get('progress', 0), d.get('status','pending'), d.get('due'))
    )
    row = query("SELECT * FROM tasks WHERE id=?", (tid,))[0]
    return jsonify({'message': 'Task created!', 'task': enrich_task(row)}), 201


@app.route('/api/tasks/<int:tid>', methods=['PUT'])
@elec_or_admin
def api_update_task(tid):
    rows = query("SELECT * FROM tasks WHERE id=?", (tid,))
    if not rows: return jsonify({'error': 'Task not found.'}), 404
    t    = rows[0]
    d    = request.get_json()
    role = session.get('role')

    progress = d.get('progress', t['progress'])
    status   = d.get('status', t['status'])
    if status == 'completed': progress = 100

    if role == 'admin':
        execute(
            "UPDATE tasks SET title=?, job_id=?, assigned_to=?, progress=?, status=?, due_date=? WHERE id=?",
            (d.get('title', t['title']), d.get('jobId', t['job_id']),
             d.get('assignedTo', t['assigned_to']), progress, status,
             d.get('due', t['due_date']), tid)
        )
    else:
        execute("UPDATE tasks SET progress=?, status=? WHERE id=?", (progress, status, tid))

    updated = query("SELECT * FROM tasks WHERE id=?", (tid,))[0]
    return jsonify({'message': 'Task updated!', 'task': enrich_task(updated)}), 200


@app.route('/api/tasks/<int:tid>', methods=['DELETE'])
@admin_required
def api_delete_task(tid):
    if not query("SELECT id FROM tasks WHERE id=?", (tid,)):
        return jsonify({'error': 'Not found.'}), 404
    execute("DELETE FROM tasks WHERE id=?", (tid,))
    return jsonify({'message': 'Task deleted.'}), 200

# ─── Materials API ────────────────────────────────────────────────────
def enrich_mat(m):
    m         = dict(m)
    remaining = m['quantity'] - m['used']
    pct       = round((m['used'] / m['quantity'] * 100) if m['quantity'] > 0 else 0)
    m['remaining'] = remaining
    m['pct']       = pct
    m['qty']       = m.pop('quantity')
    m['lowStock']  = pct >= 80
    return m


@app.route('/api/materials', methods=['GET'])
@login_required
def api_get_materials():
    rows = query("SELECT * FROM materials ORDER BY name")
    return jsonify([enrich_mat(r) for r in rows]), 200


@app.route('/api/materials', methods=['POST'])
@admin_required
def api_add_material():
    d = request.get_json()
    if not d.get('name'):
        return jsonify({'error': 'Material name is required.'}), 400

    mid = execute(
        "INSERT INTO materials (name, quantity, unit, used, category) VALUES (?,?,?,?,?)",
        (d['name'].strip(), int(d.get('qty',0)), d.get('unit','pcs'), int(d.get('used',0)), d.get('category','Supplies'))
    )
    row = query("SELECT * FROM materials WHERE id=?", (mid,))[0]
    return jsonify({'message': 'Material added!', 'material': enrich_mat(row)}), 201


@app.route('/api/materials/<int:mid>', methods=['PUT'])
@admin_required
def api_update_material(mid):
    rows = query("SELECT * FROM materials WHERE id=?", (mid,))
    if not rows: return jsonify({'error': 'Not found.'}), 404
    m = rows[0]
    d = request.get_json()

    execute(
        "UPDATE materials SET name=?, quantity=?, unit=?, used=?, category=? WHERE id=?",
        (d.get('name', m['name']), int(d.get('qty', m['quantity'])),
         d.get('unit', m['unit']), int(d.get('used', m['used'])),
         d.get('category', m['category']), mid)
    )
    updated = query("SELECT * FROM materials WHERE id=?", (mid,))[0]
    return jsonify({'message': 'Updated!', 'material': enrich_mat(updated)}), 200


@app.route('/api/materials/<int:mid>', methods=['DELETE'])
@admin_required
def api_delete_material(mid):
    if not query("SELECT id FROM materials WHERE id=?", (mid,)):
        return jsonify({'error': 'Not found.'}), 404
    execute("DELETE FROM materials WHERE id=?", (mid,))
    return jsonify({'message': 'Material deleted.'}), 200

# ─── Dashboard & Reports API ─────────────────────────────────────────
@app.route('/api/dashboard/stats', methods=['GET'])
@login_required
def api_dashboard_stats():
    role = session.get('role')
    uid  = session.get('user_id')

    if role == 'admin':
        stats = {
            'electricians':   query("SELECT COUNT(*) AS c FROM electricians")[0]['c'],
            'active_jobs':    query("SELECT COUNT(*) AS c FROM jobs WHERE status='inprogress'")[0]['c'],
            'pending_tasks':  query("SELECT COUNT(*) AS c FROM tasks WHERE status='pending'")[0]['c'],
            'completed_jobs': query("SELECT COUNT(*) AS c FROM jobs WHERE status='completed'")[0]['c'],
        }
    elif role == 'electrician':
        user_rows = query("SELECT email FROM users WHERE id=?", (uid,))
        eid = -1
        if user_rows:
            elec = query("SELECT id FROM electricians WHERE email=?", (user_rows[0]['email'],))
            if elec: eid = elec[0]['id']
        my_jobs  = query("SELECT status FROM jobs WHERE assigned_to=?",  (eid,))
        my_tasks = query("SELECT status FROM tasks WHERE assigned_to=?", (eid,))
        stats = {
            'total_jobs':      len(my_jobs),
            'active_jobs':     sum(1 for j in my_jobs  if j['status'] == 'inprogress'),
            'pending_tasks':   sum(1 for t in my_tasks if t['status'] == 'pending'),
            'completed_tasks': sum(1 for t in my_tasks if t['status'] == 'completed'),
        }
    else:
        stats = {
            'active_electricians': query("SELECT COUNT(*) AS c FROM electricians WHERE status='active'")[0]['c'],
            'open_jobs':           query("SELECT COUNT(*) AS c FROM jobs WHERE status IN ('pending','inprogress')")[0]['c'],
            'completed_jobs':      query("SELECT COUNT(*) AS c FROM jobs WHERE status='completed'")[0]['c'],
            'inprogress_jobs':     query("SELECT COUNT(*) AS c FROM jobs WHERE status='inprogress'")[0]['c'],
        }

    return jsonify(stats), 200


@app.route('/api/reports/summary', methods=['GET'])
@admin_required
def api_reports_summary():
    elecs = query("SELECT * FROM electricians")
    mats  = query("SELECT * FROM materials")

    breakdown = []
    for e in elecs:
        my_jobs = query("SELECT status FROM jobs WHERE assigned_to=?", (e['id'],))
        breakdown.append({
            'electrician': e['name'],
            'pending':    sum(1 for j in my_jobs if j['status'] == 'pending'),
            'inprogress': sum(1 for j in my_jobs if j['status'] == 'inprogress'),
            'completed':  sum(1 for j in my_jobs if j['status'] == 'completed'),
            'cancelled':  sum(1 for j in my_jobs if j['status'] == 'cancelled'),
            'total':      len(my_jobs),
        })

    mat_usage = [{
        'name': m['name'], 'qty': m['quantity'], 'used': m['used'], 'unit': m['unit'],
        'pct': round((m['used'] / m['quantity'] * 100) if m['quantity'] > 0 else 0)
    } for m in mats]

    return jsonify({
        'totals': {
            'jobs':           query("SELECT COUNT(*) AS c FROM jobs")[0]['c'],
            'completed_jobs': query("SELECT COUNT(*) AS c FROM jobs WHERE status='completed'")[0]['c'],
            'tasks':          query("SELECT COUNT(*) AS c FROM tasks")[0]['c'],
            'low_stock':      sum(1 for m in mats if m['quantity'] > 0 and (m['used']/m['quantity']) >= 0.8),
        },
        'job_breakdown':  breakdown,
        'material_usage': mat_usage,
    }), 200

# ─── Database Setup ───────────────────────────────────────────────────
def init_db():
    """Create tables and insert demo data on first run."""
    conn, cur = get_db()

    cur.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        name          TEXT    NOT NULL,
        email         TEXT    UNIQUE NOT NULL,
        password_hash TEXT    NOT NULL,
        phone         TEXT    DEFAULT '',
        role          TEXT    NOT NULL,
        avatar        TEXT    DEFAULT '?',
        status        TEXT    DEFAULT 'active'
    );
    CREATE TABLE IF NOT EXISTS electricians (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        name           TEXT    NOT NULL,
        email          TEXT    UNIQUE NOT NULL,
        phone          TEXT    DEFAULT '',
        specialization TEXT    DEFAULT 'General',
        status         TEXT    DEFAULT 'active',
        rating         REAL    DEFAULT 0.0,
        avatar         TEXT    DEFAULT '?'
    );
    CREATE TABLE IF NOT EXISTS jobs (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        title       TEXT    NOT NULL,
        location    TEXT    DEFAULT '',
        description TEXT    DEFAULT '',
        deadline    TEXT,
        priority    TEXT    DEFAULT 'medium',
        status      TEXT    DEFAULT 'pending',
        assigned_to INTEGER REFERENCES electricians(id)
    );
    CREATE TABLE IF NOT EXISTS tasks (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        title       TEXT    NOT NULL,
        job_id      INTEGER NOT NULL REFERENCES jobs(id),
        assigned_to INTEGER REFERENCES electricians(id),
        progress    INTEGER DEFAULT 0,
        status      TEXT    DEFAULT 'pending',
        due_date    TEXT
    );
    CREATE TABLE IF NOT EXISTS materials (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        name     TEXT    NOT NULL,
        quantity INTEGER DEFAULT 0,
        unit     TEXT    DEFAULT 'pcs',
        used     INTEGER DEFAULT 0,
        category TEXT    DEFAULT 'Supplies'
    );
    """)
    conn.commit()

    if cur.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        print("Seeding demo data...")

        users = [
            ('Divya',     'admin@gmail.com',        generate_password_hash('admin123'), '+91 70195 17964', 'admin',       'DV', 'active'),
            ('Kavya',     'electrician@gmail.com',  generate_password_hash('elec123'),  '+91 70195 17977', 'electrician', 'KV', 'active'),
            ('Soumya',    'user1@gmail.com',         generate_password_hash('user123'),  '+91 70195 17988', 'user',        'SO', 'active'),
            ('Ranjeetha', 'chris@gmail.com',         generate_password_hash('pass123'),  '+91 70195 17999', 'electrician', 'RA', 'active'),
            ('Reena',     'dana@gmail.com',          generate_password_hash('pass123'),  '+91 70195 18000', 'electrician', 'RE', 'inactive'),
            ('Prema',     'pat@gmail.com',           generate_password_hash('pass123'),  '+91 70195 18011', 'electrician', 'PR', 'active'),
        ]
        cur.executemany("INSERT INTO users (name,email,password_hash,phone,role,avatar,status) VALUES (?,?,?,?,?,?,?)", users)

        elecs = [
            ('Kavya',     'electrician@gmail.com', '+91 70195 17977', 'Industrial',  'active',   4.8, 'KV'),
            ('Ranjeetha', 'chris@gmail.com',       '+91 70195 17999', 'Residential', 'active',   4.5, 'RA'),
            ('Reena',     'dana@gmail.com',        '+91 70195 18000', 'Commercial',  'inactive', 4.2, 'RE'),
            ('Prema',     'pat@gmail.com',         '+91 70195 18011', 'Solar',       'active',   4.9, 'PR'),
        ]
        cur.executemany("INSERT INTO electricians (name,email,phone,specialization,status,rating,avatar) VALUES (?,?,?,?,?,?,?)", elecs)

        jobs = [
            ('Residential Rewiring',    'No. 45, 3rd Cross, Vijayanagar, Mysuru', 'Full rewiring of 3-bed house',  '2026-04-10', 'high',   'inprogress', 1),
            ('Commercial Panel Upgrade','No. 200, Brigade Road, Hubli',           'Upgrade 200A to 400A panel',    '2026-04-15', 'medium', 'pending',    2),
            ('Solar Installation',      'No. 78, Kuvempunagar, Hubli',            '12-panel rooftop solar system', '2026-04-08', 'low',    'completed',  4),
            ('Industrial Wiring',       'Peenya Industrial Area, Bengaluru',      'New factory floor wiring',      '2026-05-01', 'high',   'pending',    1),
            ('Office Renovation',       'Whitefield IT Park, Bengaluru',          'Rewire open office floor',      '2026-04-20', 'low',    'cancelled',  3),
            ('Outdoor Lighting',        'KRS Road Park Area, Mysuru',             'Install pathway lighting',      '2026-04-25', 'medium', 'inprogress', 2),
        ]
        cur.executemany("INSERT INTO jobs (title,location,description,deadline,priority,status,assigned_to) VALUES (?,?,?,?,?,?,?)", jobs)

        tasks = [
            ('Inspect existing wiring',  1, 1, 100, 'completed',  '2026-03-28'),
            ('Install new conduit',      1, 1,  65, 'inprogress', '2026-04-05'),
            ('Source panel components',  2, 2,  30, 'pending',    '2026-04-12'),
            ('Panel mounting',           2, 2,   0, 'pending',    '2026-04-14'),
            ('Mount solar panels',       3, 4, 100, 'completed',  '2026-04-06'),
            ('Inverter wiring',          3, 4, 100, 'completed',  '2026-04-07'),
            ('Load capacity analysis',   4, 1,  20, 'inprogress', '2026-04-15'),
            ('Conduit pathway planning', 4, 1,   0, 'pending',    '2026-04-20'),
        ]
        cur.executemany("INSERT INTO tasks (title,job_id,assigned_to,progress,status,due_date) VALUES (?,?,?,?,?,?)", tasks)

        materials = [
            ('Copper Wire (12AWG)',  500, 'ft',    230, 'Wire'),
            ('Circuit Breaker 20A',  48, 'pcs',    15, 'Breakers'),
            ('PVC Conduit 1"',      200, 'ft',     80, 'Conduit'),
            ('Junction Box',         30, 'pcs',    12, 'Boxes'),
            ('LED Panel 60x60',      40, 'pcs',    28, 'Lighting'),
            ('Copper Wire (14AWG)', 300, 'ft',    145, 'Wire'),
            ('GFCI Outlet',          25, 'pcs',    10, 'Outlets'),
            ('Electrical Tape',      60, 'rolls',  22, 'Supplies'),
        ]
        cur.executemany("INSERT INTO materials (name,quantity,unit,used,category) VALUES (?,?,?,?,?)", materials)

        conn.commit()
        print("Demo data seeded!")
    conn.close()

# ─── Main ─────────────────────────────────────────────────────────────
if __name__ == '__main__':
    init_db()
    print("\nElecPro running at http://localhost:5000\n")
    app.run(debug=True, port=5000)
