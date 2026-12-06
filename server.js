const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = process.env.PEOPLEFLOW_UPLOAD_DIR || path.join(DATA_DIR, 'uploads');
const DB_FILE = process.env.PEOPLEFLOW_DB_FILE || path.join(DATA_DIR, 'peopleflow.sqlite');
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_TOKEN_SECRET = 'local-development-secret-change-me';
const TOKEN_SECRET = process.env.PEOPLEFLOW_TOKEN_SECRET || DEFAULT_TOKEN_SECRET;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = 15 * 1024 * 1024;
const MAX_REQUEST_PAYLOAD_CHARS = 20000;
const OVERTIME_MULTIPLIERS = [1.25, 1.5, 2];
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const PAYDAY_DAY_OF_MONTH = 25; // Salaries are paid monthly on this day (Salary & Benefits Policy).
const PAYDAY_REMINDER_DAYS = 5;
const NOTIFICATION_WINDOW = "datetime('now','-30 days')";

if (process.env.NODE_ENV === 'production' && !process.env.PEOPLEFLOW_TOKEN_SECRET) {
  throw new Error('PEOPLEFLOW_TOKEN_SECRET must be configured in production');
}
if (require.main === module && TOKEN_SECRET === DEFAULT_TOKEN_SECRET) {
  console.warn('WARNING: PEOPLEFLOW_TOKEN_SECRET is not set; using the insecure development secret. Set it before exposing this server.');
}

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (DB_FILE !== ':memory:') fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);

