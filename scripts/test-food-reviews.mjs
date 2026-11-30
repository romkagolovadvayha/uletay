import { build } from 'esbuild';
import { createRequire } from 'node:module';
const result = await build({ entryPoints: ['scripts/test-food-reviews-store.ts'], bundle: true, platform: 'node', format: 'cjs', write: false, plugins: [{
  name: 'isolated-food-reviews', setup(api) {
    api.onResolve({ filter: /^\.\/apiFetch$/ }, () => ({ path: 'transport', namespace: 'test-food' }));
    api.onLoad({ filter: /.*/, namespace: 'test-food' }, () => ({ contents: 'export const apiFetch=()=>{throw Error("Unexpected real API request")};' }));
  },
}] });
new Function('require', result.outputFiles[0].text)(createRequire(import.meta.url));
