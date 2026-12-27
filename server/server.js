require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const passport = require('./config/passport');
const connectDB = require('./config/database');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');

const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: process.env.CLIENT_URL || false,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
}));

app.use(passport.initialize());

app.get(['/health', '/api/health'], (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('MongoDB connection failed:', error.name);
    res.status(503).json({ error: 'Database unavailable' });
  }
});

app.get('/api/ready', (req, res) => {
  res.json({ status: 'ready', revision: process.env.DEPLOY_REVISION || 'local' });
});
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('Request error:', err.name);
  res.status(err.status || 500).json({ error: 'Request failed' });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

module.exports = app;