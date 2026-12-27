const mongoose = require('mongoose');

// Binary data stays out of profile queries. The 10 MiB maximum fits in one
// MongoDB document. A TTL index removes abandoned uploads after one hour.
const fileSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true },
  originalName: String,
  mimeType: String,
  size: Number,
  received: Number,
  chunks: [Buffer],
  expiresAt: { type: Date, expires: 0 },
});

module.exports = mongoose.model('DocumentFile', fileSchema);
