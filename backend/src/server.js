require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { connectDB } = require('./config/db');
const WebSocketService = require('./services/WebSocketService');
const devicesRouter = require('./routes/devices');

const app = express();
const server = http.createServer(app);
const PORT = process.env.WS_PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/devices', devicesRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const wsService = new WebSocketService(server);

const startServer = async () => {
  try {
    await connectDB();
    await wsService.initialize();
    
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`WebSocket server ready`);
      console.log(`API endpoints:`);
      console.log(`  GET  /api/health`);
      console.log(`  GET  /api/devices`);
      console.log(`  GET  /api/devices/:id`);
      console.log(`  GET  /api/devices/:id/metrics/latest`);
      console.log(`  GET  /api/devices/:id/metrics/range`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  wsService.simulator.stop();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
