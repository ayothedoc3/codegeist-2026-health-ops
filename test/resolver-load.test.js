import { test } from 'node:test';
import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// @forge/resolver is CommonJS with "exports.default = Resolver". Node's interop
// makes the default import the module.exports object, so the resolver module
// must unwrap it. Load the resolver bundled the way a Node CommonJS bundle
// interops (esbuild, isNodeMode), with @forge/api stubbed.
test('resolver module loads and exports a handler under Node CJS interop', async () => {
  const built = await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['src/resolvers/index.js'],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    external: ['@forge/api'],
    logLevel: 'silent',
  });
  const code = built.outputFiles[0].text;
  const require = createRequire(path.join(root, 'package.json'));
  const stubApi = { asUser: () => ({ requestJira: async () => ({ ok: false, status: 500 }) }) };
  const mod = new Module(path.join(root, 'resolver-bundle.cjs'));
  mod.filename = path.join(root, 'resolver-bundle.cjs');
  mod.paths = Module._nodeModulePaths(root);
  const originalRequire = mod.require.bind(mod);
  mod.require = (id) => (id === '@forge/api' ? { __esModule: true, default: stubApi, route: (s) => s.join('') } : originalRequire(id));
  mod._compile(code, mod.filename);
  assert.equal(typeof mod.exports.handler, 'function');
  void require;
});
