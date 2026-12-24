const mongoose = require('mongoose');
const logger = require('./utils/logger');

async function start() {
  const config = require('./config/env');
  const app = require('./app');
  const { connectDatabase } = require('./config/db');

  await connectDatabase(config.mongoUri);
  const server = app.listen(config.port, (error) => {
    if (error) {
      logger.error('failed to listen', { detail: error.message });
      process.exit(1);
    }
    logger.info('server started', { port: config.port });
  });
  server.requestTimeout = 120000;

  let closing = false;
  const shutdown = (signal, exitCode = 0) => {
    if (closing) return;
    closing = true;
    logger.info('shutting down', { signal });
    setTimeout(() => process.exit(1), 15000).unref();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(exitCode);
    });
    server.closeIdleConnections();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('unhandled rejection', { errorName: reason?.name });
    shutdown('unhandledRejection', 1);
  });
}

start().catch((error) => {
  process.stderr.write(`Startup failed: ${error.message}\n`);
  process.exit(1);
});
