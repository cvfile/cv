/**
 * Builds a .cv with real BGE-M3 embeddings, computed on this machine (the
 * first run downloads the 2.3 GB model). It is the fixture of `cv search` and
 * the sample file of cvfile.org.
 *
 * Usage: pnpm --filter @cvfile/embed exec tsx examples/build-with-real-embeddings.ts
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extract, pack } from '@cvfile/sdk';
import { embed } from '../src/embed.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..', '..');
const sdkExamples = join(repoRoot, 'packages', 'sdk-js', 'examples');
const outputs = [
  join(here, 'out', 'jane-doe-with-bge-m3.cv'),
  join(repoRoot, 'docs', 'public', 'samples-src', 'jane-doe.cv'),
];

async function main(): Promise<void> {
  const md = await readFile(join(sdkExamples, 'jane-doe.md'), 'utf8');
  const html = await readFile(join(sdkExamples, 'jane-doe.html'), 'utf8');
  const pdfBytes = await readFile(join(sdkExamples, 'out', 'jane-doe.pdf'));
  const { payloads } = await extract(await readFile(join(sdkExamples, 'out', 'jane-doe.cv')));
  const jsonResume = payloads.find((payload) => payload.name === 'resume.json');
  if (!jsonResume) throw new Error('jane-doe.cv has no resume.json: run build-jane-doe.ts first');

  process.stdout.write('embedding markdown with BAAI/bge-m3…\n');
  const payload = await embed(md);
  process.stdout.write(`  ${payload.spaces[0]?.chunks.length} chunks, ${payload.spaces[0]?.dimension}-dim\n`);

  // Pass the parsed payload (not pre-encoded bytes) so pack() can emit the
  // cv:embeddings space summaries into the XMP metadata.
  const cvBytes = await pack({
    pdf: pdfBytes,
    markdown: md,
    html,
    json: JSON.parse(new TextDecoder().decode(jsonResume.bytes)),
    embeddings: payload,
    metadata: {
      primaryLanguage: 'en',
      primaryPayload: 'resume.md',
      generator: 'cv-embed-real-bge-m3',
      integrity: 'sha-256',
    },
  });

  for (const output of outputs) {
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, cvBytes);
    process.stdout.write(`wrote ${output} (${cvBytes.length} bytes)\n`);
  }
}

main().catch((err) => {
  process.stderr.write(`error: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
