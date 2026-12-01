// Reset a user's password in the Daleel database.
// Usage: node scripts/reset-password.js <email> [new-password]
// If no password is given, a strong random one is generated and printed once.
const crypto = require('node:crypto');

const [email, givenPassword] = process.argv.slice(2);
if (!email) {
  console.error('Usage: node scripts/reset-password.js <email> [new-password]');
  process.exit(1);
}
if (givenPassword !== undefined && givenPassword.length < 10) {
  console.error('Password must be at least 10 characters.');
  process.exit(1);
}

const { db, hashPassword } = require('../server');
const user = db.prepare('SELECT id,email,role FROM users WHERE email=?').get(email);
if (!user) {
  console.error(`No user found with email ${email}`);
  db.close();
  process.exit(1);
}

const password = givenPassword || crypto.randomBytes(12).toString('base64url');
db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password), user.id);
db.prepare('INSERT INTO audit_logs(actor_id,action,entity,entity_id,details_json) VALUES (?,?,?,?,?)').run(null, 'password_reset', 'user', user.id, JSON.stringify({ via: 'cli' }));
console.log(`Password updated for ${user.email} (${user.role}).`);
if (!givenPassword) console.log(`New password (shown once): ${password}`);
db.close();
