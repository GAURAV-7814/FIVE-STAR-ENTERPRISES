const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get all transactions for a customer
router.get('/api/customers/:customerId/transactions', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.customerId;

  db.all(
    `SELECT 
      t.*,
      c.full_name as customer_name,
      COALESCE(tp.purchase_payment_status, ts.sale_payment_status, t.payment_status) as effective_payment_status
    FROM transactions t
    LEFT JOIN customers c ON t.customer_id = c.id
    LEFT JOIN tickets tp ON tp.purchase_transaction_id = t.id
    LEFT JOIN tickets ts ON ts.sale_transaction_id = t.id
    WHERE t.customer_id = ? 
    ORDER BY t.created_at DESC`,
    [customerId],
    (err, transactions) => {
      if (err) {
        console.error('Error fetching transactions:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(transactions);
    }
  );
});

// Get customer balance summary
router.get('/api/customers/:customerId/balance', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.customerId;

  db.all(
    `SELECT 
      SUM(CASE WHEN type = 'sale' THEN amount ELSE 0 END) as total_sale,
      SUM(CASE WHEN type = 'purchase' THEN amount ELSE 0 END) as total_purchase
    FROM transactions 
    WHERE customer_id = ?`,
    [customerId],
    (err, result) => {
      if (err) {
        console.error('Error calculating balance:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      const totalSale = result[0]?.total_sale || 0;
      const totalPurchase = result[0]?.total_purchase || 0;
      const balance = totalSale - totalPurchase;

      res.json({
        total_sale: totalSale,
        total_purchase: totalPurchase,
        balance: balance
      });
    }
  );
});

// Create transaction
router.post('/api/customers/:customerId/transactions', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.customerId;
  const { amount, type, payment_mode, date, remarks, payment_status } = req.body;

  // Validation
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Valid amount is required' });
  }

  if (!type || !['sale', 'purchase'].includes(type)) {
    return res.status(400).json({ error: 'Type must be sale or purchase' });
  }

  if (!payment_mode) {
    return res.status(400).json({ error: 'Payment mode is required' });
  }

  if (!date) {
    return res.status(400).json({ error: 'Date is required' });
  }

  // validate payment_status
  const allowedStatus = ['pending', 'completed'];
  const finalPaymentStatus = payment_status && allowedStatus.includes(payment_status) ? payment_status : 'pending';

  // Verify customer exists
  db.get('SELECT id FROM customers WHERE id = ?', [customerId], (err, customer) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    db.run(
      'INSERT INTO transactions (customer_id, amount, type, payment_status, payment_mode, date, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [customerId, amount, type, finalPaymentStatus, payment_mode, date, remarks || null],
      function(err) {
        if (err) {
          console.error('Error creating transaction:', err);
          return res.status(500).json({ error: 'Database error' });
        }

        res.status(201).json({
          id: this.lastID,
          message: 'Transaction created successfully'
        });
      }
    );
  });
});

// Update transaction
router.put('/api/transactions/:id', requireAuth, (req, res) => {
  const db = getDb();
  const transactionId = req.params.id;
  const { amount, type, payment_mode, date, remarks, payment_status } = req.body;

  // Validation
  if (amount !== undefined && amount <= 0) {
    return res.status(400).json({ error: 'Valid amount is required' });
  }

  if (type && !['sale', 'purchase'].includes(type)) {
    return res.status(400).json({ error: 'Type must be sale or purchase' });
  }

  const updates = [];
  const values = [];

  if (amount !== undefined) {
    updates.push('amount = ?');
    values.push(amount);
  }
  if (type) {
    updates.push('type = ?');
    values.push(type);
  }
  if (payment_mode) {
    updates.push('payment_mode = ?');
    values.push(payment_mode);
  }
  if (date) {
    updates.push('date = ?');
    values.push(date);
  }
  if (remarks !== undefined) {
    updates.push('remarks = ?');
    values.push(remarks);
  }

  if (payment_status !== undefined) {
    const allowedStatus = ['pending', 'completed'];
    if (!allowedStatus.includes(payment_status)) return res.status(400).json({ error: 'Invalid payment_status' });
    updates.push('payment_status = ?');
    values.push(payment_status);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  values.push(transactionId);

  db.run(
    `UPDATE transactions SET ${updates.join(', ')} WHERE id = ?`,
    values,
    function(err) {
      if (err) {
        console.error('Error updating transaction:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json({ message: 'Transaction updated successfully' });
    }
  );
});

// Delete transaction
router.delete('/api/transactions/:id', requireAuth, (req, res) => {
  const db = getDb();
  const transactionId = req.params.id;

  db.run('DELETE FROM transactions WHERE id = ?', [transactionId], function(err) {
    if (err) {
      console.error('Error deleting transaction:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    res.json({ message: 'Transaction deleted successfully' });
  });
});

module.exports = router;
