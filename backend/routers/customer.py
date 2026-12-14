"""Public Brew Buddy conversation endpoint."""

from fastapi import APIRouter, Request, Response

from backend.schemas import CustomerChatRequest, CustomerChatResponse, RequestError
from backend.services import chatbot_service


router = APIRouter(prefix="/customer", tags=["Customer"])


@router.post("/chat", response_model=CustomerChatResponse, responses={
    422: {"model": RequestError, "description": "Invalid question"},
    413: {"model": RequestError, "description": "Request body too large"},
    429: {"model": CustomerChatResponse | RequestError, "description": "Provider or local request limit"},
    502: {"model": CustomerChatResponse, "description": "Response unavailable"},
    503: {"model": CustomerChatResponse, "description": "Service unavailable"},
    500: {"model": CustomerChatResponse, "description": "Unexpected error"},
})
def chat(payload: CustomerChatRequest, request: Request, response: Response) -> CustomerChatResponse:
    """Answer one question in strict mode and return only the customer-facing text."""
    request.app.state.customer_limiter.check(request)
    result = chatbot_service.chat(payload.question, "strict")
    response.status_code = chatbot_service.http_status(result)
    return CustomerChatResponse(answer=result.answer)
