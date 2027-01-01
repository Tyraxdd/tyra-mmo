// Player accounts, one file each in <data folder>/players. Passwords are kept only as salted scrypt hashes,
// and arrive encrypted with this server's key (<data folder>/key.pem), because the connection itself is not.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SLOTS = 5, MOST_ACCOUNTS = 100, SESSION_DAYS = 30, SESSIONS_KEPT = 5;
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const scramble = (password, salt) => crypto.scryptSync(password, salt, 32).toString('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function openAccounts(dataDir) {
  const folder = path.join(dataDir, 'players');
  fs.mkdirSync(folder, { recursive: true });

  const keyFile = path.join(dataDir, 'key.pem');
  if (!fs.existsSync(keyFile)) {
    const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
    fs.writeFileSync(keyFile, privateKey);
  }
  const privateKey = crypto.createPrivateKey(fs.readFileSync(keyFile));
  const { n, e } = crypto.createPublicKey(privateKey).export({ format: 'jwk' });

  const all = new Map(), written = new Map();     // by player ID
  for (const name of fs.readdirSync(folder)) {
    if (!name.endsWith('.json')) continue;
    const text = fs.readFileSync(path.join(folder, name), 'utf8'), account = JSON.parse(text);
    all.set(account.id, account);
    written.set(account.id, text);
  }

  function write(account) {
    const text = JSON.stringify(account, null, 1);
    if (written.get(account.id) === text) return;
    const file = path.join(folder, account.id + '.json');
    // on the disk before it takes the old one's place, so a power cut never leaves half a character
    const out = fs.openSync(file + '.new', 'w');
    try { fs.writeFileSync(out, text); fs.fsyncSync(out); } finally { fs.closeSync(out); }
    fs.renameSync(file + '.new', file);
    written.set(account.id, text);
  }

  const byEmail = email => [...all.values()].find(a => a.email === email);
  const newId = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const four = () => Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join('');
    let id;
    do id = `TY-${four()}-${four()}`; while (all.has(id));
    return id;
  };

  function newSession(account) {
    const session = crypto.randomBytes(24).toString('hex');
    account.sessions = [...account.sessions.filter(s => s.until > Date.now()), { hash: sha(session), until: Date.now() + SESSION_DAYS * 864e5 }].slice(-SESSIONS_KEPT);
    write(account);
    return session;
  }

  function setPassword(account, password) {
    account.salt = crypto.randomBytes(16).toString('hex');
    account.hash = scramble(password, account.salt);
    account.sessions = [];
    write(account);
  }

  const passwordProblem = password => (typeof password !== 'string' || password.length < 8 ? 'Use a password of eight characters or more.'
    : Buffer.byteLength(password) > 64 ? 'That password is too long.' : '');

  return {
    folder,
    key: { n, e },
    all: () => [...all.values()],
    write,
    passwordProblem,
    // What the player's game sent, decrypted: { email, password, invite }
    open(secret) {
      const plain = crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha1' }, Buffer.from(String(secret), 'base64'));
      const m = JSON.parse(plain.toString('utf8'));
      return { email: String(m.email || '').trim().toLowerCase(), password: String(m.password || ''), invite: String(m.invite || '').trim() };
    },
    // Each returns { account, session } or { why }.
    register(email, password) {
      if (email.length > 64 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { why: 'That is not an email address.' };
      const problem = passwordProblem(password);
      if (problem) return { why: problem };
      if (byEmail(email)) return { why: 'There is already an account for that email. Sign in instead.' };
      if (all.size >= MOST_ACCOUNTS) return { why: 'The server has no room for new accounts.' };
      const account = { id: newId(), email, salt: '', hash: '', sessions: [], created: new Date().toISOString(), slots: Array(SLOTS).fill(null) };
      all.set(account.id, account);
      setPassword(account, password);
      return { account, session: newSession(account) };
    },
    login(email, password) {
      const account = byEmail(email);
      // scramble even for an unknown email, so the answer takes the same time
      const hash = scramble(password, account ? account.salt : 'nobody');
      if (!account || !same(hash, account.hash)) return { why: 'Wrong email or password.' };
      return { account, session: newSession(account) };
    },
    resume(session) {
      if (typeof session !== 'string' || !/^[a-f0-9]{48}$/.test(session)) return null;
      const hash = sha(session);
      return [...all.values()].find(a => a.sessions.some(s => s.hash === hash && s.until > Date.now())) || null;
    },
    forget(session) {
      const account = this.resume(session);
      if (!account) return;
      account.sessions = account.sessions.filter(s => s.hash !== sha(session));
      write(account);
    },
    reset(email, password) {
      const account = byEmail(email.trim().toLowerCase());
      if (account) setPassword(account, password);
      return !!account;
    },
  };
}

module.exports = { openAccounts, SLOTS };
