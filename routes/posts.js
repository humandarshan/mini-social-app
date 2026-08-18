const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

function enrichPost(data, post, viewerId) {
  const author = data.users.find(u => u.id === post.userId);
  const likeCount = data.likes.filter(l => l.postId === post.id).length;
  const commentCount = data.comments.filter(c => c.postId === post.id).length;
  const likedByViewer = viewerId ? data.likes.some(l => l.postId === post.id && l.userId === viewerId) : false;

  return {
    ...post,
    author: author ? { id: author.id, username: author.username, avatarUrl: author.avatarUrl } : null,
    likeCount,
    commentCount,
    likedByViewer
  };
}

// GET /api/posts - global feed, newest first (?feed=following to see only followed users)
router.get('/', optionalAuth, (req, res) => {
  const data = db.get();
  let posts = data.posts;

  if (req.query.feed === 'following' && req.userId) {
    const followingIds = data.follows.filter(f => f.followerId === req.userId).map(f => f.followingId);
    posts = posts.filter(p => followingIds.includes(p.userId) || p.userId === req.userId);
  }

  posts = posts
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(p => enrichPost(data, p, req.userId));

  res.json(posts);
});

// GET /api/posts/:id
router.get('/:id', optionalAuth, (req, res) => {
  const data = db.get();
  const post = data.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  res.json(enrichPost(data, post, req.userId));
});

// POST /api/posts
router.post('/', requireAuth, (req, res) => {
  const { content, imageUrl } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Post content is required' });

  const data = db.get();
  const post = {
    id: uuidv4(),
    userId: req.userId,
    content: content.trim(),
    imageUrl: imageUrl || null,
    createdAt: new Date().toISOString()
  };
  data.posts.push(post);
  db.persist();

  res.status(201).json(enrichPost(data, post, req.userId));
});

// DELETE /api/posts/:id
router.delete('/:id', requireAuth, (req, res) => {
  const data = db.get();
  const idx = data.posts.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Post not found' });
  if (data.posts[idx].userId !== req.userId) return res.status(403).json({ error: 'Cannot delete another user\'s post' });

  const postId = data.posts[idx].id;
  data.posts.splice(idx, 1);
  data.comments = data.comments.filter(c => c.postId !== postId);
  data.likes = data.likes.filter(l => l.postId !== postId);
  db.persist();

  res.status(204).send();
});

// POST /api/posts/:id/like
router.post('/:id/like', requireAuth, (req, res) => {
  const data = db.get();
  const post = data.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const already = data.likes.find(l => l.postId === post.id && l.userId === req.userId);
  if (already) return res.status(409).json({ error: 'Already liked' });

  data.likes.push({ id: uuidv4(), postId: post.id, userId: req.userId, createdAt: new Date().toISOString() });
  db.persist();

  res.status(201).json({ liked: true, likeCount: data.likes.filter(l => l.postId === post.id).length });
});

// DELETE /api/posts/:id/like
router.delete('/:id/like', requireAuth, (req, res) => {
  const data = db.get();
  const idx = data.likes.findIndex(l => l.postId === req.params.id && l.userId === req.userId);
  if (idx === -1) return res.status(404).json({ error: 'Not liked yet' });

  data.likes.splice(idx, 1);
  db.persist();

  res.json({ liked: false, likeCount: data.likes.filter(l => l.postId === req.params.id).length });
});

// GET /api/posts/:id/comments
router.get('/:id/comments', (req, res) => {
  const data = db.get();
  const comments = data.comments
    .filter(c => c.postId === req.params.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(c => {
      const author = data.users.find(u => u.id === c.userId);
      return { ...c, author: author ? { id: author.id, username: author.username, avatarUrl: author.avatarUrl } : null };
    });
  res.json(comments);
});

// POST /api/posts/:id/comments
router.post('/:id/comments', requireAuth, (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Comment content is required' });

  const data = db.get();
  const post = data.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const comment = {
    id: uuidv4(),
    postId: post.id,
    userId: req.userId,
    content: content.trim(),
    createdAt: new Date().toISOString()
  };
  data.comments.push(comment);
  db.persist();

  const author = data.users.find(u => u.id === req.userId);
  res.status(201).json({ ...comment, author: { id: author.id, username: author.username, avatarUrl: author.avatarUrl } });
});

module.exports = router;
