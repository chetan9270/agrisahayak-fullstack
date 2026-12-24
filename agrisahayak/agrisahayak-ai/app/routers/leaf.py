from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.deps import Services, get_services
from app.schemas import Language, LeafResponse

router = APIRouter(tags=["leaf"])


@router.post("/leaf-analysis", response_model=LeafResponse)
async def leaf_analysis(image: UploadFile = File(...), crop: str = Form(..., min_length=1, max_length=60),
                        language: Language = Form("English"),
                        services: Services = Depends(get_services)):
    try:
        data = await image.read(services.settings.max_image_bytes + 1)
        return await services.vision.analyze(data, crop.strip(), language)
    finally:
        await image.close()  # deletes any spooled temporary file
