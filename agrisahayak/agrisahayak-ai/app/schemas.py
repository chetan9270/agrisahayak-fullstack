from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Language = Literal["English", "Hindi", "Marathi"]


class Strict(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class ChatRequest(Strict):
    question: str = Field(min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    answer: str


class FarmContext(Strict):
    crop: str = Field(min_length=1, max_length=60)
    growthStage: str = Field(min_length=1, max_length=60)
    district: str = Field(min_length=1, max_length=80)
    state: str = Field(min_length=1, max_length=80)
    language: Language


class AdvisoryRequest(FarmContext):
    question: str = Field(min_length=1, max_length=2000)


class Source(BaseModel):
    sourceId: str
    title: str
    filename: str
    page: int
    score: float
    excerpt: str


class AdvisoryResponse(BaseModel):
    answer: str
    language: Language
    evidenceStatus: Literal["sufficient", "insufficient"]
    reason: Literal["no_relevant_passages", "model_reported_insufficient",
                    "unverified_quantity", "wrong_language"] | None = None
    sources: list[Source]
    missingContext: list[str]


class Prediction(BaseModel):
    disease: str
    score: float | None      # null when the model gives no real score


class LeafResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    status: Literal["prediction", "uncertain", "unsupported_crop"]
    crop: str
    supportedCrops: list[str]
    modelVersion: str | None
    predictions: list[Prediction]
    message: str
    visibleSymptoms: str | None = None


class TranscribeResponse(BaseModel):
    transcript: str
    language: Language


class VoiceResponse(BaseModel):
    transcript: str
    advisory: AdvisoryResponse
    answerAudioBase64: str | None = None   # WAV, only when speak=true


class SynthesizeRequest(Strict):
    text: str = Field(min_length=1, max_length=1000)
    language: Language
