const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');
const { syncPaymentStatus } = require('../utils/syncPaymentStatus');

const router = express.Router();

// Get all transactions for history
router.get('/api/transactions', requireAuth, (req, res) => {
  const db = getDb();

  const query = `
    SELECT t.*, c.full_name as customer_name,
      COALESCE(tp.purchase_payment_status, ts.sale_payment_status, t.payment_status) as effective_payment_status
    FROM transactions t
    LEFT JOIN customers c ON t.customer_id = c.id
    LEFT JOIN tickets tp ON tp.purchase_transaction_id = t.id
    LEFT JOIN tickets ts ON ts.sale_transaction_id = t.id
    ORDER BY t.created_at DESC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Error fetching transactions:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Sync payment status between tickets and transactions
router.post('/api/sync-payment-status', requireAuth, async (req, res) => {
  try {
    const result = await syncPaymentStatus();
    res.json(result);
  } catch (error) {
    console.error('Error syncing payment status:', error);
    res.status(500).json({ error: 'Failed to sync payment status' });
  }
});

// Serve transaction history page
router.get('/transaction-history', requireAuth, (req, res) => {
  res.sendFile('transaction-history.html', { root: './public' });
});

module.exports = router;