"""A Docling converter that reads a .cv file from the text it embeds."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from io import BytesIO
from pathlib import Path

from cvfile import ExtractedPayload, extract, is_cv_file, validate
from docling.datamodel.base_models import DocumentStream
from docling.datamodel.document import ConversionResult
from docling.document_converter import DocumentConverter

_EXTENSIONS = {"text/markdown": ".md", "text/html": ".html"}

Source = Path | str | DocumentStream


class CvDocumentConverter:
    """Convert ``.cv`` files from their primary payload and every other file with Docling.

    A ``.cv`` file is a PDF/A-3u that embeds its text as Markdown or HTML. This converter gives that text to
    Docling's Markdown or HTML backend, so the result keeps the author's words and structure and needs no layout
    or OCR model. A source that is not a ``.cv`` file goes to the wrapped ``DocumentConverter`` unchanged.

    Every ``.cv`` file passes ``cvfile.validate()`` first: active content, encryption, an integrity mismatch or an
    oversized payload raises ``ValueError`` with the issue codes. ``verify=False`` skips the check for files you
    produced yourself.
    """

    def __init__(self, converter: DocumentConverter | None = None, *, verify: bool = True) -> None:
        self.converter = converter or DocumentConverter()
        self.verify = verify

    def convert(self, source: Source) -> ConversionResult:
        """Convert one file, given as a path, a URL or a ``DocumentStream``."""
        named = _read(source)
        if named is None or not is_cv_file(named[1]):
            return self.converter.convert(source)
        name, data = named
        return self.converter.convert(self._embedded_text(name, data))

    def convert_all(self, sources: Iterable[Source]) -> Iterator[ConversionResult]:
        """Convert files one by one."""
        return (self.convert(source) for source in sources)

    def _embedded_text(self, name: str, data: bytes) -> DocumentStream:
        if self.verify:
            _verify(name, data)
        payload = _primary_payload(name, data)
        extension = _EXTENSIONS.get(payload.mime_type)
        if extension is None:
            raise ValueError(f"The primary payload of {name} has the type {payload.mime_type}, not Markdown or HTML.")
        return DocumentStream(name=Path(name).stem + extension, stream=BytesIO(payload.bytes_))


def _read(source: Source) -> tuple[str, bytes] | None:
    """The name and bytes of a local file or a stream, or None for a URL, which Docling fetches."""
    if isinstance(source, DocumentStream):
        return source.name, source.stream.getvalue()
    path = Path(source)
    return (path.name, path.read_bytes()) if path.is_file() else None


def _verify(name: str, data: bytes) -> None:
    report = validate(data)
    if not report.ok:
        codes = ", ".join(sorted({issue.code for issue in report.issues if issue.level == "error"}))
        raise ValueError(f"{name} is not a valid .cv file: {codes}")


def _primary_payload(name: str, data: bytes) -> ExtractedPayload:
    file = extract(data)
    for payload in file.payloads:
        if payload.name == file.metadata.primary_payload:
            return payload
    raise ValueError(f"{name} embeds no payload named {file.metadata.primary_payload}")
