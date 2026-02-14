const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get dashboard statistics
router.get('/api/dashboard', requireAuth, (req, res) => {
  const db = getDb();
  
  const stats = {};

  // Total customers
  db.get('SELECT COUNT(*) as count FROM customers', (err, result) => {
    if (err) {
      console.error('Error fetching customer count:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    stats.totalCustomers = result.count;

    // Total revenue (completed sales - completed purchases)
    db.get(`SELECT 
      COALESCE(SUM(CASE WHEN type = 'sale' AND payment_status = 'completed' THEN amount ELSE 0 END), 0) as completed_sales,
      COALESCE(SUM(CASE WHEN type = 'purchase' AND payment_status = 'completed' THEN amount ELSE 0 END), 0) as completed_purchases
    FROM transactions`, (err, result) => {
      if (err) {
        console.error('Error fetching revenue:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      stats.totalRevenue = result.completed_sales - result.completed_purchases;

      // Total pending (separate purchase and sale pending amounts)
      db.get(`SELECT 
        COALESCE(SUM(CASE WHEN type = 'purchase' AND payment_status = 'pending' THEN amount ELSE 0 END), 0) as pending_purchase,
        COALESCE(SUM(CASE WHEN type = 'sale' AND payment_status = 'pending' THEN amount ELSE 0 END), 0) as pending_sale
      FROM transactions`, (err, result) => {
        if (err) {
          console.error('Error calculating pending:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        
        stats.totalPending = {
          purchase: result.pending_purchase,
          sale: result.pending_sale,
          total: result.pending_purchase + result.pending_sale
        };

          // Today's payments (completed sales - completed purchases for today)
          const today = new Date().toISOString().split('T')[0];
          db.get(
            `SELECT 
              COALESCE(SUM(CASE WHEN type = 'sale' AND payment_status = 'completed' AND date = ? THEN amount ELSE 0 END), 0) as today_completed_sales,
              COALESCE(SUM(CASE WHEN type = 'purchase' AND payment_status = 'completed' AND date = ? THEN amount ELSE 0 END), 0) as today_completed_purchases
            FROM transactions`,
            [today, today],
            (err, result) => {
              if (err) {
                console.error('Error fetching today payments:', err);
                return res.status(500).json({ error: 'Database error' });
              }
              stats.todayPayments = result.today_completed_sales - result.today_completed_purchases;

              res.json(stats);
            }
          );
        }
      );
    });
  });
});

// Get future passengers (travel date in the future)
router.get('/api/dashboard/future-passengers', requireAuth, (req, res) => {
  const db = getDb();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayDateStr = today.toISOString().split('T')[0];

  db.all(
    `SELECT 
      tickets.id as ticket_id,
      tickets.title as ticket_title,
      tickets.travel_date,
      tickets.passengers,
      tickets.customer_id,
      customers.full_name as customer_name
    FROM tickets
    JOIN customers ON tickets.customer_id = customers.id
    WHERE tickets.travel_date IS NOT NULL AND tickets.travel_date > ?
    ORDER BY tickets.travel_date ASC`,
    [todayDateStr],
    (err, tickets) => {
      if (err) {
        console.error('Error fetching future passengers:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      // Flatten passengers from all tickets
      const futurePassengers = [];
      (tickets || []).forEach(ticket => {
        try {
          const passengers = ticket.passengers ? JSON.parse(ticket.passengers) : [];
          passengers.forEach(passenger => {
            futurePassengers.push({
              name: passenger.name,
              type: passenger.type || 'Adult',
              travelDate: ticket.travel_date,
              ticketTitle: ticket.ticket_title,
              customerName: ticket.customer_name,
              ticketId: ticket.ticket_id,
              customerId: ticket.customer_id
            });
          });
        } catch (e) {
          console.error('Error parsing passengers for ticket:', ticket.ticket_id, e);
        }
      });

      res.json(futurePassengers);
    }
  );
});

// Get pending purchase customers
router.get('/api/dashboard/pending-purchases', requireAuth, (req, res) => {
  const db = getDb();

  db.all(
    `SELECT 
      t.id,
      t.amount,
      t.date,
      t.remarks,
      t.payment_mode,
      c.full_name as customer_name,
      c.phone,
      c.email
    FROM transactions t
    JOIN customers c ON t.customer_id = c.id
    WHERE t.type = 'purchase' AND t.payment_status = 'pending'
    ORDER BY t.date DESC`,
    [],
    (err, transactions) => {
      if (err) {
        console.error('Error fetching pending purchases:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(transactions || []);
    }
  );
});

// Get pending sale customers
router.get('/api/dashboard/pending-sales', requireAuth, (req, res) => {
  const db = getDb();

  db.all(
    `SELECT 
      t.id,
      t.amount,
      t.date,
      t.remarks,
      t.payment_mode,
      c.full_name as customer_name,
      c.phone,
      c.email
    FROM transactions t
    JOIN customers c ON t.customer_id = c.id
    WHERE t.type = 'sale' AND t.payment_status = 'pending'
    ORDER BY t.date DESC`,
    [],
    (err, transactions) => {
      if (err) {
        console.error('Error fetching pending sales:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(transactions || []);
    }
  );
});

module.exports = router;
