const express = require('express');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Export all data as JSON (kept for backward compatibility)
router.get('/api/export/all', requireAuth, (req, res) => {
  const db = getDb();
  const result = {};

  db.serialize(() => {
    db.all('SELECT * FROM customers', [], (err, customers) => {
      if (err) return res.status(500).json({ error: 'Failed to export customers' });
      result.customers = customers || [];

      db.all('SELECT * FROM tickets', [], (err2, tickets) => {
        if (err2) return res.status(500).json({ error: 'Failed to export tickets' });
        result.tickets = tickets || [];

        db.all('SELECT * FROM transactions', [], (err3, transactions) => {
          if (err3) return res.status(500).json({ error: 'Failed to export transactions' });
          result.transactions = transactions || [];

          db.all('SELECT * FROM documents', [], (err4, documents) => {
            if (err4) return res.status(500).json({ error: 'Failed to export documents' });
            result.documents = documents || [];
            res.json(result);
          });
        });
      });
    });
  });
});

// Export all data as ZIP containing CSVs: customers.csv, tickets.csv, transactions.csv, documents.csv
router.get('/api/export/all-csv', requireAuth, async (req, res) => {
  // lazy require to avoid crashing if archiver not installed
  let archiver;
  try {
    archiver = require('archiver');
  } catch (e) {
    return res.status(500).json({ error: 'Server missing dependency: archiver. Run "npm install archiver"' });
  }

  // Helper to format dates for CSV (human-readable, avoids Excel ### issues)
  const formatDate = (val) => {
    if (!val) return '';
    try {
      const d = new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleString();
    } catch (e) { return String(val); }
  };

  const db = getDb();
  db.serialize(() => {
    db.all('SELECT * FROM customers', [], (err, customers) => {
      if (err) return res.status(500).json({ error: 'Failed to read customers' });

      db.all('SELECT * FROM tickets', [], (err2, tickets) => {
        if (err2) return res.status(500).json({ error: 'Failed to read tickets' });

        db.all('SELECT * FROM transactions', [], (err3, transactions) => {
          if (err3) return res.status(500).json({ error: 'Failed to read transactions' });

          db.all('SELECT * FROM documents', [], (err4, documents) => {
            if (err4) return res.status(500).json({ error: 'Failed to read documents' });

            // Build CSV strings
            const toCSV = (rows) => {
              return rows.map(r => r.map(cell => {
                if (cell === null || cell === undefined) return '';
                const s = String(cell).replace(/"/g, '""');
                return '"' + s + '"';
              }).join(',')).join('\n');
            };

            const custHeader = ['id','full_name','phone','email','passport_no','notes','created_at'];
            const custRows = (customers||[]).map(c => [c.id, c.full_name, c.phone||'', c.email||'', c.passport_no||'', c.notes||'', formatDate(c.created_at)]);
            const custCSV = custHeader.join(',') + '\n' + toCSV(custRows);

            const ticketHeader = ['id','title','customer_id','description','purchase_amount','sale_amount','transaction_id','status','airline_name','pnr_no','booking_date','travel_date','from_city','to_city','via_city','passengers','created_at','updated_at'];
            const ticketRows = (tickets||[]).map(t => [t.id, t.title, t.customer_id, t.description||'', t.purchase_amount||0, t.sale_amount||0, t.transaction_id||'', t.status||'', t.airline_name||'', t.pnr_no||'', formatDate(t.booking_date), formatDate(t.travel_date), t.from_city||'', t.to_city||'', t.via_city||'', t.passengers||'', formatDate(t.created_at), formatDate(t.updated_at)]);
            const ticketCSV = ticketHeader.join(',') + '\n' + toCSV(ticketRows);

            const transHeader = ['id','customer_id','amount','type','payment_mode','date','remarks','created_at'];
            const transRows = (transactions||[]).map(tr => [tr.id, tr.customer_id, tr.amount, tr.type, tr.payment_mode, formatDate(tr.date), tr.remarks||'', formatDate(tr.created_at)]);
            const transCSV = transHeader.join(',') + '\n' + toCSV(transRows);

            const docHeader = ['id','customer_id','file_name','file_path','file_size','uploaded_at'];
            const docRows = (documents||[]).map(d => [d.id, d.customer_id, d.file_name, d.file_path, d.file_size||'', formatDate(d.uploaded_at)]);
            const docCSV = docHeader.join(',') + '\n' + toCSV(docRows);

            // Stream ZIP
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', 'attachment; filename="export_all_csvs.zip"');

            const archive = archiver('zip', { zlib: { level: 9 } });
            archive.on('error', (err) => res.status(500).send({ error: err.message }));
            archive.pipe(res);
            archive.append(custCSV, { name: 'customers.csv' });
            archive.append(ticketCSV, { name: 'tickets.csv' });
            archive.append(transCSV, { name: 'transactions.csv' });
            archive.append(docCSV, { name: 'documents.csv' });
            archive.finalize();
          });
        });
      });
    });
  });
});

module.exports = router;
