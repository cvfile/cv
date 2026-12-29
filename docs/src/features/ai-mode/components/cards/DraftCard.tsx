// The draft the assistant wrote into the builder: its sections, its length and language, the lines that differ
// from the PDF in each direction, and a link to the editor where the visitor reviews it before Build.

import { MARKDOWN_FIELD_ID } from '../../../create/draftEditor.ts';

export interface DraftResult {
  written: boolean;
  language: string;
  lines: number;
  headings: string[];
  linesNotInPdf: string[];
  pdfLinesNotInDraft: string[];
}

function LineWarning({ label, lines }: { label: string; lines: string[] }) {
  if (!lines.length) {
    return null;
  }
  return (
    <div className="ai-card__warn">
      <p className="ai-card__text">{label}</p>
      <ul className="ai-card__list">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
    </div>
  );
}

export function DraftCard({ draft }: { draft: DraftResult }) {
  return (
    <section className="ai-card" aria-label="Markdown draft">
      <p className="ai-card__head">
        <span className="ai-mark ai-mark--verified">Draft written</span>
        <span className="ai-card__meta">{draft.lines} lines · {draft.headings.length} headings · {draft.language}</span>
      </p>
      <p className="ai-card__text">{draft.headings.map((heading) => heading.replace(/^#+\s*/, '')).join(' · ')}</p>
      <LineWarning label="Check these lines, the PDF does not show them:" lines={draft.linesNotInPdf} />
      <LineWarning label="The draft leaves out these lines of the PDF:" lines={draft.pdfLinesNotInDraft} />
      <a className="ai-card__action" href={`#${MARKDOWN_FIELD_ID}`}>Review in the editor</a>
    </section>
  );
}
