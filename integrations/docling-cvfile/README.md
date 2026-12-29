# docling-cvfile

Convert [`.cv` resume files](https://cvfile.org/spec/) with [Docling](https://github.com/docling-project/docling).

A `.cv` file is a PDF/A-3u that embeds its text as Markdown or HTML. `CvDocumentConverter` gives that text to Docling's Markdown or HTML backend. The `DoclingDocument` keeps the author's words and structure, and the conversion needs no layout or OCR model.

## Install

```bash
pip install docling-cvfile
```

The package depends on `docling-slim` with its Markdown and HTML formats. To convert ordinary PDFs through the same converter, also install `docling`.

## Use

```python
from docling_cvfile import CvDocumentConverter

converter = CvDocumentConverter()
result = converter.convert("resume.cv")
print(result.document.export_to_markdown())
```

A file that is not a `.cv` goes to Docling unchanged, so one converter handles a mixed folder:

```python
from pathlib import Path

for result in converter.convert_all(Path("applications").iterdir()):
    print(result.document.export_to_markdown())
```

Pass your own `DocumentConverter` to keep its options: `CvDocumentConverter(my_converter)`. A URL goes to Docling, which reads a remote `.cv` as a PDF. Download it first to read its embedded text.

## Untrusted files

Each `.cv` file passes `cvfile.validate()` before anything is read from it. Active content, encryption, an integrity mismatch or an oversized payload raises `ValueError` with the issue codes. `CvDocumentConverter(verify=False)` skips the check for files you produced yourself.

Validation does not compare the embedded text with the visible PDF. The author writes both.

## License

Apache 2.0
