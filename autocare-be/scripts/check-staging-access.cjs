// Part of the staging build (vercel.staging.json). Stops a deployment that would run without
// Cloudflare Access protection. Prints variable names only, never values.
const { stagingAccessConfig, stagingAccessRequired } = require('../src/staging/config');

if (!stagingAccessRequired()) throw new Error('This is not the staging API project, or STAGING_ACCESS_REQUIRED is missing');
if (!stagingAccessConfig()) {
  throw new Error('Set CF_ACCESS_TEAM_DOMAIN, STAGING_ACCESS_AUD (not the admin AUD) and STAGING_ACCESS_EMAILS (two addresses)');
}
console.log('Staging access protection is configured');
