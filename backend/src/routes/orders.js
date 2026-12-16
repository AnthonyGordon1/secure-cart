// orders.js
// Returns order history for the authenticated user.

const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { verifyToken } = require('../middleware/verifyToken');

// GET /api/orders/:userId — returns all orders for a user
// PATCHED (Story 8) — only the owner or an admin may list these orders.
// A refusal returns the same 404 as a missing record, so it leaks nothing.
router.get('/:userId', verifyToken, (req, res) => {
  try {
    if (req.user.role !== 'admin' && Number(req.params.userId) !== req.user.id) {
      return res.status(404).json({ error: 'Not found' });
    }

    const orders = db.prepare(`
      SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC
    `).all(req.params.userId);

    // Parse items JSON string back to array for each order
    const parsed = orders.map(order => ({
      ...order,
      items: JSON.parse(order.items)
    }));

    res.json(parsed);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET /api/orders/order/:id — returns a single order by ID
// PATCHED (Story 8) — only the owner or an admin may read the order.
// Missing and not-yours both return the same 404, so order IDs can't be probed.
router.get('/order/:id', verifyToken, (req, res) => {
  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);

    if (!order || (req.user.role !== 'admin' && order.user_id !== req.user.id)) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json({ ...order, items: JSON.parse(order.items) });
  } catch (err) {
    console.error('Error fetching order:', err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

module.exports = router;