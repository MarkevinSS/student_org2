// Shared checks for the database links in .env (used by check-env.js and diagnose-env.js).
// Never prints the password.
export function inspectUrl(name, v) {
  const problems = [];
  if (v === undefined || v === '') return { problems: ['is NOT SET (missing in .env)'], info: `${name}: not set` };

  if (/\s/.test(v)) problems.push('contains a space or line break');
  if (/["'`]/.test(v)) problems.push('contains a quote character inside the link');
  if (/[<>\[\]{}]/.test(v)) problems.push('contains < > [ ] { } (placeholder brackets left in?)');
  if (v.includes('#')) problems.push('contains "#" (write it as %23 inside the password)');
  if (!/^postgres(ql)?:\/\//.test(v)) problems.push(`must start with postgresql:// (it starts with "${v.slice(0, 12)}")`);
  if (/YOURPASSWORD|USER:PASSWORD|ep-xxxx|\.REGION\./.test(v)) {
    problems.push('is still the EXAMPLE link (placeholder password or "ep-xxxx" / "REGION" host)');
  }

  const authority = v.replace(/^postgres(ql)?:\/\//, '').split('/')[0];
  if (authority.split('@').length !== 2) {
    problems.push('has no "@" or the password contains an extra "@" (write it as %40)');
  }

  let host = '?';
  try { host = new URL(v).host; } catch { problems.push('cannot be read as a valid link'); }

  return { problems, info: `${name}: starts with "${v.slice(0, 13)}", length ${v.length}, host ${host}` };
}
