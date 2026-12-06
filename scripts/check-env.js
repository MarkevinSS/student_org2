// Runs automatically before "npm run db:push". Stops with a clear message if .env is not set up.
import 'dotenv/config';
import { inspectUrl } from './env-rules.js';

let bad = false;
for (const name of ['DATABASE_URL', 'DIRECT_URL']) {
  const { problems } = inspectUrl(name, process.env[name]);
  if (problems.length) {
    bad = true;
    console.error(`\n❌ ${name} in .env: ${problems.join('; ')}`);
  }
}
if (bad) {
  console.error('\n   How to fix:');
  console.error('   • The file must be named ".env" (not .env.txt) and be in the same folder as package.json.');
  console.error('   • Paste your REAL link from Neon (Dashboard → Connect), e.g.:');
  console.error('       DATABASE_URL="postgresql://USER:PASSWORD@ep-real-name-pooler.REGION.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=15"');
  console.error('       DIRECT_URL="postgresql://USER:PASSWORD@ep-real-name.REGION.aws.neon.tech/neondb?sslmode=require"');
  console.error('   • Run "npm run env:check" for details (it never shows your password).\n');
  process.exit(1);
}
