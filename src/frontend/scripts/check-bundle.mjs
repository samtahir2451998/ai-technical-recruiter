// Fails the build if the browser bundle contains anything that looks like a secret
// (THREAT_MODEL TB1, FRONTEND_CLOUDFLARE_DEPLOYMENT test 5) or inline/remote script tags.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const patterns = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'GitHub token'],
  [/\bsk-[A-Za-z0-9]{20,}\b/, 'API secret key'],
  // Connection strings put "Password=" after a ';' (Host=…;Password=…). Minified code such as `this._password=e` is not a secret.
  [/(?:^|[;"'`])\s*(?:Password|Pwd)=[^;"'`\s]+/im, 'connection-string password'],
  [/\bVITE_(?!PUBLIC_)[A-Z0-9_]+/, 'non-public VITE_ variable'],
];

function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const problems = [];
for (const file of files(dist)) {
  if (!/\.(js|css|html|map|json)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  for (const [re, label] of patterns) if (re.test(text)) problems.push(`${file}: ${label}`);
  if (file.endsWith('.html') && /<script(?![^>]*\bsrc="\/assets\/)[^>]*>/.test(text)) {
    problems.push(`${file}: inline or non-local <script> (blocked by CSP)`);
  }
}

if (problems.length) {
  console.error('Bundle check failed:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('Bundle check passed: no secrets or inline scripts found.');
