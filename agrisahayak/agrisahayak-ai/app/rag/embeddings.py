from app.errors import unavailable


def load_embeddings(model_name: str, local_only: bool = True):
    try:
        from langchain_huggingface import HuggingFaceEmbeddings

        return HuggingFaceEmbeddings(
            model_name=model_name,
            model_kwargs={"device": "cpu", "local_files_only": local_only},
            encode_kwargs={"normalize_embeddings": True},
        )
    except Exception:
        raise unavailable("embeddings_unavailable",
                          "Embedding model is not installed. Run scripts/build_index.py once.") from None
