const STORAGE_KEY_ID = 'krikbuzz_fan_id';
const STORAGE_KEY_NAME = 'krikbuzz_fan_name';

const PREFIXES = [
  'Cricket',
  'Boundary',
  'Yorker',
  'Sixer',
  'Cover',
  'Pavilion',
  'Googly',
  'Super',
  'Pitch',
  'Captain',
];

const SUFFIXES = [
  'Fan',
  'Pulse',
  'Ace',
  'Champ',
  'Hero',
  'Striker',
  'Pro',
  'Wizard',
  'Riser',
  'Star',
];

function createRandomId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `fan-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `fan-${Math.random().toString(36).slice(2, 10)}`;
}

function createRandomUsername() {
  const pre = PREFIXES[Math.floor(Math.random() * PREFIXES.length)];
  const suf = SUFFIXES[Math.floor(Math.random() * SUFFIXES.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${pre}${suf}_${num}`;
}

export function getDemoFanIdentity() {
  try {
    let clientId = localStorage.getItem(STORAGE_KEY_ID);
    let username = localStorage.getItem(STORAGE_KEY_NAME);
    if (!clientId) {
      clientId = createRandomId();
      localStorage.setItem(STORAGE_KEY_ID, clientId);
    }
    if (!username) {
      username = createRandomUsername();
      localStorage.setItem(STORAGE_KEY_NAME, username);
    }
    return { clientId, username };
  } catch {
    return { clientId: 'fan-demo-local', username: 'CricketFan_99' };
  }
}

export function updateDemoFanUsername(newName) {
  const safe = String(newName || '').trim().slice(0, 24);
  if (!safe) return null;
  try {
    localStorage.setItem(STORAGE_KEY_NAME, safe);
  } catch {
    // ignore storage quota errors
  }
  return safe;
}
