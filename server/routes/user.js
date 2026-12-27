// server/routes/user.js
const express = require('express');
const router = express.Router();
const passport = require('passport');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const userController = require('../controllers/userController');
const mlController = require('../controllers/mlController');
const { isAdmin } = require('../middleware/auth');
const {
  validateProfileUpdate,
  validateDocumentUpdate,
  validateKycStatusUpdate
} = require('../middleware/validation');

const fileFilter = (req, file, cb) => {
  // Accept only pdf, jpg, jpeg, png
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, JPG, and PNG files are allowed.'), false);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 + 1, files: 1, fields: 4, fieldSize: 256 },
  fileFilter: fileFilter
});

// Error handling middleware for multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Upload chunks cannot exceed 4 MiB' });
    }
    return res.status(400).json({ error: err.message });
  } else if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
};

// All routes require authentication
router.use(passport.authenticate('jwt', { session: false }));

// Profile routes
router.get('/profile', userController.getProfile);
router.put('/profile', validateProfileUpdate, userController.updateProfile);
router.delete('/profile', userController.deleteProfile);
router.get('/list', isAdmin, userController.getAllUsers);

// Document routes
router.get('/documents/:documentType/:download(download)?', userController.getDocument);
router.put('/documents', validateDocumentUpdate, userController.updateDocument);
router.post('/documents/upload',
  upload.single('file'),
  handleMulterError,
  userController.uploadDocument
);

// Applications route
router.get('/applications', isAdmin, userController.getAllApplications);

// Document routes
router.put('/documents/status', userController.updateDocumentStatus);

// Loan application routes
router.post('/predict', mlController.predict);
router.post('/analyse', rateLimit({
  windowMs: 60_000,
  limit: 5,
  keyGenerator: req => String(req.user.userId),
  message: { error: 'Too many analysis requests. Try again in a minute.' },
}), mlController.analyse);
router.get('/loan-application', userController.getLoanApplication);
router.put('/loan-application', userController.updateLoanApplication);

// KYC status route
router.put('/kyc-status',
  validateKycStatusUpdate,
  userController.updateKycStatus
);

// Communication preferences route
router.put('/preferences',
  userController.updateCommunicationPreferences
);

module.exports = router;