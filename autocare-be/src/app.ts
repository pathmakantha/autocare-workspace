import notificationRoutes from './routes/notification.routes';
import billingRoutes from './routes/billing.routes';
import adminRoutes from './routes/admin.routes';
import feedbackRoutes from './routes/feedback.routes';
import express from 'express';
import cors, { CorsOptions } from 'cors';
import helmet from 'helmet';
import env from './config/env';
import authRoutes from './routes/auth.routes';
import vehicleRoutes from './routes/vehicle.routes';
import overviewRoutes from './routes/overview.routes';
import { sendReminderEmails } from './controllers/reminderEmail.controller';
import { asyncHandler } from './middleware/asyncHandler';
import syncRoutes from './routes/sync.routes';
import walletRoutes from './routes/wallet.routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { contactConfig, submitContact } from './controllers/contact.controller';
import { contactLimiter, globalLimiter } from './middleware/rateLimit.middleware';
import { stagingAccessGate } from './staging/access';

/**
 * Browser origins are allowlisted, not reflected. The mobile app sends no Origin
 * header (CORS does not apply to native requests), so an empty allowlist is a
 * perfectly valid production configuration — it simply means no website may call
 * this API with the user's credentials attached.
 */
function corsOptions(): CorsOptions {
  return {
    origin(origin, callback) {
      if (!origin) return callback(null, true); // native app / server-to-server
      if (env.corsOrigins.includes(origin)) return callback(null, true);
      // Reject by omitting the CORS headers rather than raising, so the browser
      // reports a clean CORS failure instead of the API returning a 500.
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  };
}

/** Photo attachments use authenticated route-specific body parsers. */
const DOCUMENT_UPLOAD_PATH = /^\/api\/vehicles\/[^/]+\/(?:documents|scan-confirmations)\/?$/;
/** POST /api/vehicles/:id/photo — applies its own small limit in vehicle.routes.ts. */
const VEHICLE_PHOTO_PATH = /^\/api\/vehicles\/[^/]+\/photo\/?$/;
/** Signature checks need the exact bytes sent, so billing.routes.ts reads this body itself. */
const DODO_WEBHOOK_PATH = /^\/api\/billing\/dodo\/webhook\/?$/i;

export function createApp() {
  const app = express();

  // Without this, every request behind Vercel's proxy reports the proxy's address and
  // all rate limiting collapses into a single shared bucket. `1` = trust one hop only;
  // trusting the whole chain would let a client forge X-Forwarded-For and evade limits.
  if (env.trustProxy) app.set('trust proxy', 1);

  // Advertising the framework and version only helps someone matching known CVEs.
  app.disable('x-powered-by');

  app.use(
    helmet({
      // This is a JSON API: it never returns markup, so the strictest possible policy
      // applies. If anything is ever coerced into rendering a response as HTML, there
      // is no origin it may load scripts, styles, or frames from.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
      // Tell browsers (and the Expo web build's fetches) to stay on HTTPS for a year.
      hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginResourcePolicy: { policy: 'same-site' },
      // Responses are JSON; nosniff stops a browser second-guessing that.
      noSniff: true,
    })
  );

  // Staging only: nothing below, not even a CORS preflight, answers without Cloudflare Access.
  const stagingGate = stagingAccessGate();
  if (stagingGate) app.use(globalLimiter, stagingGate);

  app.use(cors(corsOptions()));
  if (!stagingGate) app.use(globalLimiter);

  // 100kb is plenty for every endpoint except document upload. A blanket 10mb limit let
  // any unauthenticated caller make the server parse 10mb of JSON per request; scoping
  // the large limit to the one route that needs it removes that lever everywhere else.
  const standardJson = express.json({ limit: '100kb', strict: true });
  app.use((req, res, next) => {
    // Document creation applies its own, larger limit in document.routes.ts (after the
    // ownership check), so this parser must step aside rather than reject it at 100kb.
    if (req.method === 'POST' && (DOCUMENT_UPLOAD_PATH.test(req.path) || VEHICLE_PHOTO_PATH.test(req.path))) return next();
    if (DODO_WEBHOOK_PATH.test(req.path)) return next();
    return standardJson(req, res, next);
  });

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.get('/api/contact', contactConfig);
  app.post('/api/contact', contactLimiter, asyncHandler(submitContact));

  app.get('/api/jobs/reminder-emails', asyncHandler(sendReminderEmails));

  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', overviewRoutes);
  app.use('/api', syncRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
