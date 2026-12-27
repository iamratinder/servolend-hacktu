// server/controllers/userController.js
const User = require('../models/User');
const DocumentFile = require('../models/DocumentFile');

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .select('-__v -googleId');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getLoanApplication = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user.loanApplication || {});
  } catch (error) {
    console.error('Get loan application error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateLoanApplication = async (req, res) => {
  try {
    const {
      age,
      income,
      ownership,
      employment_len,
      loan_intent,
      loan_amnt,
      loan_int_rate,
      loan_percent_income,
      cred_hist_len,
      eligibilityScore,
      status
    } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Initialize loanApplication if it doesn't exist
    if (!user.loanApplication) {
      user.loanApplication = {};
    }

    // Update loan application fields
    Object.assign(user.loanApplication, {
      age: age || user.loanApplication.age,
      income: income || user.loanApplication.income,
      ownership: ownership || user.loanApplication.ownership,
      employment_len: employment_len || user.loanApplication.employment_len,
      loan_intent: loan_intent || user.loanApplication.loan_intent,
      loan_amnt: loan_amnt || user.loanApplication.loan_amnt,
      loan_int_rate: loan_int_rate || user.loanApplication.loan_int_rate,
      loan_percent_income: loan_percent_income || user.loanApplication.loan_percent_income,
      cred_hist_len: cred_hist_len || user.loanApplication.cred_hist_len,
      status: status || user.loanApplication.status,
      eligibilityScore: eligibilityScore || user.loanApplication.eligibilityScore,
      lastUpdated: Date.now()
    });

    await user.save();
    res.json(user.loanApplication);
  } catch (error) {
    console.error('Update loan application error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const {
      name,
      phone,
      address,
      occupation,
      employerName,
      monthlyIncome,
      creditScore,
      preferredLanguage,
      communicationPreferences
    } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user fields
    Object.assign(user, {
      name: name || user.name,
      phone,
      address,
      occupation,
      employerName,
      monthlyIncome,
      creditScore,
      preferredLanguage,
      communicationPreferences
    });

    // Update profile status based on completion
    user.profileStatus = user.isProfileComplete() ? 'complete' : 'pending';

    await user.save();
    res.json(user);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateDocument = async (req, res) => {
  try {
    const { documentName, status, rejectionReason } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Find existing document or create new one
    let docIndex = user.documents.findIndex(d => d.name === documentName);
    if (docIndex !== -1) {
      user.documents[docIndex].status = status;
      if (rejectionReason) {
        user.documents[docIndex].rejectionReason = rejectionReason;
      }
    } else {
      user.documents.push({
        name: documentName,
        status,
        rejectionReason,
        uploadDate: new Date()
      });
    }

    await user.save();
    res.json(user);
  } catch (error) {
    console.error('Update document error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const CHUNK_SIZE = 4 * 1024 * 1024;
const documentTypes = ['PAN_CARD', 'AADHAR_CARD', 'INCOME_PROOF', 'BANK_STATEMENT'];

exports.uploadDocument = async (req, res, next) => {
  try {
    const { documentType: name, uploadId } = req.body;
    if (!req.file || !documentTypes.includes(name)) {
      return res.status(400).json({ error: 'File and valid document type required' });
    }
    const offset = Number(req.body.offset ?? 0);
    const size = Number(req.body.size ?? req.file.size);
    if (!Number.isInteger(size) || size <= 0 || size > 10 * 1024 * 1024 ||
        !Number.isInteger(offset) || offset < 0 || offset >= size || offset % CHUNK_SIZE ||
        req.file.size !== Math.min(CHUNK_SIZE, size - offset)) {
      return res.status(400).json({ error: 'Invalid upload size or offset' });
    }

    const owner = req.user.userId;
    const metadata = {
      owner, name, size, originalName: req.file.originalname, mimeType: req.file.mimetype,
    };
    let file;
    if (!offset) {
      file = await DocumentFile.create({
        ...metadata,
        chunks: [req.file.buffer],
        received: req.file.size,
        expiresAt: new Date(Date.now() + 3600000),
      });
    } else {
      if (typeof uploadId !== 'string' || !/^[a-f\d]{24}$/i.test(uploadId)) {
        return res.status(400).json({ error: 'Invalid upload ID' });
      }
      // Check the owner and offset atomically so retries cannot append twice.
      file = await DocumentFile.findOneAndUpdate(
        { _id: uploadId, ...metadata, received: offset, expiresAt: { $gt: new Date() } },
        { $push: { chunks: req.file.buffer }, $inc: { received: req.file.size } },
        { new: true, projection: { chunks: 0 } }
      );
      if (!file) return res.status(409).json({ error: 'Upload expired or out of order' });
    }
    if (file.received < size) return res.status(202).json({ uploadId: file._id });

    const user = await User.findById(owner);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const index = user.documents.findIndex(d => d.name === name);
    const previous = user.documents[index]?.fileId;
    const docData = {
      name, size,
      status: 'PENDING',
      uploadDate: new Date(),
      fileId: file._id,
      originalName: file.originalName,
      mimeType: file.mimeType,
    };
    if (index === -1) user.documents.push(docData);
    else user.documents[index] = docData;

    await DocumentFile.updateOne({ _id: file._id, owner }, { $unset: { expiresAt: 1 } });
    try {
      await user.save();
    } catch (error) {
      await DocumentFile.deleteOne({ _id: file._id, owner });
      throw error;
    }
    if (previous) await DocumentFile.deleteOne({ _id: previous, owner });
    res.json({ message: 'Document uploaded successfully', document: docData });
  } catch (error) {
    next(error);
  }
};

exports.getDocument = async (req, res, next) => {
  try {
    const owner = req.user.userId;
    const user = await User.findById(owner);
    const doc = user?.documents.find(d => d.name === req.params.documentType);
    if (!doc?.fileId) {
      if (doc?.filePath) return res.status(410).json({ error: 'Legacy document needs re-upload' });
      return res.status(404).json({ error: 'Document not found' });
    }

    const file = await DocumentFile.findOne({ _id: doc.fileId, owner });
    if (!file) return res.status(404).json({ error: 'Document not found' });
    if (req.params.download) res.attachment(file.originalName);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    res.type(file.mimeType);
    for (const chunk of file.chunks) res.write(chunk);
    res.end();
  } catch (error) {
    next(error);
  }
};

exports.updateKycStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.kycStatus = status;
    await user.save();
    res.json(user);
  } catch (error) {
    console.error('Update KYC status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.updateCommunicationPreferences = async (req, res) => {
  try {
    const { preferredLanguage, communicationPreferences } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (preferredLanguage) {
      user.preferredLanguage = preferredLanguage;
    }

    if (communicationPreferences) {
      user.communicationPreferences = communicationPreferences;
    }

    await user.save();
    res.json(user);
  } catch (error) {
    console.error('Update communication preferences error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.deleteProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await DocumentFile.deleteMany({ owner: user._id });
    await user.deleteOne();
    res.clearCookie('token');
    res.json({ message: 'Profile deleted successfully' });
  } catch (error) {
    console.error('Delete profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select('-__v -googleId')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get all loan applications
exports.getAllApplications = async (req, res) => {
  try {
    const applications = await User.find({
      'loanApplication.status': { $exists: true }
    }).select('name email picture documents loanApplication kycStatus createdAt');

    res.json(applications);
  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

// Update document status
exports.updateDocumentStatus = async (req, res) => {
  try {
    const { documentName, status, rejectionReason } = req.body;
    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Find the document
    const docIndex = user.documents.findIndex(doc => doc.name === documentName);
    if (docIndex === -1) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Update document status
    user.documents[docIndex].status = status;
    if (status === 'REJECTED' && rejectionReason) {
      user.documents[docIndex].rejectionReason = rejectionReason;
    }

    // Save the changes
    await user.save();

    res.json(user.documents[docIndex]);
  } catch (error) {
    console.error('Update document status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};