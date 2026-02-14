require('dotenv').config();
const path = require('path');
const fs = require('fs-extra');

// Get data folder from environment variable
const DATA_FOLDER = process.env.DATA_FOLDER || path.join(__dirname, 'data');

// Ensure data folder exists
const ensureDataFolder = () => {
  const folders = [
    DATA_FOLDER,
    path.join(DATA_FOLDER, 'uploads'),
    path.join(DATA_FOLDER, 'backups')
  ];
  
  folders.forEach(folder => {
    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
      console.log(`Created folder: ${folder}`);
    }
  });
};

// Initialize on load
ensureDataFolder();

module.exports = {
  DATA_FOLDER,
  DB_PATH: path.join(DATA_FOLDER, 'db.sqlite'),
  UPLOADS_FOLDER: path.join(DATA_FOLDER, 'uploads'),
  BACKUPS_FOLDER: path.join(DATA_FOLDER, 'backups'),
  PORT: process.env.PORT || 3000,
  SESSION_SECRET: process.env.SESSION_SECRET || 'change-this-secret-key',
  DEFAULT_USERNAME: process.env.DEFAULT_USERNAME || 'admin',
  DEFAULT_PASSWORD: process.env.DEFAULT_PASSWORD || 'admin123',
  ensureDataFolder
};
