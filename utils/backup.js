const fs = require('fs-extra');
const path = require('path');
const config = require('../config');

const createBackup = async () => {
  try {
    const date = new Date();
    const dateStr = date.toISOString().split('T')[0].replace(/-/g, '');
    const backupFileName = `db_${dateStr}.sqlite`;
    const backupPath = path.join(config.BACKUPS_FOLDER, backupFileName);

    // Check if backup already exists for today
    if (await fs.pathExists(backupPath)) {
      console.log('Backup for today already exists:', backupFileName);
      return;
    }

    // Copy database file
    await fs.copy(config.DB_PATH, backupPath);
    console.log('Database backup created:', backupFileName);

    // Clean up old backups (keep last 30)
    await cleanupOldBackups();

  } catch (error) {
    console.error('Error creating backup:', error);
  }
};

const cleanupOldBackups = async () => {
  try {
    const files = await fs.readdir(config.BACKUPS_FOLDER);
    const backupFiles = files
      .filter(f => f.startsWith('db_') && f.endsWith('.sqlite'))
      .map(f => ({
        name: f,
        path: path.join(config.BACKUPS_FOLDER, f),
        time: fs.statSync(path.join(config.BACKUPS_FOLDER, f)).mtime
      }))
      .sort((a, b) => b.time - a.time); // Sort by date, newest first

    // Keep only last 30 backups
    if (backupFiles.length > 30) {
      const toDelete = backupFiles.slice(30);
      for (const file of toDelete) {
        await fs.remove(file.path);
        console.log('Deleted old backup:', file.name);
      }
    }
  } catch (error) {
    console.error('Error cleaning up old backups:', error);
  }
};

module.exports = {
  createBackup,
  cleanupOldBackups
};
