import {build} from 'esbuild';
import {copyFile, mkdir} from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve(process.env.PUBLIC_DOCUMENT_DIR || 'deploy/documents');
await mkdir(out,{recursive:true});
await build({
  entryPoints:['scripts/document-renderer.ts'],
  platform:'node',format:'esm',bundle:true,target:'node24',
  outfile:path.join(out,'document-renderer.mjs'),
  banner:{js:"import {createRequire as requireFactory} from 'node:module';const require=requireFactory(import.meta.url);"},
});
await copyFile(path.resolve(process.env.DIST_DIR||'dist','.seo-template.html'),path.join(out,'template.html'));
