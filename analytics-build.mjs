import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const output = 'dist';
const config = JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG || '{}');
const raw = config.analytics?.scriptSrc || '/_vercel/insights/script.js';
const scriptSrc = '/' + raw.replace(/^\/+/, '');
if (!/^\/[A-Za-z0-9_./-]+\/script\.js$/.test(scriptSrc)) {
  throw new Error('Unexpected Vercel analytics script path');
}
const snippet = '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};</script>\n<script defer src="' + scriptSrc + '"></script>\n';
const excluded = new Set(['.git', '.vercel', 'node_modules', output, 'analytics-build.mjs', 'vercel.json']);
rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const entry of readdirSync('.', { withFileTypes: true })) {
  if (excluded.has(entry.name) || /^\.env(?:\.|$)/.test(entry.name)) continue;
  cpSync(entry.name, join(output, entry.name), { recursive: true });
}

let pages = 0;
function instrument(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) instrument(path);
    else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
      const html = readFileSync(path, 'utf8');
      if (!/<\/body>/i.test(html) || html.includes(scriptSrc)) continue;
      writeFileSync(path, html.replace(/<\/body>/i, snippet + '</body>'));
      pages++;
    }
  }
}
instrument(output);
console.log('Added Vercel Web Analytics to ' + pages + ' HTML pages using ' + (config.analytics?.scriptSrc ? 'project-specific configuration' : 'legacy endpoint'));
