import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import Ajv from 'ajv';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const schemaPath = path.join(root, 'node_modules/@forge/manifest/out/schema/manifest-schema.json');
const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
const manifest = parse(readFileSync(path.join(root, 'manifest.yml'), 'utf8'));

// app.id is written by `forge register`. The schema requires it, so the offline
// check supplies one in memory and never writes it back.
const candidate = structuredClone(manifest);
if (!candidate.app.id) {
  candidate.app.id = 'ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000';
}

const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat('uri', true);
const valid = ajv.validate(schema, candidate);
if (!valid) {
  for (const error of ajv.errors) {
    console.error(`${error.instancePath || '/'} ${error.message}`);
  }
  process.exit(1);
}

const shared = {
  bundle: true,
  write: false,
  logLevel: 'silent',
  jsx: 'automatic',
};

for (const entry of ['src/frontend/index.jsx', 'src/frontend/macro-config.jsx']) {
  await esbuild.build({
    ...shared,
    absWorkingDir: root,
    entryPoints: [entry],
    platform: 'browser',
    format: 'esm',
    external: ['react', '@forge/react', '@forge/bridge'],
  });
}

for (const entry of ['src/resolvers/index.js', 'src/actions/incidents.js']) {
  await esbuild.build({
    ...shared,
    absWorkingDir: root,
    entryPoints: [entry],
    platform: 'node',
    format: 'esm',
    external: ['@forge/api', '@forge/resolver'],
  });
}

console.log('manifest schema: valid');
console.log('app.rovo: omitted until the Forge CLI schema accepts it');
console.log('frontend and resolver modules: parsed');
