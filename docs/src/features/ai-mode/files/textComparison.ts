// How a text written from a resume compares with the PDF it came from: the lines whose words the PDF does not
// hold, and the web and email addresses it gives that the PDF does not. The viewer uses it to flag a
// Markdown copy that says something the PDF does not show, such as a planted instruction, and the builder
// to refuse an AI draft that adds an address the PDF lacks. The builder also compares the other way, since a
// draft that drops the contact line of a resume reads as complete.

const ADDRESS = /\b(?:https?:\/\/|www\.)[^\s<>()\]]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;
const EMAIL = /@/;
const MIN_WORD_CHARS = 4;
const MIN_LINE_WORDS = 4;
const MIN_PDF_LINE_WORDS = 2;
const FOREIGN_LINE_SHARE = 0.6;
const MAX_REPORTED = 12;
const REPORTED_CHARS = 160;

export interface TextComparison {
  // The text agrees with the PDF: no line and no address of it is missing there.
  consistent: boolean;
  linesNotInPdf: string[];
  addressesNotInPdf: string[];
}

export interface MissingFromDraft {
  emails: string[];
  lines: string[];
}

// Words as compared: lower case, accents and ligatures unfolded, four letters or more.
export function contentWords(text: string): string[] {
  const plain = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  return (plain.match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length >= MIN_WORD_CHARS);
}

const normalizedAddress = (address: string) =>
  address.toLowerCase().replace(/^https?:\/\//, '').replace(/[/.,;:]+$/, '');

export function addressesIn(text: string): string[] {
  return [...new Set((text.match(ADDRESS) ?? []).map(normalizedAddress))];
}

function markdownLines(markdown: string): string[] {
  return markdown.split('\n')
    .map((line) => line.replace(/^[#>*\-\d.\s]+/, '').replace(/[*_`[\]()]/g, ' ').trim())
    .filter(Boolean);
}

// The lines of which most words are absent from a text. Shorter lines than `minWords` say too little to judge.
function linesAbsentFrom(lines: string[], text: string, minWords: number): string[] {
  const known = new Set(contentWords(text));
  return lines.filter((line) => {
    const words = contentWords(line);
    const absent = words.filter((word) => !known.has(word)).length;
    return words.length >= minWords && absent / words.length >= FOREIGN_LINE_SHARE;
  });
}

function addressesAbsentFrom(addresses: string[], text: string): string[] {
  const flat = text.toLowerCase().replace(/\s+/g, '');
  return addresses.filter((address) => !flat.includes(address));
}

const reported = (lines: string[]) => lines.slice(0, MAX_REPORTED).map((line) => line.slice(0, REPORTED_CHARS));

export function compareWithPdf(text: string, pdfText: string): TextComparison {
  const linesNotInPdf = linesAbsentFrom(markdownLines(text), pdfText, MIN_LINE_WORDS);
  const addressesNotInPdf = addressesAbsentFrom(addressesIn(text), pdfText);
  return {
    consistent: linesNotInPdf.length === 0 && addressesNotInPdf.length === 0,
    linesNotInPdf: reported(linesNotInPdf),
    addressesNotInPdf: addressesNotInPdf.slice(0, MAX_REPORTED),
  };
}

// What the PDF says and the draft leaves out.
export function missingFromDraft(draft: string, pdfText: string): MissingFromDraft {
  const pdfLines = pdfText.split('\n').map((line) => line.trim()).filter(Boolean);
  const emails = addressesIn(pdfText).filter((address) => EMAIL.test(address));
  return {
    emails: addressesAbsentFrom(emails, draft),
    lines: reported(linesAbsentFrom(pdfLines, draft, MIN_PDF_LINE_WORDS)),
  };
}
