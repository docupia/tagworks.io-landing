// Node.js-only startup: kept out of instrumentation.ts so the edge bundle never sees it.
//
// A database error that reaches no handler (postgres.js can report a cancelled
// statement twice) would otherwise exit the whole instance and fail every request
// it is serving. Log it and keep serving.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection (kept the instance running):", reason);
});

export {};
