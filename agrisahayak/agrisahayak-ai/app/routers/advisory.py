from fastapi import APIRouter, Depends

from app.deps import Services, get_services
from app.schemas import AdvisoryRequest, AdvisoryResponse

router = APIRouter(tags=["advisory"])


@router.post("/advisory", response_model=AdvisoryResponse)
async def advisory(body: AdvisoryRequest, services: Services = Depends(get_services)):
    return await services.advisor.advise(body)
