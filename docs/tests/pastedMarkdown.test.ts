// Copies from Word, Google Docs, LinkedIn and a code editor, as each puts them on the clipboard.

import { describe, expect, it } from 'vitest';
import { hasStructure, htmlToMarkdown } from '../src/features/create/pastedMarkdown.ts';

describe('htmlToMarkdown', () => {
  it('reads a Google Docs copy', async () => {
    const html = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><h1 dir="ltr">'
      + '<span style="font-weight:700">Maya Cohen</span></h1><p dir="ltr"><span style="font-weight:700">Senior</span>'
      + '<span style="font-weight:400"> data engineer, maya_cohen@example.com</span></p><ul><li dir="ltr"><p dir="ltr">'
      + '<span>Kafka</span></p></li><li dir="ltr"><p dir="ltr"><span>Go</span></p></li></ul></b>';
    expect(await htmlToMarkdown(html))
      .toBe('# Maya Cohen\n\n**Senior** data engineer, maya_cohen@example.com\n\n- Kafka\n- Go');
  });

  it('reads a Word copy, whose bullets are text', async () => {
    const bullet = '<span style=\'mso-list:Ignore\'>·<span>&nbsp;&nbsp;</span></span>';
    const html = '<html><head><style>p{}</style></head><body><h2>Expérience</h2>'
      + `<p class=MsoListParagraphCxSpFirst style='mso-list:l0'><![if !supportLists]>${bullet}<![endif]>40 services</p>`
      + `<p class=MsoListParagraphCxSpLast style='mso-list:l0'>${bullet}Coûts réduits de 30&nbsp;%</p></body></html>`;
    expect(await htmlToMarkdown(html)).toBe('## Expérience\n\n- 40 services\n- Coûts réduits de 30 %');
  });

  it('keeps one copy of a LinkedIn line and drops a script link', async () => {
    const html = '<div><strong><span aria-hidden="true">Lead</span><span class="visually-hidden">Lead</span></strong> '
      + '<a href="https://x.example">site</a> <a href="javascript:alert(1)">bad</a></div>';
    expect(await htmlToMarkdown(html)).toBe('**Lead** [site](https://x.example) bad');
  });
});

describe('hasStructure', () => {
  it('leaves Markdown source copied from a code editor as it is', () => {
    expect(hasStructure('<div style="font-weight: normal"><div><span style="font-weight: bold"># Maya</span></div></div>')).toBe(false);
  });
});
