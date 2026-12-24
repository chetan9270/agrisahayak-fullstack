from fastapi import APIRouter, Depends

from app.deps import Services, get_services
from app.schemas import ChatRequest, ChatResponse

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, services: Services = Depends(get_services)):
    return ChatResponse(answer=await services.advisor.chat(body.question))
