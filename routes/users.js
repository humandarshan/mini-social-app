const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

function toSafeUser(u, extra = {}) {
  const { passwordHash, ...safe } = u;
  return { ...safe, ...extra };
}

function countFollowers(data, userId) {
  return data.follows.filter(f => f.followingId === userId).length;
}
function countFollowing(data, userId) {
  return data.follows.filter(f => f.followerId === userId).length;
}
function countPosts(data, userId) {
  return data.posts.filter(p => p.userId === userId).length;
}

// GET /api/users - list/search users (?q=search)
router.get('/', optionalAuth, (req, res) => {
  const data = db.get();
  const q = (req.query.q || '').toLowerCase();
  let users = data.users;
  if (q) users = users.filter(u => u.username.toLowerCase().includes(q));

  const result = users.map(u => toSafeUser(u, {
    followerCount: countFollowers(data, u.id),
    followingCount: countFollowing(data, u.id),
    postCount: countPosts(data, u.id),
    isFollowing: req.userId ? data.follows.some(f => f.followerId === req.userId && f.followingId === u.id) : false
  }));
  res.json(result);
});

// GET /api/users/:id - profile
router.get('/:id', optionalAuth, (req, res) => {
  const data = db.get();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  res.json(toSafeUser(user, {
    followerCount: countFollowers(data, user.id),
    followingCount: countFollowing(data, user.id),
    postCount: countPosts(data, user.id),
    isFollowing: req.userId ? data.follows.some(f => f.followerId === req.userId && f.followingId === user.id) : false
  }));
});

// PUT /api/users/:id - update own profile
router.put('/:id', requireAuth, (req, res) => {
  if (req.userId !== req.params.id) return res.status(403).json({ error: 'Cannot edit another user\'s profile' });

  const data = db.get();
  const user = data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { bio, avatarUrl } = req.body;
  if (bio !== undefined) user.bio = bio;
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
  db.persist();

  res.json(toSafeUser(user));
});

// GET /api/users/:id/posts
router.get('/:id/posts', (req, res) => {
  const data = db.get();
  const posts = data.posts
    .filter(p => p.userId === req.params.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(posts);
});

// GET /api/users/:id/followers
router.get('/:id/followers', (req, res) => {
  const data = db.get();
  const followerIds = data.follows.filter(f => f.followingId === req.params.id).map(f => f.followerId);
  const followers = data.users.filter(u => followerIds.includes(u.id)).map(u => toSafeUser(u));
  res.json(followers);
});

// GET /api/users/:id/following
router.get('/:id/following', (req, res) => {
  const data = db.get();
  const followingIds = data.follows.filter(f => f.followerId === req.params.id).map(f => f.followingId);
  const following = data.users.filter(u => followingIds.includes(u.id)).map(u => toSafeUser(u));
  res.json(following);
});

// POST /api/users/:id/follow
router.post('/:id/follow', requireAuth, (req, res) => {
  const targetId = req.params.id;
  if (targetId === req.userId) return res.status(400).json({ error: 'Cannot follow yourself' });

  const data = db.get();
  const target = data.users.find(u => u.id === targetId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const already = data.follows.find(f => f.followerId === req.userId && f.followingId === targetId);
  if (already) return res.status(409).json({ error: 'Already following' });

  data.follows.push({ id: uuidv4(), followerId: req.userId, followingId: targetId, createdAt: new Date().toISOString() });
  db.persist();
  res.status(201).json({ following: true, followerCount: countFollowers(data, targetId) });
});

// DELETE /api/users/:id/follow
router.delete('/:id/follow', requireAuth, (req, res) => {
  const targetId = req.params.id;
  const data = db.get();
  const idx = data.follows.findIndex(f => f.followerId === req.userId && f.followingId === targetId);
  if (idx === -1) return res.status(404).json({ error: 'Not following' });

  data.follows.splice(idx, 1);
  db.persist();
  res.json({ following: false, followerCount: countFollowers(data, targetId) });
});

module.exports = router;
