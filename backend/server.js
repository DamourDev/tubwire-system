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

import connectDB from './config/db.js';
import { loadLocationData } from './utils/locationLoader.js';
import { initSocket } from './utils/socket.js';
import authRoutes from './routes/authRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'TUBWIRE API is running',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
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

app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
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
    const fs = await import('fs');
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
