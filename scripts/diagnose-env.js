// Run:  npm run env:check     → shows what is wrong with the database links in .env (never prints the password)
import 'dotenv/config';
import { inspectUrl } from './env-rules.js';

for (const name of ['DATABASE_URL', 'DIRECT_URL']) {
  const { problems, info } = inspectUrl(name, process.env[name]);
  console.log(info);
  console.log(problems.length ? '   ❌ ' + problems.join('\n   ❌ ') : '   ✅ looks OK');
}
console.log('\nPORT =', process.env.PORT || '(not set, default 5000)');
console.log('JWT_SECRET set:', Boolean(process.env.JWT_SECRET));
