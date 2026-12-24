from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter


def split_pages(pages: list[Document], size: int, overlap: int) -> list[Document]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=size, chunk_overlap=overlap,
        separators=["\n\n", "\n", "। ", ". ", "? ", " ", ""],
        keep_separator="end",
    )
    return splitter.split_documents(pages)  # never crosses a page boundary
