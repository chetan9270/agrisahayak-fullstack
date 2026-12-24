import base64
import re

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response

from app.deps import Services, get_services
from app.errors import AppError
from app.schemas import AdvisoryRequest, Language, SynthesizeRequest, TranscribeResponse, VoiceResponse
from app.services.audio import decode_audio
from app.services.speech import to_wav

router = APIRouter(tags=["voice"])


async def _transcript(audio: UploadFile, language: str, services: Services) -> str:
    try:
        data = await audio.read(services.settings.max_audio_bytes + 1)
        samples = await services.ml.thread(decode_audio, data, services.settings)
        wav = to_wav(samples)
        return await services.llm_limit.coroutine(lambda: services.gemini.transcribe(wav, language))
    finally:
        await audio.close()


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(audio: UploadFile = File(...), language: Language = Form(...),
                     services: Services = Depends(get_services)):
    return TranscribeResponse(transcript=await _transcript(audio, language, services), language=language)


@router.post("/voice", response_model=VoiceResponse)
async def voice(audio: UploadFile = File(...),
                crop: str = Form(..., min_length=1, max_length=60),
                growthStage: str = Form(..., min_length=1, max_length=60),
                district: str = Form(..., min_length=1, max_length=80),
                state: str = Form(..., min_length=1, max_length=80),
                language: Language = Form(...),
                speak: bool = Form(False),
                services: Services = Depends(get_services)):
    transcript = await _transcript(audio, language, services)
    if len(transcript) > 2000:
        raise AppError(422, "transcript_too_long", "Please ask a shorter question.")
    request = AdvisoryRequest(crop=crop, growthStage=growthStage, district=district,
                              state=state, language=language, question=transcript)
    advice = await services.advisor.advise(request)
    spoken = None
    if speak:
        text = re.sub(r"\s*\[S\d+\]", "", advice.answer)[:1000]
        try:
            wav = await services.llm_limit.coroutine(lambda: services.gemini.speak(text))
            spoken = base64.b64encode(wav).decode()
        except AppError:
            pass  # the written answer is still useful without audio
    return VoiceResponse(transcript=transcript, advisory=advice, answerAudioBase64=spoken)


@router.post("/synthesize", response_class=Response,
             responses={200: {"content": {"audio/wav": {}}}})
async def synthesize(body: SynthesizeRequest, services: Services = Depends(get_services)):
    audio = await services.llm_limit.coroutine(lambda: services.gemini.speak(body.text))
    return Response(audio, media_type="audio/wav")
