// This entry point is only for the isolated loopback browser test server.
const db = process.env.DATABASE_URL || '';
if (!/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/riyalog_test$/.test(db)) {
  throw new Error('QA API requires the disposable loopback riyalog_test database');
}
const { createApp } = require('../autocare-be/src/app');
const app = createApp();
app.set('trust proxy', 'loopback');
app.listen(19644, '127.0.0.1');
