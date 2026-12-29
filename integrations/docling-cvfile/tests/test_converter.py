"""Conversion of real .cv fixtures through Docling's Markdown and HTML backends."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path

import pytest
from cvfile import extract_markdown, pack
from docling.datamodel.base_models import DocumentStream
from pypdf import PdfWriter

from docling_cvfile import CvDocumentConverter

ROOT = Path(__file__).parents[3]
UNICODE = ROOT / "integrations" / "tests" / "fixtures" / "unicode.cv"
MALICIOUS = ROOT / "spec" / "test-vectors" / "malicious" / "js-action.cv"


@pytest.fixture(scope="module")
def converter() -> CvDocumentConverter:
    return CvDocumentConverter()


def words(markdown: str) -> str:
    return "".join(character for character in markdown if character.isalnum())


def test_a_path_and_a_stream_keep_the_embedded_text(converter: CvDocumentConverter) -> None:
    data = UNICODE.read_bytes()
    results = converter.convert_all([UNICODE, DocumentStream(name="unicode.cv", stream=BytesIO(data))])
    for result in results:
        assert words(result.document.export_to_markdown()) == words(extract_markdown(data))


def test_an_html_primary_payload(converter: CvDocumentConverter, tmp_path: Path) -> None:
    page = PdfWriter()
    page.add_blank_page(width=595, height=842)
    pdf = BytesIO()
    page.write(pdf)
    metadata = {"primary_language": "fr", "primary_payload": "resume.html"}
    path = tmp_path / "html.cv"
    path.write_bytes(pack(pdf=pdf.getvalue(), html="<h1>Éloïse</h1><p>Lyon</p>", metadata=metadata))
    assert "Éloïse" in converter.convert(path).document.export_to_markdown()


def test_another_format_goes_to_docling(converter: CvDocumentConverter, tmp_path: Path) -> None:
    path = tmp_path / "notes.md"
    path.write_text("# Notes\n", encoding="utf-8")
    assert "Notes" in converter.convert(path).document.export_to_markdown()


def test_active_content_is_refused(converter: CvDocumentConverter) -> None:
    with pytest.raises(ValueError, match="javascript"):
        converter.convert(MALICIOUS)
