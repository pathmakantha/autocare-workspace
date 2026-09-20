import 'dotenv/config';
import env from './config/env';
import { createApp } from './app';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`AutoCare API listening on port ${env.port}`);
});

// Route handlers route their own failures through asyncHandler, so anything reaching
// here is a background task. Log it loudly but keep serving: tearing the process down
// would turn one stray rejection into an outage for every other user.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection', reason);
});

// An uncaught exception, by contrast, leaves the process in a genuinely unknown state.
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception — shutting down', err);
  server.close(() => process.exit(1));
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
