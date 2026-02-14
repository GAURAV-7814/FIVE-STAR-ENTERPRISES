# Five Star Enterprises Management Web App

A complete single-user Five Star Enterprises Management System that runs on localhost and stores all data in a Drive-synced folder (Google Drive or OneDrive) for automatic cloud backup.

## Features

- ✅ **Authentication**: Single-user login with password hashing
- ✅ **Customer Management**: Full CRUD operations with search, documents, transactions, and tickets per customer
- ✅ **Document Management**: Upload, download, and delete documents per customer
- ✅ **Transaction & Accounting**: Track payments (credit/debit) with balance calculation
- ✅ **Ticket Management**: Create and manage customer support tickets
- ✅ **Transaction History**: View all transactions with filtering and search
- ✅ **Dashboard**: Statistics overview (customers, revenue, pending amounts) with quick action forms for customers, transactions, documents, and tickets
- ✅ **Automatic Backups**: Daily database backups (keeps last 30)
- ✅ **Drive Sync**: All data stored in a synced folder for cloud backup

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite
- **Frontend**: HTML + Bootstrap 5
- **Authentication**: Express Sessions + bcrypt
- **File Upload**: Multer

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- A Google Drive or OneDrive synced folder

## Installation

1. **Clone or download this project**

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create a `.env` file** (copy from `.env.example`):
   ```bash
   cp .env.example .env
   ```

4. **Configure the data folder path** in `.env`:
   ```
   DATA_FOLDER=C:/Users/YourName/GoogleDrive/travel-app-data
   ```
   Or for OneDrive:
   ```
   DATA_FOLDER=C:/Users/YourName/OneDrive/travel-app-data
   ```
   
   **Important**: The folder path must exist and be synced with Google Drive or OneDrive.

5. **Customize default credentials** (optional):
   ```
   DEFAULT_USERNAME=admin
   DEFAULT_PASSWORD=admin123
   ```
   Change these after first login for security.

6. **Set a session secret** (recommended):
   ```
   SESSION_SECRET=your-random-secret-key-here
   ```

## Running the Application

1. **Start the server:**
   ```bash
   npm start
   ```
   
   Or for development with auto-reload:
   ```bash
   npm run dev
   ```

2. **Open your browser:**
   ```
   http://localhost:3000
   ```

3. **Login with default credentials:**
   - Username: `admin` (or as set in `.env`)
   - Password: `admin123` (or as set in `.env`)

## Project Structure

```
five-star-enterprises-management/
├── server.js                 # Main Express server
├── config.js                 # Configuration and data folder setup
├── database.js               # SQLite database initialization
├── package.json              # Dependencies
├── .env                      # Environment variables (create from .env.example)
├── .gitignore
├── README.md
│
├── routes/                   # API routes
│   ├── auth.js              # Authentication routes
│   ├── customers.js         # Customer CRUD
│   ├── documents.js         # Document upload/download
│   ├── transactions.js      # Transaction management
│   ├── tickets.js           # Ticket management
│   ├── transaction-history.js # Transaction history
│   └── dashboard.js         # Dashboard statistics
│
├── middleware/              # Express middleware
│   ├── auth.js              # Authentication middleware
│   └── upload.js            # File upload configuration
│
├── utils/                   # Utility functions
│   └── backup.js            # Database backup system
│
└── public/                  # Frontend files
    ├── index.html           # Dashboard with quick action forms (customers, transactions, documents, tickets)
    ├── login.html           # Login page
    ├── customers.html       # Customer list
    ├── customer-detail.html # Customer details (with documents, transactions, tickets)
    ├── tickets.html         # Ticket management
    └── transaction-history.html # Transaction history
    ├── tickets.html         # Ticket management
    └── transaction-history.html # Transaction history
```

## Data Storage

All data is stored in the configured Drive-synced folder:

```
travel-app-data/
├── db.sqlite                # SQLite database
├── uploads/                 # Uploaded documents
│   └── customer_<id>/      # Customer-specific folders
└── backups/                 # Daily database backups
    └── db_YYYYMMDD.sqlite  # Backup files
```

## Database Schema

### Users
- `id`, `username`, `password_hash`, `created_at`

### Customers
- `id`, `full_name`, `phone`, `email`, `passport_no`, `notes`, `created_at`

### Documents
- `id`, `customer_id`, `file_name`, `file_path`, `file_size`, `uploaded_at`

### Transactions
- `id`, `customer_id`, `amount`, `type` (credit/debit), `payment_mode`, `date`, `remarks`, `created_at`

### Tickets
- `id`, `title`, `customer_id`, `description`, `status` (open/in-progress/closed), `created_at`, `updated_at`

## API Endpoints

### Authentication
- `GET /login` - Login page
- `POST /api/login` - Login
- `POST /api/logout` - Logout
- `GET /api/auth/status` - Check auth status

### Customers
- `GET /api/customers` - List all customers (with search)
- `GET /api/customers/:id` - Get customer details
- `POST /api/customers` - Create customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

### Documents
- `GET /api/customers/:customerId/documents` - List documents
- `POST /api/customers/:customerId/documents` - Upload document
- `GET /api/documents/:id/download` - Download document
- `DELETE /api/documents/:id` - Delete document

### Transactions
- `GET /api/customers/:customerId/transactions` - List transactions
- `GET /api/customers/:customerId/balance` - Get balance
- `POST /api/customers/:customerId/transactions` - Create transaction
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction

### Tickets
- `GET /api/tickets` - List all tickets
- `GET /api/tickets/:id` - Get ticket details
- `POST /api/tickets` - Create ticket
- `PUT /api/tickets/:id` - Update ticket
- `DELETE /api/tickets/:id` - Delete ticket

### Transaction History
- `GET /api/transactions` - List all transactions (for history view)

### Dashboard
- `GET /api/dashboard` - Get statistics

## Backup System

- Automatic daily backup on server start
- Backups stored in `backups/db_YYYYMMDD.sqlite`
- Keeps last 30 backups automatically
- Manual backup: Restart the server

## Security Features

- Password hashing with bcrypt
- Session-based authentication
- Protected routes (all pages require login)
- File upload validation (type and size limits)
- SQL injection protection (parameterized queries)

## File Upload Limits

- Maximum file size: 10MB
- Allowed types: Images (JPEG, PNG, GIF), PDF, Office documents (Word, Excel)

## Troubleshooting

### Database errors
- Ensure the data folder path in `.env` is correct and writable
- Check that the folder exists and has proper permissions

### File upload errors
- Verify the `uploads` folder is created in the data folder
- Check disk space in the Drive-synced folder

### Login issues
- Default credentials are in `.env` file
- If you forgot password, delete the database and restart (will recreate default user)

### Port already in use
- Change `PORT` in `.env` file
- Or stop the process using port 3000

## Development

To run in development mode with auto-reload:
```bash
npm run dev
```

Requires `nodemon` installed globally or as dev dependency.

## Production Deployment

For production use:
1. Change `SESSION_SECRET` to a strong random string
2. Change default username/password
3. Set `secure: true` in session cookie (if using HTTPS)
4. Use a process manager like PM2
5. Set up proper logging

## License

ISC

## Support

For issues or questions, check the code comments or modify as needed for your requirements.
