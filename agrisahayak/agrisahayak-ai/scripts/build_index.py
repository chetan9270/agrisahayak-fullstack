"""Usage: python -m scripts.build_index [--ocr]"""
import argparse
import sys

from app.config import get_settings
from app.rag.chunking import split_pages
from app.rag.embeddings import load_embeddings
from app.rag.index_store import VectorIndex
from app.rag.pdf_loader import load_pdf


def main() -> int:
    settings = get_settings()
    parser = argparse.ArgumentParser()
    parser.add_argument("--ocr", action="store_true", default=settings.ocr_enabled)
    args = parser.parse_args()

    files = sorted(p for p in settings.documents_dir.rglob("*") if p.suffix.lower() == ".pdf")
    if not files:
        print(f"No PDFs found in {settings.documents_dir.resolve()}")
        return 1
    pages = []
    for path in files:
        docs, report = load_pdf(path, args.ocr, settings.ocr_languages, settings.tesseract_cmd)
        print(f"{report.filename}: {report.indexed_pages}/{report.total_pages} pages usable")
        if report.ocr_pages:
            print(f"  OCR used on pages {report.ocr_pages} (check the text quality)")
        if report.unreadable_pages:
            print(f"  WARNING unreadable or empty pages: {report.unreadable_pages}")
        if report.error:
            print(f"  WARNING {report.error}")
        pages.extend(docs)
    if not pages:
        print("Nothing to index. The existing index was not changed.")
        return 1
    chunks = split_pages(pages, settings.chunk_size, settings.chunk_overlap)
    embeddings = load_embeddings(settings.embedding_model, local_only=False)
    VectorIndex.build(chunks, embeddings).save(settings.index_dir, settings.embedding_model)
    print(f"Saved {len(chunks)} chunks to {settings.index_dir.resolve()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
