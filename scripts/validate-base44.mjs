// Static validation of the base44/ folder against the Base44 CLI's schemas (entities, functions, config).
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'jsonc-parser';

const root = new URL('..', import.meta.url).pathname;
const b = join(root, 'base44');
const errors = [];
const read = (p) => { const errs = []; const v = parse(readFileSync(p, 'utf8'), errs, { allowTrailingComma: true }); if (errs.length) errors.push(`${p}: JSONC parse error`); return v; };

const cfg = read(join(b, 'config.jsonc'));
if (!cfg?.name) errors.push('config.jsonc: name required');
if (cfg?.visibility && !['public', 'private', 'workspace'].includes(cfg.visibility)) errors.push('config.jsonc: invalid visibility');

for (const f of readdirSync(join(b, 'entities'))) {
  const e = read(join(b, 'entities', f));
  if (!/^\w+$/.test(e?.name ?? '')) errors.push(`${f}: invalid entity name`);
  for (const [k, p] of Object.entries(e?.properties ?? {})) if (!p.type) errors.push(`${f}.${k}: top-level property needs a type`);
  for (const op of Object.keys(e?.rls ?? {})) if (!['create', 'read', 'update', 'delete', 'write'].includes(op)) errors.push(`${f}: bad rls op ${op}`);
}

const fns = join(b, 'functions');
for (const d of readdirSync(fns).filter((x) => statSync(join(fns, x)).isDirectory())) {
  // Same layout as the other SYWTC apps: each function folder has an entry.ts (no function.jsonc needed).
  const entry = join(fns, d, 'entry.ts');
  if (!existsSync(entry)) { errors.push(`functions/${d}: missing entry.ts`); continue; }
  for (const m of readFileSync(entry, 'utf8').matchAll(/from '(\.\/[^']+)'/g)) if (!existsSync(join(fns, d, m[1]))) errors.push(`functions/${d}: import ${m[1]} not found`);
}
if (errors.length) { console.error(errors.map((e) => '✗ ' + e).join('\n')); process.exit(1); }
console.log('✓ base44/ folder valid');