function initDb() {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('employee','hr','admin')), salary_omr REAL NOT NULL DEFAULT 0,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, section TEXT NOT NULL,
      summary TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft','approved')) DEFAULT 'draft',
      effective_date TEXT, current_version TEXT NOT NULL DEFAULT '1.0', created_by INTEGER NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(created_by) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS policy_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, policy_id INTEGER NOT NULL, version TEXT NOT NULL,
      content_json TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft','approved')),
      effective_date TEXT, created_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(policy_id) REFERENCES policies(id) ON DELETE CASCADE, FOREIGN KEY(created_by) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS policy_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT, policy_id INTEGER NOT NULL, original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
      uploaded_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(policy_id) REFERENCES policies(id) ON DELETE CASCADE, FOREIGN KEY(uploaded_by) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, requester_id INTEGER NOT NULL, type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(requester_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL, approver_id INTEGER NOT NULL,
      decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')), note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(request_id, approver_id),
      FOREIGN KEY(request_id) REFERENCES requests(id) ON DELETE CASCADE, FOREIGN KEY(approver_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS leave_balances (
      id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, opening REAL NOT NULL,
      accrued REAL NOT NULL, taken REAL NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, clock_in TEXT NOT NULL,
      clock_out TEXT NOT NULL, break_minutes INTEGER NOT NULL DEFAULT 0, scheduled_start TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(employee_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS overtime_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, basic_salary REAL NOT NULL,
      hours REAL NOT NULL, category TEXT NOT NULL, multiplier REAL NOT NULL, amount_omr REAL NOT NULL,
      approval_recorded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS knowledge_base_updates (
      id INTEGER PRIMARY KEY AUTOINCREMENT, policy_id INTEGER NOT NULL, version TEXT NOT NULL,
      action TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(policy_id) REFERENCES policies(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id INTEGER PRIMARY KEY, policy_notifications INTEGER NOT NULL DEFAULT 1,
      payslip_reminder INTEGER NOT NULL DEFAULT 1, notifications_seen_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS request_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL, author_id INTEGER NOT NULL, message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(request_id) REFERENCES requests(id) ON DELETE CASCADE, FOREIGN KEY(author_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS certificates (
      request_id INTEGER PRIMARY KEY, employee_name TEXT NOT NULL, salary_omr REAL NOT NULL, approved_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(request_id) REFERENCES requests(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER, action TEXT NOT NULL,
      entity TEXT NOT NULL, entity_id INTEGER, details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(actor_id) REFERENCES users(id)
    );
  `);
  seed();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}
function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(actual, 'hex'));
}
// Used so that a login for an unknown email costs the same time as a real one (no user enumeration).
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count) return;
  const accounts = [
    ['ahmed@example.com', 'Ahmed Al Mansoori', 'employee', 650, 'PEOPLEFLOW_EMPLOYEE_PASSWORD'],
    ['hr@example.com', 'Daleel HR', 'hr', 0, 'PEOPLEFLOW_HR_PASSWORD'],
    ['admin@example.com', 'Daleel Admin', 'admin', 0, 'PEOPLEFLOW_ADMIN_PASSWORD']
  ];
  const add = db.prepare('INSERT INTO users(email,name,role,salary_omr,password_hash) VALUES (?,?,?,?,?)');
  const generated = [];
  for (const [email, name, role, salary, envKey] of accounts) {
    let password = process.env[envKey];
    if (!password) {
      password = crypto.randomBytes(9).toString('base64url');
      generated.push(`${email}  ${password}`);
    }
    add.run(email, name, role, salary, hashPassword(password));
  }
  if (generated.length) {
    console.warn(`Daleel accounts were created with generated passwords (shown only once):\n  ${generated.join('\n  ')}\nSet PEOPLEFLOW_*_PASSWORD before first run to choose them, or use scripts/reset-password.js.`);
  }
}

const policySeed = [
  ['Salary & Benefits Policy','Section 7','Purpose: To ensure transparency in employee compensation.', ['Employee salaries are paid monthly.','Basic salary and allowances must be recorded separately.','Overtime payments must be calculated separately from basic salary.','Any salary changes must be approved by authorized management.','Employees may request a salary certificate from HR.','Salary information must remain confidential.']],
  ['Employee Data & Privacy Policy','Section 8','Rules for protecting employee information and confidential records.', ['Employee personal information must be handled confidentially.','Only authorized HR personnel may access confidential employee records.','The HR Agent must not reveal one employee’s information to another employee.','The Agent must not invent employee details or salary information.','Any request involving confidential records must follow access authorization procedures.']],
  ['HR Requests & Approvals Policy','Section 9','How the HR Agent supports employee services while preserving management review.', ['Employees may use the HR Agent to request information and HR services.','The Agent may calculate overtime, leave balances, and working hours.','The Agent may explain eligibility requirements.','Leave requests, overtime approvals, and salary changes must be reviewed by authorized managers.','The Agent must not claim that a request has been approved unless approval has actually been recorded.']],
  ['HR Agent Operational Rules','Section 10','The Agent follows these steps when processing employee requests.', ['Overtime: ask for basic salary, overtime hours, category, and recorded approval; apply the relevant sample policy multiplier; show the calculation and final amount in OMR.','Leave balance: ask for opening balance, accrued leave, and leave days taken; calculate and display the remaining calendar days.','Attendance: ask for clock-in, clock-out, and break duration; calculate total working hours and identify late arrival against the approved schedule.','Policy questions: search approved policy documents, answer from the relevant policy, explain conditions and approval requirements, and refer unclear or exceptional cases to HR.','Restrictions: never invent employee data, never approve requests automatically, never use unverified legal rates, distinguish sample rules from legal requirements, and show calculation steps for financial amounts.']]
];
function ensurePolicySeed() {
  if (db.prepare('SELECT COUNT(*) AS count FROM policies').get().count) return;
  const user = db.prepare('SELECT id FROM users WHERE role=? LIMIT 1').get('admin');
  const insert = db.prepare('INSERT INTO policies(title,section,summary,status,effective_date,current_version,created_by) VALUES (?,?,?,?,?,?,?)');
  const version = db.prepare('INSERT INTO policy_versions(policy_id,version,content_json,status,effective_date,created_by) VALUES (?,?,?,?,?,?)');
  for (const [title, section, summary, items] of policySeed) {
    const result = insert.run(title, section, summary, 'approved', '2026-01-01', '1.0', user.id);
    version.run(result.lastInsertRowid, '1.0', JSON.stringify(items), 'approved', '2026-01-01', user.id);
  }
}
// Fictional sample employees (names and salaries are invented for the demo).
const DEMO_EMPLOYEES = [
  ['salim@example.com', 'Salim Al Harthy', 820], ['maryam@example.com', 'Maryam Al Balushi', 950],
  ['khalid@example.com', 'Khalid Al Rawahi', 600], ['aisha@example.com', 'Aisha Al Siyabi', 1200],
  ['yousuf@example.com', 'Yousuf Al Hinai', 540]
];
function ensureDemoEmployees() {
  const find = db.prepare('SELECT id FROM users WHERE email=?');
  const add = db.prepare("INSERT INTO users(email,name,role,salary_omr,password_hash) VALUES (?,?,'employee',?,?)");
  for (const [email, name, salary] of DEMO_EMPLOYEES) {
    if (find.get(email)) continue;
    // Same password as the sample employee when configured; otherwise unusable until reset with scripts/reset-password.js.
    add.run(email, name, salary, hashPassword(process.env.PEOPLEFLOW_EMPLOYEE_PASSWORD || crypto.randomBytes(18).toString('base64url')));
  }
}
initDb(); ensurePolicySeed(); ensureDemoEmployees();

function transaction(fn) {
  db.exec('BEGIN');
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
function httpError(statusCode, message) { return Object.assign(new Error(message), { statusCode }); }

const BASE_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };
const CONTENT_SECURITY_POLICY = "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(payload);
}
function parseBody(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length'] || 0) > MAX_REQUEST_BYTES) {
      req.resume();
      return reject(httpError(413, 'Request body is too large'));
    }
    // Collect raw Buffers and decode once, so multi-byte UTF-8 (Arabic) split across chunks is not corrupted.
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', chunk => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_REQUEST_BYTES) { tooLarge = true; chunks.length = 0; return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(httpError(413, 'Request body is too large'));
      const text = Buffer.concat(chunks).toString('utf8');
      try { resolve(text ? JSON.parse(text) : {}); }
      catch { reject(httpError(400, 'Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function tokenFor(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, email: user.email, role: user.role, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function auth(req) {
  const value = req.headers.authorization || '';
  if (!value.startsWith('Bearer ')) return null;
  const [payload, sig] = value.slice(7).split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  let claims;
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { return null; }
  if (!claims || !(claims.exp > Date.now())) return null;
  // Use the current DB row so deleted users and role changes take effect immediately.
  return db.prepare('SELECT id,email,name,role FROM users WHERE id=?').get(claims.id) || null;
}
function requireRole(user, roles) { return Boolean(user && roles.includes(user.role)); }
function audit(actor, action, entity, entityId, details = {}) {
  db.prepare('INSERT INTO audit_logs(actor_id,action,entity,entity_id,details_json) VALUES (?,?,?,?,?)').run(actor?.id || null, action, entity, entityId || null, JSON.stringify(details));
}

const loginFailures = new Map();
function loginKey(req, email) { return `${req.socket.remoteAddress || ''}|${email.toLowerCase()}`; }
function pruneLoginFailures(now) {
  if (loginFailures.size < 10000) return;
  for (const [key, entry] of loginFailures) if (now - entry.first > LOGIN_WINDOW_MS) loginFailures.delete(key);
}
function isLoginBlocked(key) {
  const entry = loginFailures.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > LOGIN_WINDOW_MS) { loginFailures.delete(key); return false; }
  return entry.count >= LOGIN_MAX_FAILURES;
}
function recordLoginFailure(key) {
  const now = Date.now();
  pruneLoginFailures(now);
  const entry = loginFailures.get(key);
  if (!entry || now - entry.first > LOGIN_WINDOW_MS) loginFailures.set(key, { first: now, count: 1 });
  else entry.count += 1;
}

const APPROVED_VISIBLE_VERSION = "status='approved' AND (effective_date IS NULL OR effective_date<=date('now'))";
function safePolicy(row, includeDrafts) {
  const version = includeDrafts
    ? db.prepare('SELECT version,content_json,status,effective_date FROM policy_versions WHERE policy_id=? ORDER BY id DESC LIMIT 1').get(row.id)
    : db.prepare(`SELECT version,content_json,status,effective_date FROM policy_versions WHERE policy_id=? AND ${APPROVED_VISIBLE_VERSION} ORDER BY id DESC LIMIT 1`).get(row.id);
  let content = [];
  try { content = version ? JSON.parse(version.content_json) : []; } catch { content = []; }
  const policy = { ...row, content, version: version?.version || row.current_version, version_status: version?.status || row.status, version_effective_date: version?.effective_date || row.effective_date };
  if (!includeDrafts) { policy.status = 'approved'; policy.current_version = policy.version; policy.effective_date = policy.version_effective_date; }
  return policy;
}
function allowedFile(mime, name) {
  const extension = path.extname(String(name)).toLowerCase();
  const expected = { '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[extension];
  return Boolean(expected && mime === expected);
}
function isPlainObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

// ---- Preferences, notifications, leave balances, payday ----
function sqliteTimestamp(date) { return date.toISOString().slice(0, 19).replace('T', ' '); }
function nextPayday(now = new Date()) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  const target = new Date(Date.UTC(y, d <= PAYDAY_DAY_OF_MONTH ? m : m + 1, PAYDAY_DAY_OF_MONTH));
  return { date: target.toISOString().slice(0, 10), daysUntil: Math.round((target - Date.UTC(y, m, d)) / 86400000) };
}
function getPreferences(userId) {
  const row = db.prepare('SELECT policy_notifications,payslip_reminder,notifications_seen_at FROM user_preferences WHERE user_id=?').get(userId);
  return { policyNotifications: row ? Boolean(row.policy_notifications) : true, payslipReminder: row ? Boolean(row.payslip_reminder) : true, seenAt: row?.notifications_seen_at || null };
}
function savePreferences(userId, prefs) {
  db.prepare(`INSERT INTO user_preferences(user_id,policy_notifications,payslip_reminder,notifications_seen_at) VALUES (?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET policy_notifications=excluded.policy_notifications,payslip_reminder=excluded.payslip_reminder,notifications_seen_at=excluded.notifications_seen_at`)
    .run(userId, prefs.policyNotifications ? 1 : 0, prefs.payslipReminder ? 1 : 0, prefs.seenAt);
}
function leaveBalanceFor(employeeId) {
  const row = db.prepare('SELECT opening,accrued,taken,updated_at FROM leave_balances WHERE employee_id=? ORDER BY id DESC LIMIT 1').get(employeeId);
  if (!row) return null;
  return { opening: row.opening, accrued: row.accrued, taken: row.taken, remaining: Number((row.opening + row.accrued - row.taken).toFixed(2)), updatedAt: row.updated_at };
}
function upsertLeaveBalance(employeeId, { opening, accrued, taken }) {
  const existing = db.prepare('SELECT id FROM leave_balances WHERE employee_id=? ORDER BY id DESC LIMIT 1').get(employeeId);
  if (existing) db.prepare('UPDATE leave_balances SET opening=?,accrued=?,taken=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(opening, accrued, taken, existing.id);
  else db.prepare('INSERT INTO leave_balances(employee_id,opening,accrued,taken) VALUES (?,?,?,?)').run(employeeId, opening, accrued, taken);
}
// Calendar days of an annual-leave request (inclusive), or 0 if it is not a valid annual-leave request.
function annualLeaveDays(request) {
  if (!/leave/i.test(request.type)) return 0;
  let payload;
  try { payload = JSON.parse(request.payload_json || '{}'); } catch { return 0; }
  if (!/annual/i.test(String(payload.leaveType || ''))) return 0;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(payload.startDate) || !datePattern.test(payload.endDate)) return 0;
  const start = Date.parse(`${payload.startDate}T00:00:00Z`), end = Date.parse(`${payload.endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / 86400000) + 1;
}
function buildNotifications(user) {
  const prefs = getPreferences(user.id);
  const items = [];
  if (prefs.policyNotifications) {
    const updates = db.prepare(`SELECT k.id,k.version,k.created_at,p.title FROM knowledge_base_updates k JOIN policies p ON p.id=k.policy_id
      WHERE k.action='policy_approved' AND k.created_at>=${NOTIFICATION_WINDOW}
      AND EXISTS (SELECT 1 FROM policy_versions v WHERE v.policy_id=p.id AND v.status='approved' AND (v.effective_date IS NULL OR v.effective_date<=date('now')))
      ORDER BY k.id DESC LIMIT 10`).all();
    for (const row of updates) items.push({ id: `policy-${row.id}`, kind: 'policy', title: 'Policy updated', message: `${row.title} — version ${row.version} is now approved.`, createdAt: row.created_at, view: 'policies' });
  }
  const decisions = db.prepare(`SELECT a.id,a.decision,a.created_at,r.id request_id,r.type,u.name approver FROM approvals a
    JOIN requests r ON r.id=a.request_id JOIN users u ON u.id=a.approver_id
    WHERE r.requester_id=? AND a.created_at>=${NOTIFICATION_WINDOW} ORDER BY a.id DESC LIMIT 10`).all(user.id);
  for (const row of decisions) items.push({ id: `decision-${row.id}`, kind: row.decision, title: row.decision === 'approved' ? 'Request approved' : 'Request rejected', message: `${row.type} (request #${row.request_id}) was ${row.decision} by ${row.approver}.`, createdAt: row.created_at, view: 'requests' });
  const replies = db.prepare(`SELECT p.id,p.created_at,p.message,r.id request_id,u.name author FROM request_replies p
    JOIN requests r ON r.id=p.request_id JOIN users u ON u.id=p.author_id
    WHERE p.author_id<>? AND (r.requester_id=? OR ?=1) AND p.created_at>=${NOTIFICATION_WINDOW} ORDER BY p.id DESC LIMIT 10`).all(user.id, user.id, requireRole(user, ['hr', 'admin']) ? 1 : 0);
  for (const row of replies) items.push({ id: `reply-${row.id}`, kind: 'reply', title: 'New reply', message: `#${row.request_id} · ${row.author}: ${row.message.slice(0, 120)}`, createdAt: row.created_at, view: requireRole(user, ['hr', 'admin']) ? 'approvals' : 'requests' });
  if (requireRole(user, ['hr', 'admin'])) {
    const pending = db.prepare("SELECT COUNT(*) AS count, MAX(created_at) AS latest FROM requests WHERE status='pending' AND requester_id<>?").get(user.id);
    if (pending.count) items.push({ id: 'pending', kind: 'pending', title: 'Requests awaiting review', message: `${pending.count} ${pending.count === 1 ? 'request is' : 'requests are'} waiting for your decision.`, createdAt: pending.latest, view: 'approvals' });
  }
  if (prefs.payslipReminder) {
    const payday = nextPayday();
    if (payday.daysUntil <= PAYDAY_REMINDER_DAYS) {
      const reminderStart = new Date(Date.parse(`${payday.date}T00:00:00Z`) - PAYDAY_REMINDER_DAYS * 86400000);
      items.push({ id: `payday-${payday.date}`, kind: 'payday', title: 'Payday reminder', message: payday.daysUntil === 0 ? 'Salaries are paid today.' : `Salaries will be paid on ${payday.date} (in ${payday.daysUntil} day${payday.daysUntil === 1 ? '' : 's'}).`, createdAt: sqliteTimestamp(reminderStart), view: 'overview' });
    }
  }
  items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  for (const item of items) item.unread = !prefs.seenAt || String(item.createdAt) > prefs.seenAt;
  return { notifications: items, unreadCount: items.filter(item => item.unread).length };
}

// Only these files are served to the browser. Everything else (data/, scripts, source, .venv) is never exposed.
const PUBLIC_FILES = {
  '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/i18n.js': 'i18n.js', '/daleel-ar.js': 'daleel-ar.js', '/extras.js': 'extras.js', '/theme.css': 'theme.css', '/logo-mark.png': 'logo-mark.png', '/logo-full.png': 'logo-full.png',
  '/daleel-law.js': 'daleel-law.js', '/daleel-handbook.js': 'daleel-handbook.js',
  '/styles.css': 'styles.css', '/admin.css': 'admin.css', '/hub-overrides.css': 'hub-overrides.css'
};
const CONTENT_TYPES = { '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function serveStatic(req, res, pathname) {
  const file = PUBLIC_FILES[pathname];
  if (!file || !['GET', 'HEAD'].includes(req.method)) return json(res, 404, { error: 'Not found' });
  const filePath = path.join(ROOT, file);
  if (!fs.existsSync(filePath)) return json(res, 404, { error: 'Not found' });
  const ext = path.extname(filePath);
  res.writeHead(200, { ...BASE_HEADERS, 'Content-Type': CONTENT_TYPES[ext], ...(ext === '.html' ? { 'Content-Security-Policy': CONTENT_SECURITY_POLICY } : {}) });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method;
  try {
    const user = auth(req);
    if (pathname === '/api/health') return json(res, 200, { ok: true, db: 'sqlite' });

    if (pathname === '/api/login' && method === 'POST') {
      const body = await parseBody(req);
      const email = String(body.email || '');
      const key = loginKey(req, email);
      if (isLoginBlocked(key)) return json(res, 429, { error: 'Too many failed sign-in attempts. Try again later.' });
      const row = db.prepare('SELECT id,email,name,role,salary_omr,password_hash FROM users WHERE email=?').get(email);
      const valid = verifyPassword(String(body.password || ''), row ? row.password_hash : DUMMY_PASSWORD_HASH);
      if (!row || !valid) { recordLoginFailure(key); return json(res, 401, { error: 'Invalid credentials' }); }
      loginFailures.delete(key);
      delete row.password_hash;
      return json(res, 200, { token: tokenFor(row), user: row });
    }

    if (pathname === '/api/session' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const row = db.prepare('SELECT id,email,name,role,salary_omr FROM users WHERE id=?').get(user.id);
      return json(res, 200, { user: row });
    }

    if (pathname === '/api/policies' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const includeDrafts = requireRole(user, ['hr', 'admin']);
      // Employees see a policy whenever it has an approved, effective version, even if a newer draft exists.
      const rows = includeDrafts
        ? db.prepare('SELECT * FROM policies ORDER BY id').all()
        : db.prepare(`SELECT p.* FROM policies p WHERE EXISTS (SELECT 1 FROM policy_versions v WHERE v.policy_id=p.id AND v.status='approved' AND (v.effective_date IS NULL OR v.effective_date<=date('now'))) ORDER BY p.id`).all();
      return json(res, 200, { policies: rows.map(r => safePolicy(r, includeDrafts)) });
    }

    if (pathname === '/api/policies' && method === 'POST') {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'HR or Admin role required' });
      const body = await parseBody(req);
      if (!body.title || !body.section || !Array.isArray(body.content)) return json(res, 400, { error: 'title, section and content are required' });
      const status = body.status === 'approved' ? 'approved' : 'draft';
      const version = String(body.version || '1.0');
      const content = body.content.map(String);
      const id = transaction(() => {
        const result = db.prepare('INSERT INTO policies(title,section,summary,status,effective_date,current_version,created_by) VALUES (?,?,?,?,?,?,?)').run(String(body.title), String(body.section), String(body.summary || ''), status, body.effectiveDate || null, version, user.id);
        db.prepare('INSERT INTO policy_versions(policy_id,version,content_json,status,effective_date,created_by) VALUES (?,?,?,?,?,?)').run(result.lastInsertRowid, version, JSON.stringify(content), status, body.effectiveDate || null, user.id);
        if (status === 'approved') db.prepare('INSERT INTO knowledge_base_updates(policy_id,version,action) VALUES (?,?,?)').run(result.lastInsertRowid, version, 'policy_approved');
        audit(user, 'policy_created', 'policy', result.lastInsertRowid, { status, version });
        return result.lastInsertRowid;
      });
      return json(res, 201, { policy: safePolicy(db.prepare('SELECT * FROM policies WHERE id=?').get(id), true) });
    }

    const policyMatch = pathname.match(/^\/api\/policies\/(\d+)$/);
    if (policyMatch && ['PUT', 'PATCH'].includes(method)) {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'HR or Admin role required' });
      const id = Number(policyMatch[1]);
      const existing = db.prepare('SELECT * FROM policies WHERE id=?').get(id);
      if (!existing) return json(res, 404, { error: 'Policy not found' });
      const body = await parseBody(req);
      const status = body.status === 'approved' ? 'approved' : (body.status === 'draft' ? 'draft' : existing.status);
      const version = String(body.version || existing.current_version);
      const effectiveDate = body.effectiveDate ?? existing.effective_date;
      transaction(() => {
        db.prepare('UPDATE policies SET title=?,section=?,summary=?,status=?,effective_date=?,current_version=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(String(body.title || existing.title), String(body.section || existing.section), String(body.summary || existing.summary), status, effectiveDate, version, id);
        if (Array.isArray(body.content)) {
          db.prepare('INSERT INTO policy_versions(policy_id,version,content_json,status,effective_date,created_by) VALUES (?,?,?,?,?,?)').run(id, version, JSON.stringify(body.content.map(String)), status, effectiveDate, user.id);
        } else if (status === 'approved') {
          const latest = db.prepare('SELECT content_json FROM policy_versions WHERE policy_id=? ORDER BY id DESC LIMIT 1').get(id);
          if (latest) db.prepare('INSERT INTO policy_versions(policy_id,version,content_json,status,effective_date,created_by) VALUES (?,?,?,?,?,?)').run(id, version, latest.content_json, 'approved', effectiveDate, user.id);
        }
        if (status === 'approved') db.prepare('INSERT INTO knowledge_base_updates(policy_id,version,action) VALUES (?,?,?)').run(id, version, 'policy_approved');
        audit(user, 'policy_updated', 'policy', id, { status, version });
      });
      return json(res, 200, { policy: safePolicy(db.prepare('SELECT * FROM policies WHERE id=?').get(id), true) });
    }

    const fileMatch = pathname.match(/^\/api\/policies\/(\d+)\/files$/);
    if (fileMatch && method === 'POST') {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'HR or Admin role required' });
      const policyId = Number(fileMatch[1]);
      if (!db.prepare('SELECT id FROM policies WHERE id=?').get(policyId)) return json(res, 404, { error: 'Policy not found' });
      const body = await parseBody(req);
      if (typeof body.filename !== 'string' || typeof body.mimeType !== 'string' || typeof body.contentBase64 !== 'string' || !body.filename || !body.contentBase64 || !allowedFile(body.mimeType, body.filename)) {
        return json(res, 400, { error: 'Only PDF, DOC, or DOCX files are accepted' });
      }
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(body.contentBase64) || body.contentBase64.length % 4 === 1) return json(res, 400, { error: 'Invalid base64 file content' });
      const buffer = Buffer.from(body.contentBase64, 'base64');
      if (!buffer.length) return json(res, 400, { error: 'Uploaded file is empty' });
      if (buffer.length > MAX_UPLOAD_BYTES) return json(res, 413, { error: 'File exceeds 10MB limit' });
      const stored = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(body.filename).toLowerCase()}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, stored), buffer, { flag: 'wx' });
      const result = db.prepare('INSERT INTO policy_files(policy_id,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES (?,?,?,?,?,?)').run(policyId, body.filename, stored, body.mimeType, buffer.length, user.id);
      audit(user, 'policy_file_uploaded', 'policy_file', result.lastInsertRowid, { filename: body.filename });
      return json(res, 201, { file: { id: result.lastInsertRowid, filename: body.filename, size: buffer.length } });
    }

    if (pathname === '/api/requests' && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const body = await parseBody(req);
      if (typeof body.type !== 'string' || !body.type.trim() || body.type.length > 100) return json(res, 400, { error: 'Request type is required' });
      const payload = body.payload === undefined ? {} : body.payload;
      if (!isPlainObject(payload)) return json(res, 400, { error: 'Request payload must be an object' });
      const payloadJson = JSON.stringify(payload);
      if (payloadJson.length > MAX_REQUEST_PAYLOAD_CHARS) return json(res, 413, { error: 'Request details are too long' });
      const type = body.type.trim();
      const result = db.prepare('INSERT INTO requests(requester_id,type,payload_json) VALUES (?,?,?)').run(user.id, type, payloadJson);
      audit(user, 'request_created', 'request', result.lastInsertRowid, { type });
      return json(res, 201, { request: { id: result.lastInsertRowid, type, status: 'pending' } });
    }

    if (pathname === '/api/requests' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      // Latest recorded decision (if any) for each request: who decided, when, and the note.
      const decision = `
        (SELECT a.created_at FROM approvals a WHERE a.request_id=r.id ORDER BY a.id DESC LIMIT 1) AS decided_at,
        (SELECT du.name FROM approvals a JOIN users du ON du.id=a.approver_id WHERE a.request_id=r.id ORDER BY a.id DESC LIMIT 1) AS decided_by,
        (SELECT a.note FROM approvals a WHERE a.request_id=r.id ORDER BY a.id DESC LIMIT 1) AS decision_note`;
      const rows = requireRole(user, ['hr', 'admin'])
        ? db.prepare(`SELECT r.*,u.name requester_name,${decision} FROM requests r JOIN users u ON u.id=r.requester_id ORDER BY r.id DESC`).all()
        : db.prepare(`SELECT r.*,${decision} FROM requests r WHERE r.requester_id=? ORDER BY r.id DESC`).all(user.id);
      const replies = db.prepare('SELECT p.message,p.created_at,u.name author FROM request_replies p JOIN users u ON u.id=p.author_id WHERE p.request_id=? ORDER BY p.id');
      const certificate = db.prepare('SELECT * FROM certificates WHERE request_id=?');
      const requests = rows.map(row => {
        let payload = {}; try { payload = JSON.parse(row.payload_json || '{}'); } catch {}
        const cert = certificate.get(row.id);
        return { ...row, payload, replies: replies.all(row.id), certificate: cert ? { reference: `SC-${String(row.id).padStart(4, '0')}`, name: cert.employee_name, salary: cert.salary_omr, approvedBy: cert.approved_by, issuedOn: cert.created_at.slice(0, 10) } : null };
      });
      return json(res, 200, { requests });
    }

    const approveMatch = pathname.match(/^\/api\/requests\/(\d+)\/approve$/);
    if (approveMatch && method === 'POST') {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'Only HR or Admin may approve requests' });
      const id = Number(approveMatch[1]);
      const request = db.prepare('SELECT * FROM requests WHERE id=?').get(id);
      if (!request) return json(res, 404, { error: 'Request not found' });
      if (request.requester_id === user.id) return json(res, 403, { error: 'Self-approval is prohibited' });
      if (request.status !== 'pending') return json(res, 409, { error: `Request has already been ${request.status}` });
      const body = await parseBody(req);
      const decision = body.decision === 'rejected' ? 'rejected' : 'approved';
      transaction(() => {
        // Conditional update guards against a concurrent decision made while the body was being read.
        const changed = db.prepare("UPDATE requests SET status=? WHERE id=? AND status='pending'").run(decision, id).changes;
        if (!changed) throw httpError(409, 'Request has already been decided');
        db.prepare('INSERT INTO approvals(request_id,approver_id,decision,note) VALUES (?,?,?,?)').run(id, user.id, decision, String(body.note || ''));
        // Approved annual leave is deducted from the employee's leave balance automatically.
        const leaveDays = decision === 'approved' ? annualLeaveDays(request) : 0;
        if (leaveDays) {
          const current = leaveBalanceFor(request.requester_id) || { opening: 0, accrued: 0, taken: 0 };
          upsertLeaveBalance(request.requester_id, { opening: current.opening, accrued: current.accrued, taken: current.taken + leaveDays });
        }
        // An approved salary certificate is issued immediately from the recorded salary.
        if (decision === 'approved' && /salary certificate/i.test(request.type)) {
          const employee = db.prepare('SELECT name,salary_omr FROM users WHERE id=?').get(request.requester_id);
          if (!(employee.salary_omr > 0)) throw httpError(409, 'No salary is recorded for this employee');
          db.prepare('INSERT INTO certificates(request_id,employee_name,salary_omr,approved_by) VALUES (?,?,?,?)').run(id, employee.name, employee.salary_omr, user.name);
        }
        audit(user, 'request_decision', 'request', id, { decision, ...(leaveDays ? { leaveDaysDeducted: leaveDays } : {}) });
      });
      return json(res, 200, { request: { id, status: decision } });
    }

    const replyMatch = pathname.match(/^\/api\/requests\/(\d+)\/replies$/);
    if (replyMatch && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const id = Number(replyMatch[1]);
      const body = await parseBody(req);
      const request = db.prepare('SELECT requester_id FROM requests WHERE id=?').get(id);
      if (!request || (request.requester_id !== user.id && !requireRole(user, ['hr', 'admin']))) return json(res, 404, { error: 'Request not found' });
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message || message.length > 2000) return json(res, 400, { error: 'Message must be between 1 and 2000 characters' });
      const result = db.prepare('INSERT INTO request_replies(request_id,author_id,message) VALUES (?,?,?)').run(id, user.id, message);
      audit(user, 'request_reply', 'request', id);
      return json(res, 201, { reply: { author: user.name, message, created_at: db.prepare('SELECT created_at FROM request_replies WHERE id=?').get(result.lastInsertRowid).created_at } });
    }

    const requestMatch = pathname.match(/^\/api\/requests\/(\d+)$/);
    if (requestMatch && method === 'DELETE') {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'Only HR or Admin may delete requests' });
      const id = Number(requestMatch[1]);
      const request = db.prepare('SELECT id,requester_id,type,status FROM requests WHERE id=?').get(id);
      if (!request) return json(res, 404, { error: 'Request not found' });
      transaction(() => {
        db.prepare('DELETE FROM approvals WHERE request_id=?').run(id);
        db.prepare('DELETE FROM request_replies WHERE request_id=?').run(id);
        db.prepare('DELETE FROM certificates WHERE request_id=?').run(id);
        db.prepare('DELETE FROM requests WHERE id=?').run(id);
        // The audit log keeps a permanent record of what was deleted and by whom.
        audit(user, 'request_deleted', 'request', id, { type: request.type, status: request.status, requesterId: request.requester_id });
      });
      return json(res, 200, { deleted: true, id });
    }

    if (pathname === '/api/preferences' && ['GET', 'PUT'].includes(method)) {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const prefs = getPreferences(user.id);
      if (method === 'PUT') {
        const body = await parseBody(req);
        for (const key of ['policyNotifications', 'payslipReminder']) {
          if (body[key] === undefined) continue;
          if (typeof body[key] !== 'boolean') return json(res, 400, { error: `${key} must be true or false` });
          prefs[key] = body[key];
        }
        savePreferences(user.id, prefs);
        audit(user, 'preferences_updated', 'user', user.id, { policyNotifications: prefs.policyNotifications, payslipReminder: prefs.payslipReminder });
      }
      return json(res, 200, { preferences: { policyNotifications: prefs.policyNotifications, payslipReminder: prefs.payslipReminder } });
    }

    if (pathname === '/api/notifications' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      return json(res, 200, buildNotifications(user));
    }

    if (pathname === '/api/notifications/read' && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const prefs = getPreferences(user.id);
      prefs.seenAt = sqliteTimestamp(new Date());
      savePreferences(user.id, prefs);
      return json(res, 200, { unreadCount: 0 });
    }

    if (pathname === '/api/me/summary' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      return json(res, 200, { leaveBalance: leaveBalanceFor(user.id), payday: nextPayday() });
    }

    if (pathname === '/api/leave-balances' && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const people = requireRole(user, ['hr', 'admin'])
        ? db.prepare('SELECT id,name,role,salary_omr FROM users ORDER BY name').all()
        : db.prepare('SELECT id,name,role,salary_omr FROM users WHERE id=?').all(user.id);
      return json(res, 200, { balances: people.map(person => ({ employeeId: person.id, name: person.name, role: person.role, salary: person.salary_omr, balance: leaveBalanceFor(person.id) })) });
    }

    const leaveMatch = pathname.match(/^\/api\/leave-balances\/(\d+)$/);
    if (leaveMatch && method === 'PUT') {
      if (!requireRole(user, ['hr', 'admin'])) return json(res, 403, { error: 'Only HR or Admin may set leave balances' });
      const employeeId = Number(leaveMatch[1]);
      if (employeeId === user.id) return json(res, 403, { error: 'You cannot change your own leave balance' });
      if (!db.prepare('SELECT id FROM users WHERE id=?').get(employeeId)) return json(res, 404, { error: 'Employee not found' });
      const body = await parseBody(req);
      const values = { opening: Number(body.opening), accrued: Number(body.accrued), taken: Number(body.taken) };
      if (Object.values(values).some(v => !Number.isFinite(v) || v < 0 || v > 1000)) return json(res, 400, { error: 'Leave values must be numbers between 0 and 1000' });
      upsertLeaveBalance(employeeId, values);
      audit(user, 'leave_balance_updated', 'user', employeeId, values);
      return json(res, 200, { balance: leaveBalanceFor(employeeId) });
    }

    const salaryMatch = pathname.match(/^\/api\/employees\/(\d+)\/salary$/);
    if (salaryMatch && method === 'GET') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const id = Number(salaryMatch[1]);
      if (user.role === 'employee' && user.id !== id) return json(res, 403, { error: 'You are not authorized to view this salary information' });
      if (!requireRole(user, ['employee', 'hr', 'admin'])) return json(res, 403, { error: 'Access denied' });
      const row = db.prepare('SELECT id,name,salary_omr FROM users WHERE id=?').get(id);
      if (!row) return json(res, 404, { error: 'Employee not found' });
      audit(user, 'salary_viewed', 'user', id);
      return json(res, 200, { employee: row });
    }

    if (pathname === '/api/calculations/leave' && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const body = await parseBody(req);
      const opening = Number(body.opening), accrued = Number(body.accrued), taken = Number(body.taken);
      if ([opening, accrued, taken].some(v => !Number.isFinite(v) || v < 0)) return json(res, 400, { error: 'Leave values must be non-negative numbers' });
      return json(res, 200, { remaining: Number((opening + accrued - taken).toFixed(2)), unit: 'calendar_days' });
    }

    if (pathname === '/api/calculations/attendance' && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const body = await parseBody(req);
      const start = new Date(`1970-01-01T${body.clockIn}`), end = new Date(`1970-01-01T${body.clockOut}`);
      const scheduled = new Date(`1970-01-01T${body.scheduledStart || '08:00'}`);
      const breakMinutes = Number(body.breakMinutes || 0);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || Number.isNaN(scheduled.getTime()) || end <= start || !Number.isInteger(breakMinutes) || breakMinutes < 0 || (end - start) < breakMinutes * 60000) {
        return json(res, 400, { error: 'Valid attendance times and break duration are required' });
      }
      const hours = Number(((end - start) / 3600000 - breakMinutes / 60).toFixed(2));
      return json(res, 200, { hours, late: start > scheduled, unit: 'hours' });
    }

    if (pathname === '/api/calculations/overtime' && method === 'POST') {
      if (!user) return json(res, 401, { error: 'Authentication required' });
      const body = await parseBody(req);
      const basic = Number(body.basicSalary), hours = Number(body.hours);
      const multiplier = body.multiplier === undefined || body.multiplier === null || body.multiplier === '' ? 1.25 : Number(body.multiplier);
      if (![basic, hours].every(Number.isFinite) || basic < 0 || hours < 0) return json(res, 400, { error: 'Invalid overtime values' });
      if (!OVERTIME_MULTIPLIERS.includes(multiplier)) return json(res, 400, { error: `Overtime multiplier must be one of ${OVERTIME_MULTIPLIERS.join(', ')}` });
      const category = typeof body.category === 'string' && body.category.length <= 40 ? body.category : 'regular_day';
      // Approval is verified on the server: the caller must reference their own overtime request that HR/Admin approved.
      const requestId = Number(body.requestId);
      const approvedRequest = Number.isInteger(requestId)
        ? db.prepare("SELECT id,type FROM requests WHERE id=? AND requester_id=? AND status='approved'").get(requestId, user.id)
        : null;
      if (!approvedRequest || !/overtime/i.test(approvedRequest.type)) {
        return json(res, 409, { error: 'Overtime approval must be recorded before payable overtime is calculated' });
      }
      const amount = Number((basic / 208 * hours * multiplier).toFixed(2));
      const result = db.prepare('INSERT INTO overtime_records(employee_id,basic_salary,hours,category,multiplier,amount_omr,approval_recorded) VALUES (?,?,?,?,?,?,1)').run(user.id, basic, hours, category, multiplier, amount);
      audit(user, 'overtime_calculated', 'overtime_record', result.lastInsertRowid, { requestId, amount });
      return json(res, 200, { amountOMR: amount, hourlyRate: Number((basic / 208).toFixed(2)), steps: ['Basic salary ÷ 208', 'Hourly rate × overtime hours', 'Result × approved sample multiplier'], unit: 'OMR' });
    }

    if (pathname.startsWith('/api/')) return json(res, 404, { error: 'API route not found' });
    return serveStatic(req, res, pathname);
  } catch (error) {
    if (!error.statusCode) console.error(error);
    return json(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'Internal server error' });
  }
}

function createApp() { return http.createServer(handle); }
if (require.main === module) {
  createApp().listen(PORT, () => console.log(`Daleel HR Agent running at http://localhost:${PORT}`));
}
module.exports = { createApp, db, initDb, tokenFor, hashPassword };
