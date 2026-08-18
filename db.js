// db.js
// A tiny zero-dependency JSON-file "database".
// Good enough for a mini app / demo. Swap for real SQL later if you need to scale.

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data', 'db.json');

const DEFAULT_DATA = {
  users: [],       // { id, username, email, passwordHash, bio, avatarUrl, createdAt }
  posts: [],        // { id, userId, content, imageUrl, createdAt }
  comments: [],      // { id, postId, userId, content, createdAt }
  likes: [],         // { id, postId, userId, createdAt }
  follows: []         // { id, followerId, followingId, createdAt }
};

function load() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DATA, null, 2));
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

function save(data) {
  // Atomic-ish write: write to temp file then rename
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

// In-memory cache, persisted to disk on every mutation.
let data = load();

module.exports = {
  get: () => data,
  persist: () => save(data),
  reload: () => { data = load(); return data; }
};
