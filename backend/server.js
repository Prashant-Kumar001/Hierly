import http from 'http';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';
import app from './src/app.js';
import { initSocket } from './src/sockets/index.js';
import { startSchedulers, closeExpiredJobs } from './src/cron/scheduler.js';

const start = async () => {
  await connectDB();
  const server = http.createServer(app);
  initSocket(server);
  startSchedulers();
  closeExpiredJobs().catch(console.error);
  server.listen(env.PORT, () => console.log(`API listening on :${env.PORT} (${env.NODE_ENV})`));

  const shutdown = (sig) => () => { console.log(`${sig} received, shutting down`); server.close(() => process.exit(0)); };
  process.on('SIGTERM', shutdown('SIGTERM'));
  process.on('SIGINT', shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
};

start().catch((err) => { console.error('Failed to start server:', err); process.exit(1); });
