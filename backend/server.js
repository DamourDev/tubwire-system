/**
 * TUBWIRE Backend Server
 * 
 * Main server file for the TUBWIRE local community issue reporting system.
 */

import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import fs from 'fs';
import multer from 'multer';

import connectDB from './config/db.js';
import { loadLocationData } from './utils/locationLoader.js';
import { initSocket } from './utils/socket.js';
import { getAllowedOrigins, originCallback } from './utils/origins.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Fail fast in production (warn in development) when JWT_SECRET is missing,
 * too short, or still a placeholder.
 */
function verifyJwtSecret() {
  const secret = process.env.JWT_SECRET || '';
  const placeholder = /change.?me|replace|placeholder|your[-_ ]|example|secret.?key|^secret$|^password$/i;
  const problem = !secret
    ? 'JWT_SECRET is not set'
    : secret.length < 32
      ? 'JWT_SECRET is shorter than 32 characters'
      : placeholder.test(secret)
        ? 'JWT_SECRET looks like a placeholder'
        : null;

  if (!problem) return;

  if (isProduction) {
    console.error(`FATAL: ${problem}. Refusing to start in production.`);
    process.exit(1);
  }
  console.warn(`\n!!! WARNING: ${problem}. Use a random 32+ character secret before deploying. !!!\n`);
}

verifyJwtSecret();

const app = express();
app.disable('x-powered-by');
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

if (isProduction && getAllowedOrigins().length === 0) {
  console.warn('WARNING: ALLOWED_ORIGINS is empty; browser cross-origin requests will be blocked.');
}

app.use(cors({ origin: originCallback }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  })
);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'TUBWIRE API is running',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found',
    path: req.originalUrl
  });
});

const statusOf = (err) => (err.status >= 400 && err.status < 600 ? err.status : null);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  let status = 500;
  let message = 'Internal server error';

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = status === 413 ? 'File too large. Photos max 5MB, Videos max 25MB.' : `Upload error: ${err.message}`;
  } else if (err.status === 413 || err.type === 'entity.too.large') {
    status = 413;
    message = 'Payload too large';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    status = 400;
    message = 'Malformed JSON in request body';
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors || {}).map((e) => e.message).join('; ') || 'Validation failed';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with this value already exists';
  } else if (statusOf(err) && statusOf(err) < 500) {
    status = statusOf(err);
    message = err.message;
  } else if (!isProduction) {
    message = err.message || message;
  }

  if (status >= 500) console.error('Error:', err.stack || err);

  res.status(status).json({
    status: 'error',
    message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    console.log('🚀 Starting TUBWIRE Backend Server...\n');

    await connectDB();
    console.log('');

    loadLocationData();
    console.log('');

    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
      console.log('📁 Created uploads directory');
    }

    server.listen(PORT, () => {
      console.log(`\n✨ Server is running on port ${PORT}`);
      // console.log(`🌐 API Base URL: http://localhost:${PORT}/api`);
      // console.log(`📁 Static files: http://localhost:${PORT}/uploads`);
      // console.log(`💚 Health check: http://localhost:${PORT}/api/health\n`);
      // console.log('📝 Press CTRL+C to stop the server\n');
    });

  } catch (error) {
    console.error(' Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();

export default app;
