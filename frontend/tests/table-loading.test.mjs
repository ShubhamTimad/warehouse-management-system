import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = await mkdtemp(path.join(tmpdir(), 'wms-table-loading-'));
try {
  const output = path.join(directory, 'checks.mjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import assert from 'node:assert/strict';
        import { AdminTableEmptyRow, AdminTableLoadingRow, DetailPageHeader } from './src/components/layout/admin-ui';
        import { PageLoader } from './src/components/ui/page-loader';
        const render = row => renderToStaticMarkup(<table><tbody>{row}</tbody></table>);
        const header = renderToStaticMarkup(<DetailPageHeader title="BIN_01" onBack={() => {}} />);
        assert.match(header, /app-detail-page-header flex flex-wrap items-center justify-between/);
        assert.ok(header.indexOf('BIN_01') < header.indexOf('aria-label="Back"'));
        const loading = render(<AdminTableEmptyRow colSpan={5}><PageLoader compact /></AdminTableEmptyRow>);
        assert.match(loading, /role="status"/);
        assert.match(loading, /aria-busy="true"/);
        assert.match(loading, /colSpan="5"/i);
        assert.doesNotMatch(loading, /No Data Found/);
        const empty = render(<AdminTableEmptyRow colSpan={5} />);
        assert.match(empty, /No Data Found/);
        assert.doesNotMatch(empty, /aria-busy/);
        const dedicated = render(<AdminTableLoadingRow colSpan={3} />);
        assert.match(dedicated, /role="status"/);
        assert.doesNotMatch(dedicated, /No Data Found/);
        console.log('PASS: loading row shows spinner, completed empty list shows No Data Found, dedicated loader remains supported.');
      `,
      resolveDir: frontend,
      loader: 'tsx',
    },
    outfile: output,
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    alias: { '@': path.join(frontend, 'src') },
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    write: false,
  }).then(async result => writeFile(output, result.outputFiles[0].contents));
  await import(pathToFileURL(output).href);
} finally {
  await rm(directory, { recursive: true, force: true });
}
