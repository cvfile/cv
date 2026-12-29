// What the visitor pastes into the editor of /create/, as Markdown. A copy from Word, Google Docs or a web page
// puts HTML on the clipboard; its headings, lists, bold and links are kept. A copy with no such structure, such as
// Markdown source from a code editor, stays the plain text it is.

import type TurndownService from 'turndown';
import { isSafeHref } from './renderHtml.ts';

const STRUCTURE = /<(?:h[1-6]|ul|ol|li|strong|b|em|i|a)[\s>]|MsoListParagraph/i;
const HEADING = /^H[1-6]$/;
const BLOCK_CHILDREN = 'p, div, h1, h2, h3, h4, h5, h6, ul, ol, table';
const WORD_LIST_ITEM = /MsoListParagraph/;
const BOLD_WEIGHT = /font-weight:\s*(?:bold|[6-9]00)/i;
// Word draws its bullets as text beside the item, and LinkedIn repeats each line for screen readers.
const DUPLICATE_TEXT = /mso-list:\s*Ignore/i;

const attribute = (node: Node, name: string) => (node as Element).getAttribute(name) ?? '';

function insideHeading(node: Node): boolean {
  let parent = node.parentNode;
  while (parent && !HEADING.test(parent.nodeName)) {
    parent = parent.parentNode;
  }
  return parent !== null;
}

// Only what Markdown would read as markup is escaped, so an address such as jane_doe@example.com stays readable
// to a program that reads the Markdown as text.
function escapeMarkup(text: string): string {
  return text.replace(/[\\*`]/g, '\\$&').replace(/^(\s*)(#{1,6} |[-+>] )/, '$1\\$2');
}

function addRules(service: TurndownService): TurndownService {
  service.escape = escapeMarkup;
  service.remove(['head', 'title', 'style', 'script', 'meta']);
  service.addRule('duplicateText', {
    filter: (node) => DUPLICATE_TEXT.test(attribute(node, 'style')) || attribute(node, 'class').includes('visually-hidden'),
    replacement: () => '',
  });
  service.addRule('image', { filter: 'img', replacement: () => '' });
  service.addRule('wordListItem', {
    filter: (node) => node.nodeName === 'P' && WORD_LIST_ITEM.test(attribute(node, 'class')),
    replacement: (content) => `\n- ${content.trim()}\n`,
  });
  service.addRule('listItem', {
    filter: 'li',
    replacement: (content, node) => {
      const list = node.parentNode as Element | null;
      const position = list?.nodeName === 'OL' ? `${[...list.children].indexOf(node as Element) + 1}.` : '-';
      return `${position} ${content.trim().replace(/\n{2,}/g, '\n').replace(/\n/g, '\n  ')}\n`;
    },
  });
  service.addRule('bold', {
    filter: (node) => ['B', 'STRONG'].includes(node.nodeName)
      || (node.nodeName === 'SPAN' && BOLD_WEIGHT.test(attribute(node, 'style'))),
    replacement: (content, node) => {
      const text = content.trim();
      // Google Docs wraps the whole copy in one <b> of normal weight, and a heading is bold already.
      const plain = !text || insideHeading(node) || (node as Element).querySelector(BLOCK_CHILDREN)
        || /font-weight:\s*(?:normal|400)/i.test(attribute(node, 'style'));
      return plain ? content : content.replace(text, () => `**${text}**`);
    },
  });
  service.addRule('unsafeLink', {
    filter: (node) => node.nodeName === 'A' && !isSafeHref(attribute(node, 'href')),
    replacement: (content) => content,
  });
  return service;
}

let converter: Promise<TurndownService> | undefined;

// turndown loads on the first formatted paste only.
function loadConverter(): Promise<TurndownService> {
  converter ??= import('turndown').then(({ default: Turndown }) => addRules(new Turndown({
    headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*',
  })));
  return converter;
}

export const hasStructure = (html: string): boolean => STRUCTURE.test(html);

export async function htmlToMarkdown(html: string): Promise<string> {
  const markdown = (await loadConverter()).turndown(html);
  return markdown.replace(/\u00a0/g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

export function bindFormattedPaste(editor: HTMLTextAreaElement): void {
  editor.addEventListener('paste', async (event) => {
    const html = event.clipboardData?.getData('text/html') ?? '';
    if (!hasStructure(html)) {
      return;
    }
    event.preventDefault();
    const markdown = await htmlToMarkdown(html);
    editor.setRangeText(markdown, editor.selectionStart, editor.selectionEnd, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
