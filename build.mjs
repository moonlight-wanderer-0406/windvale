import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';

const [template, css, license, result] = await Promise.all([
  readFile('src/index.html', 'utf8'),
  readFile('src/style.css', 'utf8'),
  readFile('node_modules/three/LICENSE', 'utf8'),
  build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false,
    format: 'iife', target: ['chrome110', 'firefox115', 'safari16.4'], loader:{'.png':'dataurl'},
    plugins:[{name:'pack-blender-assets',setup(builder){
      builder.onLoad({filter:/\.glb$/},async({path})=>({contents:gzipSync(await readFile(path)),loader:'binary'}));
    }}] }),
]);

const page = template.replace('<!-- STYLE -->', () => `<style>${css}</style>`)
  .replace('<!-- SCRIPT -->', () => `<script>${result.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
await mkdir('dist', { recursive: true });
await writeFile('dist/Windvale.html', page.replace('<meta charset="utf-8">', () => `<meta charset="utf-8">\n<!-- Three.js\n${license.trim()}\n-->`));
