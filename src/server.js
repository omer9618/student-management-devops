'use strict';

const { createStorage } = require('./storage');
const { createApp } = require('./app');
const pkg = require('../package.json');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

async function start() {
  const storage = createStorage();
  await storage.init();

  const app = createApp({ storage, version: process.env.APP_VERSION || pkg.version });
  const server = app.listen(PORT, HOST, () => {
    console.log(
      `Student Management System v${process.env.APP_VERSION || pkg.version} listening on http://${HOST}:${PORT} (storage: ${storage.type})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await storage.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
