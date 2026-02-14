const express = require('express');
const session = require('express-session');
const path = require('path');
const config = require('./config');
const { initDatabase } = require('./database');
const { createBackup } = require('./utils/backup');
const { requireAuth } = require('./middleware/auth');

// Routes
const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const documentRoutes = require('./routes/documents');
const transactionRoutes = require('./routes/transactions');
const dashboardRoutes = require('./routes/dashboard');
const ticketsRoutes = require('./routes/tickets');
const transactionHistoryRoutes = require('./routes/transaction-history');
const exportRoutes = require('./routes/export');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
  secret: config.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true if using HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Serve static files
app.use(express.static('public'));
app.use(express.static('.'));

// API Routes
app.use('/', authRoutes);
app.use('/', customerRoutes);
app.use('/', documentRoutes);
app.use('/', transactionRoutes);
app.use('/', dashboardRoutes);
app.use('/', ticketsRoutes);
app.use('/', transactionHistoryRoutes);
app.use('/', exportRoutes);

// Protected routes - serve HTML pages
app.get('/', requireAuth, (req, res) => {
  res.sendFile('index.html', { root: './public' });
});

app.get('/customers', requireAuth, (req, res) => {
  res.sendFile('customers.html', { root: './public' });
});

app.get('/customers/:id', requireAuth, (req, res) => {
  res.sendFile('customer-detail.html', { root: './public' });
});

// Initialize database and start server
const startServer = async () => {
  try {
    // Ensure data folder structure
    config.ensureDataFolder();

    // Initialize database
    await initDatabase();

    // Create daily backup
    await createBackup();

    // Start server
    app.listen(config.PORT, () => {
      console.log(`\n========================================`);
      console.log(`Five Star Enterprises Management App`);
      console.log(`========================================`);
      console.log(`Server running on http://localhost:${config.PORT}`);
      console.log(`Data folder: ${config.DATA_FOLDER}`);
      console.log(`Database: ${config.DB_PATH}`);
      console.log(`\nDefault credentials:`);
      console.log(`Username: ${config.DEFAULT_USERNAME}`);
      console.log(`Password: ${config.DEFAULT_PASSWORD}`);
      console.log(`\n========================================\n`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  const { closeDatabase } = require('./database');
  await closeDatabase();
  process.exit(0);
});
