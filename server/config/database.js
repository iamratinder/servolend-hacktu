const mongoose = require('mongoose');

// Share the pool and any in-flight cold start within a warm function instance.
let connecting;
const connectDB = () => {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!connecting) {
    connecting = mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    }).finally(() => {
      connecting = undefined;
    });
  }
  return connecting;
};

module.exports = connectDB;