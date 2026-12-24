import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from langchain_core.documents import Document
from pypdf import PdfReader

MIN_LETTERS = 80
NOISE = re.compile(r"https?://\S+|www\.\S+|\b\d{1,2}/\d{1,2}/\d{2,4},?(\s*\d{1,2}:\d{2}\s*(AM|PM)?)?|\bPage \d+( of \d+)?\b|^\s*\d+\s*(/\s*\d+)?\s*$", re.I)


@dataclass
class Report:
    filename: str
    total_pages: int = 0
    indexed_pages: int = 0
    ocr_pages: list[int] = field(default_factory=list)
    unreadable_pages: list[int] = field(default_factory=list)
    error: str = ""


def _clean(raw: list[str]) -> list[str]:
    """Remove URLs, dates, page numbers and lines repeated across most pages."""
    pages = [[NOISE.sub("", line).strip() for line in text.splitlines()] for text in raw]
    counts = Counter(line for lines in pages for line in set(lines) if line)
    repeated = {l for l, n in counts.items() if len(pages) >= 3 and n >= max(3, 0.6 * len(pages))}
    return ["\n".join(l for l in lines if l and l not in repeated) for lines in pages]


def _readable(text: str) -> bool:
    # str.isalpha() excludes Devanagari vowel signs, so count the block explicitly.
    return sum(c.isalpha() or "\u0900" <= c <= "\u097F" for c in text) >= MIN_LETTERS


def _ocr(path: Path, page_index: int, languages: str, tesseract_cmd: str) -> str:
    import pypdfium2
    import pytesseract

    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    pdf = pypdfium2.PdfDocument(str(path))
    try:
        image = pdf[page_index].render(scale=300 / 72).to_pil()
        return pytesseract.image_to_string(image, lang=languages, timeout=120)
    finally:
        pdf.close()


def load_pdf(path: Path, ocr: bool = False, languages: str = "eng", tesseract_cmd: str = "") -> tuple[list[Document], Report]:
    report = Report(path.name)
    try:
        reader = PdfReader(path)
        raw = [page.extract_text() or "" for page in reader.pages]
        title = (reader.metadata.title if reader.metadata else None) or path.stem.replace("_", " ")
    except Exception as exc:
        report.error = f"Cannot read PDF ({type(exc).__name__}). Is it encrypted or damaged?"
        return [], report

    report.total_pages = len(raw)
    documents = []
    for number, text in enumerate(_clean(raw), start=1):
        if not _readable(text) and ocr:
            try:
                text = _clean([_ocr(path, number - 1, languages, tesseract_cmd)])[0]
                if _readable(text):
                    report.ocr_pages.append(number)
            except Exception as exc:
                report.error = f"OCR failed ({type(exc).__name__}). Check the Tesseract setup."
        if _readable(text):
            documents.append(Document(page_content=text, metadata={"title": str(title), "filename": path.name, "page": number}))
        else:
            report.unreadable_pages.append(number)
    report.indexed_pages = len(documents)
    if not documents and not report.error:
        report.error = "No usable text: the PDF appears to contain only images or website headers/footers. Try --ocr."
    return documents, report
