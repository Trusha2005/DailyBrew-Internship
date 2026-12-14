"""Chat and mode discovery endpoints."""

from fastapi import APIRouter, Request, Response

from backend.schemas import ChatRequest, ChatResponse, RequestError
from backend.services import chatbot_service


router = APIRouter(tags=["Chat"])


@router.post("/admin/chat", response_model=ChatResponse)
@router.post(
    "/chat",
    response_model=ChatResponse,
    responses={
        422: {"model": RequestError, "description": "Invalid question or mode"},
        429: {"model": ChatResponse, "description": "Groq rate limit"},
        502: {"model": ChatResponse, "description": "Provider response failed"},
        503: {"model": ChatResponse, "description": "Chat service temporarily unavailable"},
        500: {"model": ChatResponse, "description": "Unexpected chatbot error"},
    },
)
def chat(payload: ChatRequest, request: Request, response: Response) -> ChatResponse:
    """Answer a question and return measured usage, latency, and response status."""
    # FastAPI runs synchronous routes in its worker thread pool.
    request.app.state.admin_chat_limiter.check(request)
    result = chatbot_service.chat(payload.question, payload.mode)
    response.status_code = chatbot_service.http_status(result)
    return result


@router.get("/modes")
def modes():
    """List the original baseline, official strict mode, and optional hybrid mode."""
    return {
        "default_mode": "strict",
        "modes": [
            {"id": "baseline", "display_name": "Baseline",
             "description": "Original assignment chatbot. Sends the entire knowledge base.", "is_default": False},
            {"id": "strict", "display_name": "Brew Buddy Strict",
             "description": "Official improved chatbot. Uses only retrieved knowledge-base facts.", "is_default": True},
            {"id": "hybrid", "display_name": "Brew Buddy Hybrid",
             "description": "Optional enhancement. Allows labeled general coffee guidance.", "is_default": False},
        ],
    }
