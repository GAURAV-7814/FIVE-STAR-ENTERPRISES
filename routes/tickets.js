const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get all tickets
router.get('/api/tickets', requireAuth, (req, res) => {
  const db = getDb();
  const { customer_id, status } = req.query;

  let query = `
    SELECT t.*, c.full_name as customer_name
    FROM tickets t
    LEFT JOIN customers c ON t.customer_id = c.id
  `;
  const params = [];

  if (customer_id) {
    query += ' WHERE t.customer_id = ?';
    params.push(customer_id);
  }

  if (status) {
    query += customer_id ? ' AND t.status = ?' : ' WHERE t.status = ?';
    params.push(status);
  }

  query += ' ORDER BY t.created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error fetching tickets:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Get single ticket
router.get('/api/tickets/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { id } = req.params;

  db.get(`
    SELECT t.*, c.full_name as customer_name
    FROM tickets t
    LEFT JOIN customers c ON t.customer_id = c.id
    WHERE t.id = ?
  `, [id], (err, row) => {
    if (err) {
      console.error('Error fetching ticket:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (!row) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(row);
  });
});

// Create ticket
router.post('/api/tickets', requireAuth, (req, res) => {
  const db = getDb();
  const { title, customer_id, description, purchase_amount, purchase_payment_status,
    sale_amount, sale_payment_status, airline_name, pnr_no, booking_date, travel_date, from_city, to_city, via_city, passengers } = req.body;

  if (!title || !customer_id) {
    return res.status(400).json({ error: 'Title and customer_id are required' });
  }

  // Verify customer exists
  db.get('SELECT id FROM customers WHERE id = ?', [customer_id], (err, customer) => {
    if (err) {
      console.error('Error verifying customer:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Determine status from travel_date (default open)
    const today = new Date();
    today.setHours(0,0,0,0);
    const todayDateStr = today.toISOString().split('T')[0];
    let computedStatus = 'open';
    if (travel_date) {
      computedStatus = (travel_date >= todayDateStr) ? 'open' : 'closed';
    }

    // Track transaction IDs
    let purchaseTransactionId = null;
    let saleTransactionId = null;
    let createTicket = false;
    let transactionCount = 0;
    const totalTransactions = (purchase_amount && purchase_amount > 0 ? 1 : 0) + (sale_amount && sale_amount > 0 ? 1 : 0);

    // Helper function to create ticket after all transactions
    const tryCreateTicket = () => {
      transactionCount++;
      if (transactionCount === totalTransactions) {
        createTicket = true;
      }
      if (createTicket || totalTransactions === 0) {
        insertTicket();
      }
    };

    // Create purchase transaction if purchase_amount provided
    if (purchase_amount && purchase_amount > 0) {
      db.run(`
        INSERT INTO transactions (customer_id, amount, type, payment_status, payment_mode, date, remarks)
        VALUES (?, ?, 'purchase', ?, 'ticket_purchase', ?, ?)
      `, [customer_id, purchase_amount, purchase_payment_status || 'pending', todayDateStr, 'Ticket Purchase'], function(errTrans) {
        if (errTrans) {
          console.error('Error creating purchase transaction:', errTrans);
          return res.status(500).json({ error: 'Failed to create purchase transaction' });
        }
        purchaseTransactionId = this.lastID;
        tryCreateTicket();
      });
    }

    // Create sale transaction if sale_amount provided
    if (sale_amount && sale_amount > 0) {
      db.run(`
        INSERT INTO transactions (customer_id, amount, type, payment_status, payment_mode, date, remarks)
        VALUES (?, ?, 'sale', ?, 'ticket_sale', ?, ?)
      `, [customer_id, sale_amount, sale_payment_status || 'pending', todayDateStr, 'Ticket Sale'], function(errTrans) {
        if (errTrans) {
          console.error('Error creating sale transaction:', errTrans);
          return res.status(500).json({ error: 'Failed to create sale transaction' });
        }
        saleTransactionId = this.lastID;
        tryCreateTicket();
      });
    }

    // Insert ticket function
    const insertTicket = () => {
      db.run(`
        INSERT INTO tickets (title, customer_id, description, status, purchase_amount, sale_amount, purchase_payment_status, sale_payment_status, purchase_transaction_id, sale_transaction_id, airline_name, pnr_no, booking_date, travel_date, from_city, to_city, via_city, passengers)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [title, customer_id, description || '', computedStatus, purchase_amount || 0, sale_amount || 0, purchase_payment_status || 'pending', sale_payment_status || 'pending', purchaseTransactionId, saleTransactionId, airline_name || null, pnr_no || null, booking_date || null, travel_date || null, from_city || null, to_city || null, via_city || null, passengers ? JSON.stringify(passengers) : null], function(errTicket) {
        if (errTicket) {
          console.error('Error creating ticket:', errTicket);
          // Delete transactions if ticket creation fails
          if (purchaseTransactionId) {
            db.run('DELETE FROM transactions WHERE id = ?', [purchaseTransactionId]);
          }
          if (saleTransactionId) {
            db.run('DELETE FROM transactions WHERE id = ?', [saleTransactionId]);
          }
          return res.status(500).json({ error: 'Failed to create ticket' });
        }

        res.status(201).json({ 
          id: this.lastID,
          purchase_transaction_id: purchaseTransactionId,
          sale_transaction_id: saleTransactionId,
          message: 'Ticket and transactions created successfully'
        });
      });
    };

    // If no amounts provided, create ticket immediately
    if (totalTransactions === 0) {
      insertTicket();
    }
  });
});

// Update ticket
router.put('/api/tickets/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { id } = req.params;
  const { title, customer_id, description, purchase_amount, purchase_payment_status, sale_amount, sale_payment_status, airline_name, pnr_no, booking_date, travel_date, from_city, to_city, via_city, passengers } = req.body;

  if (!title || !customer_id) {
    return res.status(400).json({ error: 'Title and customer_id are required' });
  }

  // Get current ticket to check if transactions need updating
  db.get('SELECT * FROM tickets WHERE id = ?', [id], (err, ticket) => {
    if (err) {
      console.error('Error fetching ticket:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    // Determine effective travel_date to compute status
    const today = new Date();
    today.setHours(0,0,0,0);
    const todayDateStr = today.toISOString().split('T')[0];
    const effectiveTravel = travel_date || ticket.travel_date;
    let computedStatus = 'open';
    if (effectiveTravel) {
      computedStatus = (effectiveTravel >= todayDateStr) ? 'open' : 'closed';
    }

    // Update purchase transaction
    let purchaseTransactionId = ticket.purchase_transaction_id;
    let saleTransactionId = ticket.sale_transaction_id;
    let updateCount = 0;
    let totalUpdates = 2;

    // Define updateTicketData first (before it's used in tryUpdateTicket)
    const updateTicketData = () => {
      db.run(`
        UPDATE tickets
        SET title = ?, customer_id = ?, description = ?, status = ?, purchase_amount = ?, sale_amount = ?, purchase_payment_status = ?, sale_payment_status = ?, purchase_transaction_id = ?, sale_transaction_id = ?, airline_name = ?, pnr_no = ?, booking_date = ?, travel_date = ?, from_city = ?, to_city = ?, via_city = ?, passengers = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [title, customer_id, description || '', computedStatus, purchase_amount || 0, sale_amount || 0, purchase_payment_status || ticket.purchase_payment_status || 'pending', sale_payment_status || ticket.sale_payment_status || 'pending', purchaseTransactionId, saleTransactionId, airline_name || ticket.airline_name, pnr_no || ticket.pnr_no, booking_date || ticket.booking_date, travel_date || ticket.travel_date, from_city || ticket.from_city, to_city || ticket.to_city, via_city || ticket.via_city, passengers ? JSON.stringify(passengers) : ticket.passengers, id], function(err) {
        if (err) {
          console.error('Error updating ticket:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Ticket not found' });
        }
        res.json({ message: 'Ticket and transactions updated successfully' });
      });
    };

    const tryUpdateTicket = () => {
      updateCount++;
      if (updateCount === totalUpdates) {
        updateTicketData();
      }
    };

    // Handle purchase transaction
    if (purchase_amount && purchase_amount > 0) {
      if (purchaseTransactionId && purchase_amount !== ticket.purchase_amount) {
        // Update existing purchase transaction
        db.run(
          'UPDATE transactions SET amount = ?, payment_status = ? WHERE id = ?',
          [purchase_amount, purchase_payment_status || ticket.purchase_payment_status || 'pending', purchaseTransactionId],
          () => tryUpdateTicket()
        );
      } else if (!purchaseTransactionId) {
        // Create new purchase transaction
        db.run(`
          INSERT INTO transactions (customer_id, amount, type, payment_status, payment_mode, date, remarks)
          VALUES (?, ?, 'purchase', ?, 'ticket_purchase', ?, ?)
        `, [customer_id, purchase_amount, purchase_payment_status || 'pending', todayDateStr, 'Ticket Purchase'], function(errTrans) {
          if (!errTrans) {
            purchaseTransactionId = this.lastID;
          }
          tryUpdateTicket();
        });
      } else if (purchase_payment_status !== ticket.purchase_payment_status) {
        // Update only payment status if amount is same but status changed
        db.run(
          'UPDATE transactions SET payment_status = ? WHERE id = ?',
          [purchase_payment_status, purchaseTransactionId],
          () => tryUpdateTicket()
        );
      } else {
        tryUpdateTicket();
      }
    } else if (!purchase_amount && purchaseTransactionId) {
      // Delete purchase transaction if amount is 0 or null
      db.run('DELETE FROM transactions WHERE id = ?', [purchaseTransactionId], () => {
        purchaseTransactionId = null;
        tryUpdateTicket();
      });
    } else if (purchase_payment_status !== ticket.purchase_payment_status && purchaseTransactionId) {
      // Update only payment status if no amount change but status changed
      db.run(
        'UPDATE transactions SET payment_status = ? WHERE id = ?',
        [purchase_payment_status, purchaseTransactionId],
        () => tryUpdateTicket()
      );
    } else {
      tryUpdateTicket();
    }

    // Handle sale transaction
    if (sale_amount && sale_amount > 0) {
      if (saleTransactionId && sale_amount !== ticket.sale_amount) {
        // Update existing sale transaction
        db.run(
          'UPDATE transactions SET amount = ?, payment_status = ? WHERE id = ?',
          [sale_amount, sale_payment_status || ticket.sale_payment_status || 'pending', saleTransactionId],
          () => tryUpdateTicket()
        );
      } else if (!saleTransactionId) {
        // Create new sale transaction
        db.run(`
          INSERT INTO transactions (customer_id, amount, type, payment_status, payment_mode, date, remarks)
          VALUES (?, ?, 'sale', ?, 'ticket_sale', ?, ?)
        `, [customer_id, sale_amount, sale_payment_status || 'pending', todayDateStr, 'Ticket Sale'], function(errTrans) {
          if (!errTrans) {
            saleTransactionId = this.lastID;
          }
          tryUpdateTicket();
        });
      } else if (sale_payment_status !== ticket.sale_payment_status) {
        // Update only payment status if amount is same but status changed
        db.run(
          'UPDATE transactions SET payment_status = ? WHERE id = ?',
          [sale_payment_status, saleTransactionId],
          () => tryUpdateTicket()
        );
      } else {
        tryUpdateTicket();
      }
    } else if (!sale_amount && saleTransactionId) {
      // Delete sale transaction if amount is 0 or null
      db.run('DELETE FROM transactions WHERE id = ?', [saleTransactionId], () => {
        saleTransactionId = null;
        tryUpdateTicket();
      });
    } else if (sale_payment_status !== ticket.sale_payment_status && saleTransactionId) {
      // Update only payment status if no amount change but status changed
      db.run(
        'UPDATE transactions SET payment_status = ? WHERE id = ?',
        [sale_payment_status, saleTransactionId],
        () => tryUpdateTicket()
      );
    } else {
      tryUpdateTicket();
    }
  });
});

// Delete ticket (also delete linked purchase and sale transactions if any)
router.delete('/api/tickets/:id', requireAuth, (req, res) => {
  const db = getDb();
  const { id } = req.params;

  db.get('SELECT purchase_transaction_id, sale_transaction_id FROM tickets WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error('Error fetching ticket for delete:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!row) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const purchaseTransId = row.purchase_transaction_id;
    const saleTransId = row.sale_transaction_id;

    // Delete ticket first
    db.run('DELETE FROM tickets WHERE id = ?', [id], function(errDel) {
      if (errDel) {
        console.error('Error deleting ticket:', errDel);
        return res.status(500).json({ error: 'Database error' });
      }

      let transactionsDeletionPending = 0;
      if (purchaseTransId) transactionsDeletionPending++;
      if (saleTransId) transactionsDeletionPending++;

      if (transactionsDeletionPending === 0) {
        return res.json({ message: 'Ticket deleted successfully' });
      }

      // Delete purchase transaction if it exists
      if (purchaseTransId) {
        db.run('DELETE FROM transactions WHERE id = ?', [purchaseTransId], function(errTrans) {
          if (errTrans) console.error('Error deleting purchase transaction:', errTrans);
          transactionsDeletionPending--;
          if (transactionsDeletionPending === 0) {
            return res.json({ message: 'Ticket and linked transactions deleted' });
          }
        });
      }

      // Delete sale transaction if it exists
      if (saleTransId) {
        db.run('DELETE FROM transactions WHERE id = ?', [saleTransId], function(errTrans) {
          if (errTrans) console.error('Error deleting sale transaction:', errTrans);
          transactionsDeletionPending--;
          if (transactionsDeletionPending === 0) {
            return res.json({ message: 'Ticket and linked transactions deleted' });
          }
        });
      }
    });
  });
});

// Serve tickets page
router.get('/tickets', requireAuth, (req, res) => {
  res.sendFile('tickets.html', { root: './public' });
});

module.exports = router;