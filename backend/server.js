const app = require("./app");
const env = require("./config/env");
const {
  connectDatabase,
  disconnectDatabase,
} = require("./config/database");

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await connectDatabase();

    server = app.listen(env.PORT);

    server.requestTimeout = 30000;
    server.headersTimeout = 15000;
    server.keepAliveTimeout = 5000;

    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    console.log(`BlueShell E-commerce API listening on port ${env.PORT}`);
    console.log(`Environment: ${env.NODE_ENV}`);
  } catch (error) {
    console.error("Backend startup failed:", error.message);

    try {
      await disconnectDatabase();
    } catch (disconnectError) {
      console.error("Database cleanup failed:", disconnectError.message);
    }

    process.exitCode = 1;
  }
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully.`);

  try {
    if (server && server.listening) {
      await new Promise((resolve, reject) => {
        const forceCloseTimer = setTimeout(() => {
          console.warn("Shutdown timeout reached. Closing remaining connections.");
          server.closeAllConnections();
        }, 10000);

        server.close((error) => {
          clearTimeout(forceCloseTimer);

          if (error) reject(error);
          else resolve();
        });
      });
    }

    await disconnectDatabase();
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exitCode = 1;
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

startServer();
