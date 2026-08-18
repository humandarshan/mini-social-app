const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// DELETE /api/comments/:id
router.delete('/:id', requireAuth, (req, res) => {
  const data = db.get();
  const idx = data.comments.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Comment not found' });
  if (data.comments[idx].userId !== req.userId) {
    return res.status(403).json({ error: 'Cannot delete another user\'s comment' });
  }

  data.comments.splice(idx, 1);
  db.persist();
  res.status(204).send();
});

module.exports = router;
