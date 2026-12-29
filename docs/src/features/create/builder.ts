// The builder of /create/: the text the visitor pastes and their PDF, packed in the browser into one .cv file
// with its HTML copy. The dropped PDF is shared with the AI mode's draft assistant, which reads its text in
// the page; nothing reaches cvfile.org.

import { pack } from '@cvfile/sdk';
import { droppedPdf } from '../ai-mode/files/droppedFiles.ts';
import { countBuildAfterDraft } from '../ai-mode/siteEvents.ts';
import { bindDropzone, downloadBytes } from './dropzone.ts';
import { bindFormattedPaste } from './pastedMarkdown.ts';
import { firstHeading, renderHtml } from './renderHtml.ts';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function bindPdf() {
  const zone = byId('pdf-drop');
  const label = byId('pdf-label');
  bindDropzone(zone, byId<HTMLInputElement>('pdf-picker'), async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    droppedPdf.set({ name: file.name, bytes });
    label.textContent = `${file.name} (${(bytes.length / 1024).toFixed(1)} KB)`;
    zone.classList.add('loaded');
  });
}

function bindText() {
  const editor = byId<HTMLTextAreaElement>('md-text');
  bindFormattedPaste(editor);
  bindDropzone(editor, byId<HTMLInputElement>('md-picker'), async (file) => {
    editor.value = await file.text();
  });
}

async function packCv(pdf: Uint8Array, markdown: string): Promise<Uint8Array> {
  const lang = byId<HTMLInputElement>('lang').value.trim() || 'en';
  const html = await renderHtml(markdown, firstHeading(markdown), lang);
  return pack({
    pdf,
    markdown,
    html,
    metadata: { primaryLanguage: lang, primaryPayload: 'resume.md', generator: 'cvfile.org/create', integrity: 'sha-256' },
  });
}

function outputName(): string {
  const name = (byId<HTMLInputElement>('filename').value.trim() || 'resume.cv').replace(/[^a-zA-Z0-9._-]/g, '_');
  return name.endsWith('.cv') ? name : `${name}.cv`;
}

function bindBuild() {
  const button = byId<HTMLButtonElement>('build');
  const status = byId('status');
  button.addEventListener('click', async () => {
    const pdf = droppedPdf.get();
    const markdown = byId<HTMLTextAreaElement>('md-text').value.trim();
    if (!pdf || !markdown) {
      status.textContent = markdown ? 'Add your PDF first.' : 'Paste your resume first.';
      return;
    }
    button.disabled = true;
    try {
      status.textContent = 'Packing .cv…';
      const bytes = await packCv(pdf.bytes, markdown);
      downloadBytes(bytes, outputName());
      countBuildAfterDraft();
      status.textContent = `Done. Packed PDF + Markdown + HTML into ${(bytes.length / 1024).toFixed(1)} KB.`;
    } catch (error) {
      status.textContent = `Failed: ${(error as Error).message}`;
    } finally {
      button.disabled = false;
    }
  });
}

export function startBuilder() {
  bindPdf();
  bindText();
  bindBuild();
}
