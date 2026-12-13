import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogToCsv } from '../src/sample-catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'sample-data', 'incidents.csv');
writeFileSync(target, catalogToCsv());
console.log(`Wrote ${target}`);
