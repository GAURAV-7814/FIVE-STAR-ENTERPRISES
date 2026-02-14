const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');
const config = require('./config');

let db = null;

const initDatabase = () => {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(config.DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      console.log('Connected to SQLite database:', config.DB_PATH);
      createTables().then(resolve).catch(reject);
    });
  });
};

const createTables = async () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`, (err) => {
        if (err) {
          console.error('Error creating users table:', err);
          reject(err);
          return;
        }
      });

      // Customers table
      db.run(`CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        passport_no TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`, (err) => {
        if (err) {
          console.error('Error creating customers table:', err);
          reject(err);
          return;
        }
      });

      // Documents table
      db.run(`CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_size INTEGER,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      )`, (err) => {
        if (err) {
          console.error('Error creating documents table:', err);
          reject(err);
          return;
        }
      });

      // Transactions table
      db.run(`CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('sale', 'purchase')),
        payment_status TEXT DEFAULT 'pending' CHECK(payment_status IN ('pending', 'completed')),
        payment_mode TEXT NOT NULL,
        date DATE NOT NULL,
        remarks TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      )`, (err) => {
        if (err) {
          console.error('Error creating transactions table:', err);
          reject(err);
          return;
        }
      });

      // Tickets table
      db.run(`CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        customer_id INTEGER NOT NULL,
        description TEXT,
        purchase_amount REAL DEFAULT 0,
        sale_amount REAL DEFAULT 0,
        purchase_transaction_id INTEGER,
        sale_transaction_id INTEGER,
        purchase_payment_status TEXT DEFAULT 'pending' CHECK(purchase_payment_status IN ('pending', 'completed')),
        sale_payment_status TEXT DEFAULT 'pending' CHECK(sale_payment_status IN ('pending', 'completed')),
        transaction_id INTEGER,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in-progress', 'closed')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
        FOREIGN KEY (purchase_transaction_id) REFERENCES transactions(id) ON DELETE SET NULL,
        FOREIGN KEY (sale_transaction_id) REFERENCES transactions(id) ON DELETE SET NULL,
        FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
      )`, (err) => {
        if (err) {
          console.error('Error creating tickets table:', err);
          reject(err);
          return;
        }
      });

      // Ensure newer ticket columns exist (for backward compatibility)
      const ensureTicketColumns = () => {
        db.all("PRAGMA table_info('tickets')", (err, cols) => {
          if (err) return console.error('Error reading tickets schema:', err);
          const existing = (cols || []).map(c => c.name);
          const addIfMissing = (colDef, colName) => {
            if (!existing.includes(colName)) {
              db.run(`ALTER TABLE tickets ADD COLUMN ${colDef}`, (err2) => {
                if (err2) console.error(`Error adding column ${colName}:`, err2.message);
                else console.log(`Added ${colName} column to tickets`);
              });
            }
          };

          addIfMissing("airline_name TEXT", 'airline_name');
          addIfMissing("pnr_no TEXT", 'pnr_no');
          addIfMissing("booking_date DATE", 'booking_date');
          addIfMissing("travel_date DATE", 'travel_date');
          addIfMissing("from_city TEXT", 'from_city');
          addIfMissing("to_city TEXT", 'to_city');
          addIfMissing("via_city TEXT", 'via_city');
          addIfMissing("passengers TEXT", 'passengers');
          addIfMissing("purchase_transaction_id INTEGER", 'purchase_transaction_id');
          addIfMissing("sale_transaction_id INTEGER", 'sale_transaction_id');
          addIfMissing("purchase_payment_status TEXT DEFAULT 'pending'", 'purchase_payment_status');
          addIfMissing("sale_payment_status TEXT DEFAULT 'pending'", 'sale_payment_status');
        });
      };

      ensureTicketColumns();

      // Ensure transactions table has payment_status column (for older DBs)
      const ensureTransactionColumns = () => {
        db.all("PRAGMA table_info('transactions')", (err, cols) => {
          if (err) return console.error('Error reading transactions schema:', err);
          const existing = (cols || []).map(c => c.name);
          if (!existing.includes('payment_status')) {
            db.run("ALTER TABLE transactions ADD COLUMN payment_status TEXT DEFAULT 'pending'", (err2) => {
              if (err2) console.error('Error adding column payment_status to transactions:', err2.message);
              else console.log('Added payment_status column to transactions');
            });
          }
        });
      };

      ensureTransactionColumns();

      // Create indexes
      db.run(`CREATE INDEX IF NOT EXISTS idx_customer_id_docs ON documents(customer_id)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_customer_id_trans ON transactions(customer_id)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_trans_date ON transactions(date)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_ticket_customer ON tickets(customer_id)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_ticket_status ON tickets(status)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_ticket_customer ON tickets(customer_id)`, () => {});
      db.run(`CREATE INDEX IF NOT EXISTS idx_ticket_status ON tickets(status)`, () => {});

      // Initialize default admin user if not exists
      db.get('SELECT * FROM users WHERE username = ?', [config.DEFAULT_USERNAME], async (err, row) => {
        if (err) {
          console.error('Error checking default user:', err);
          reject(err);
          return;
        }
        
        if (!row) {
          const passwordHash = await bcrypt.hash(config.DEFAULT_PASSWORD, 10);
          db.run('INSERT INTO users (username, password_hash) VALUES (?, ?)', 
            [config.DEFAULT_USERNAME, passwordHash], (err) => {
              if (err) {
                console.error('Error creating default user:', err);
                reject(err);
                return;
              }
              console.log(`Default admin user created: ${config.DEFAULT_USERNAME}`);
              resolve();
            });
        } else {
          resolve();
        }
      });
    });
  });
};

const getDb = () => {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
};

const closeDatabase = () => {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          reject(err);
        } else {
          console.log('Database connection closed');
          resolve();
        }
      });
    } else {
      resolve();
    }
  });
};

module.exports = {
  initDatabase,
  getDb,
  closeDatabase
};
