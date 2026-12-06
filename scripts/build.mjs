import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { context } from 'esbuild';

const OUT_DIR = 'dist';
const STATIC_FILES = [
  ['src/popup/popup.html', 'popup.html'],
  ['src/popup/popup.css', 'popup.css'],
  ['src/content/content.css', 'content.css'],
];

const { values: args } = parseArgs({ options: { watch: { type: 'boolean', default: false } } });

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

/** Copies the static assets and stamps the manifest with the package version. */
async function copyStaticAssets() {
  await cp('public', OUT_DIR, { recursive: true });
  await Promise.all(STATIC_FILES.map(([from, to]) => cp(from, `${OUT_DIR}/${to}`)));

  const [manifest, { version }] = await Promise.all([
    readJson('public/manifest.json'),
    readJson('package.json'),
  ]);
  await writeFile(`${OUT_DIR}/manifest.json`, JSON.stringify({ ...manifest, version }, null, 2));
}

await rm(OUT_DIR, { recursive: true, force: true });

const bundler = await context({
  entryPoints: {
    background: 'src/background/index.ts',
    content: 'src/content/index.ts',
    popup: 'src/popup/index.ts',
  },
  outdir: OUT_DIR,
  bundle: true,
  format: 'iife',
  target: 'chrome116',
  sourcemap: args.watch ? 'inline' : false,
  logLevel: 'info',
  plugins: [
    {
      name: 'copy-static-assets',
      setup(build) {
        build.onEnd(copyStaticAssets);
      },
    },
  ],
});

if (args.watch) {
  await bundler.watch();
} else {
  await bundler.rebuild();
  await bundler.dispose();
}
