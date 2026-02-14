# Quick Setup Guide

## Step 1: Install Dependencies
```bash
npm install
```

## Step 2: Configure Environment
1. Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```
   (On Linux/Mac: `cp .env.example .env`)

2. Edit `.env` and set your data folder path:
   ```
   DATA_FOLDER=C:/Users/YourName/OneDrive/travel-app-data
   ```
   Or for Google Drive:
   ```
   DATA_FOLDER=C:/Users/YourName/GoogleDrive/travel-app-data
   ```

   **Important**: Make sure this folder exists and is synced with your cloud drive.

## Step 3: Start the Server
```bash
npm start
```

## Step 4: Access the Application
Open your browser and go to:
```
http://localhost:3000
```

## Step 5: Login
Use the default credentials (change them after first login):
- Username: `admin`
- Password: `admin123`

## First Time Setup Checklist

- [ ] Installed Node.js (v14+)
- [ ] Ran `npm install`
- [ ] Created `.env` file from `.env.example`
- [ ] Set `DATA_FOLDER` path to your Drive-synced folder
- [ ] Created the Drive-synced folder if it doesn't exist
- [ ] Started the server with `npm start`
- [ ] Logged in successfully
- [ ] Changed default password (recommended)

## Troubleshooting

**Port 3000 already in use?**
- Change `PORT=3000` to another port in `.env`

**Database errors?**
- Check that `DATA_FOLDER` path is correct and writable
- Ensure the folder exists

**File upload not working?**
- Check disk space in the Drive-synced folder
- Verify folder permissions

**Can't login?**
- Default credentials are in `.env` file
- If changed, use the new credentials

## Data Location

All your data will be stored in:
```
<DATA_FOLDER>/
├── db.sqlite          # Database
├── uploads/           # Documents
└── backups/           # Daily backups
```

This folder will automatically sync with Google Drive or OneDrive!
