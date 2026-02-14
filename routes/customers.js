const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get all customers with optional search
router.get('/api/customers', requireAuth, (req, res) => {
  const db = getDb();
  const search = req.query.search || '';

  let query = 'SELECT * FROM customers';
  let params = [];

  if (search) {
    query += ' WHERE full_name LIKE ? OR phone LIKE ? OR email LIKE ?';
    const searchTerm = `%${search}%`;
    params = [searchTerm, searchTerm, searchTerm];
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, customers) => {
    if (err) {
      console.error('Error fetching customers:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(customers);
  });
});

// Get single customer
router.get('/api/customers/:id', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.id;

  db.get('SELECT * FROM customers WHERE id = ?', [customerId], (err, customer) => {
    if (err) {
      console.error('Error fetching customer:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json(customer);
  });
});

// Create customer
router.post('/api/customers', requireAuth, (req, res) => {
  const db = getDb();
  const { full_name, phone, email, passport_no, notes } = req.body;

  if (!full_name) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  db.run(
    'INSERT INTO customers (full_name, phone, email, passport_no, notes) VALUES (?, ?, ?, ?, ?)',
    [full_name, phone || null, email || null, passport_no || null, notes || null],
    function(err) {
      if (err) {
        console.error('Error creating customer:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      res.status(201).json({
        id: this.lastID,
        message: 'Customer created successfully'
      });
    }
  );
});

// Update customer
router.put('/api/customers/:id', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.id;
  const { full_name, phone, email, passport_no, notes } = req.body;

  if (!full_name) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  db.run(
    'UPDATE customers SET full_name = ?, phone = ?, email = ?, passport_no = ?, notes = ? WHERE id = ?',
    [full_name, phone || null, email || null, passport_no || null, notes || null, customerId],
    function(err) {
      if (err) {
        console.error('Error updating customer:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      res.json({ message: 'Customer updated successfully' });
    }
  );
});

// Delete customer
router.delete('/api/customers/:id', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.id;

  db.run('DELETE FROM customers WHERE id = ?', [customerId], function(err) {
    if (err) {
      console.error('Error deleting customer:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({ message: 'Customer deleted successfully' });
  });
});

module.exports = router;
