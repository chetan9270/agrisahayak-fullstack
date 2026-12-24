"""FAISS index plus JSON metadata. No pickle files are written or loaded."""
import hashlib
import json
import os
from pathlib import Path

import faiss
import numpy as np
from langchain_core.documents import Document

from app.errors import unavailable

INDEX_FILE, META_FILE = "index.faiss", "chunks.json"


def _write(path: Path, data: bytes) -> None:
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_bytes(data)
    os.replace(temp, path)


class VectorIndex:
    def __init__(self, index, chunks: list[Document]):
        self.index, self.chunks = index, chunks

    @classmethod
    def build(cls, chunks: list[Document], embeddings) -> "VectorIndex":
        vectors = np.asarray(embeddings.embed_documents([c.page_content for c in chunks]), dtype="float32")
        faiss.normalize_L2(vectors)
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)
        return cls(index, chunks)

    def save(self, directory: Path, model_name: str) -> None:
        directory.mkdir(parents=True, exist_ok=True)
        data = faiss.serialize_index(self.index).tobytes()  # also works with non-ASCII Windows paths
        meta = {
            "embeddingModel": model_name,
            "indexSha256": hashlib.sha256(data).hexdigest(),
            "chunks": [{"text": c.page_content, "metadata": c.metadata} for c in self.chunks],
        }
        _write(directory / INDEX_FILE, data)
        _write(directory / META_FILE, json.dumps(meta, ensure_ascii=False).encode("utf-8"))

    @classmethod
    def load(cls, directory: Path, model_name: str) -> "VectorIndex":
        try:
            meta = json.loads((directory / META_FILE).read_text(encoding="utf-8"))
            data = (directory / INDEX_FILE).read_bytes()
            if hashlib.sha256(data).hexdigest() != meta["indexSha256"]:
                raise ValueError("checksum")
            if meta["embeddingModel"] != model_name:
                raise ValueError("model")
            index = faiss.deserialize_index(np.frombuffer(data, dtype="uint8"))
            chunks = [Document(page_content=c["text"], metadata=c["metadata"]) for c in meta["chunks"]]
        except Exception:
            raise unavailable("index_unavailable",
                              "Document index is missing or invalid. Run scripts/build_index.py.") from None
        return cls(index, chunks)

    def search(self, vector: list[float], k: int) -> list[tuple[Document, float]]:
        query = np.asarray([vector], dtype="float32")
        faiss.normalize_L2(query)
        scores, ids = self.index.search(query, min(k, self.index.ntotal))
        return [(self.chunks[i], float(s)) for i, s in zip(ids[0], scores[0]) if i >= 0]
