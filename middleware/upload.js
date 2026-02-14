const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const config = require('../config');

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const customerId = req.params.customerId || req.body.customerId;
    if (!customerId) {
      return cb(new Error('Customer ID is required'));
    }
    
    const uploadDir = path.join(config.UPLOADS_FOLDER, `customer_${customerId}`);
    
    // Ensure directory exists (synchronous for multer compatibility)
    fs.ensureDirSync(uploadDir);
    
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Sanitize filename and add timestamp
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const timestamp = Date.now();
    const ext = path.extname(sanitizedName);
    const name = path.basename(sanitizedName, ext);
    cb(null, `${name}_${timestamp}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Allow common document types
  const allowedTypes = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images, PDFs, and Office documents are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

module.exports = upload;
