const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const multer = require('multer');
const { getDb } = require('../database');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const config = require('../config');

const router = express.Router();

// Get all documents for a customer
router.get('/api/customers/:customerId/documents', requireAuth, (req, res) => {
  const db = getDb();
  const customerId = req.params.customerId;

  db.all(
    'SELECT * FROM documents WHERE customer_id = ? ORDER BY uploaded_at DESC',
    [customerId],
    (err, documents) => {
      if (err) {
        console.error('Error fetching documents:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(documents);
    }
  );
});

// Upload document
router.post('/api/customers/:customerId/documents', requireAuth, (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
        }
        return res.status(400).json({ error: err.message });
      }
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const db = getDb();
  const customerId = req.params.customerId;
  const filePath = req.file.path;
  const fileName = req.file.originalname;
  const fileSize = req.file.size;

  // Verify customer exists
  db.get('SELECT id FROM customers WHERE id = ?', [customerId], (err, customer) => {
    if (err) {
      // Clean up uploaded file
      fs.remove(filePath).catch(console.error);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!customer) {
      // Clean up uploaded file
      fs.remove(filePath).catch(console.error);
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Save document metadata
    db.run(
      'INSERT INTO documents (customer_id, file_name, file_path, file_size) VALUES (?, ?, ?, ?)',
      [customerId, fileName, filePath, fileSize],
      function(err) {
        if (err) {
          console.error('Error saving document:', err);
          // Clean up uploaded file
          fs.remove(filePath).catch(console.error);
          return res.status(500).json({ error: 'Database error' });
        }

        res.status(201).json({
          id: this.lastID,
          message: 'Document uploaded successfully'
        });
      }
    );
  });
});

// Download document
router.get('/api/documents/:id/download', requireAuth, (req, res) => {
  const db = getDb();
  const documentId = req.params.id;

  db.get('SELECT * FROM documents WHERE id = ?', [documentId], (err, document) => {
    if (err) {
      console.error('Error fetching document:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const filePath = document.file_path;
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.download(filePath, document.file_name, (err) => {
      if (err) {
        console.error('Error downloading file:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Error downloading file' });
        }
      }
    });
  });
});

// Delete document
router.delete('/api/documents/:id', requireAuth, async (req, res) => {
  const db = getDb();
  const documentId = req.params.id;

  // Get document info first
  db.get('SELECT * FROM documents WHERE id = ?', [documentId], async (err, document) => {
    if (err) {
      console.error('Error fetching document:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const filePath = document.file_path;

    // Delete from database
    db.run('DELETE FROM documents WHERE id = ?', [documentId], async function(err) {
      if (err) {
        console.error('Error deleting document:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      // Delete file from disk
      try {
        if (await fs.pathExists(filePath)) {
          await fs.remove(filePath);
        }
      } catch (fileErr) {
        console.error('Error deleting file:', fileErr);
        // Continue even if file deletion fails
      }

      res.json({ message: 'Document deleted successfully' });
    });
  });
});

module.exports = router;
