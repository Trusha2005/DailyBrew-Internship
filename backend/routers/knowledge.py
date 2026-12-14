"""Read-only knowledge-base search endpoint."""

from fastapi import APIRouter, HTTPException, Query

from backend.schemas import KnowledgeHealthResponse, KnowledgeResponse, RequestError, RetrievalRequest, RetrievalResponse
from backend.services import knowledge_service
from backend.services.knowledge_provenance import entry_origin


router = APIRouter(tags=["Knowledge base"])


@router.get("/knowledge", response_model=KnowledgeResponse, responses={
    422: {"model": RequestError, "description": "Invalid search or topic"},
    503: {"model": RequestError, "description": "Knowledge base unavailable"},
})
def knowledge(search: str = Query("", max_length=200), topic: str = Query("", max_length=100)):
    """Search by ID, topic, or text. The optional topic filter is an exact match."""
    try:
        entries = knowledge_service.search_entries(search, topic)
    except (OSError, ValueError):
        raise HTTPException(status_code=503, detail="Knowledge base is temporarily unavailable.") from None
    provenance = {entry.id: origin for entry in entries if (origin := entry_origin(entry))}
    return KnowledgeResponse(count=len(entries), entries=entries, provenance=provenance)


@router.get("/admin/knowledge/health", response_model=KnowledgeHealthResponse)
def health():
    """Validate the saved knowledge base and official references without changing files."""
    return knowledge_service.knowledge_health()


@router.post("/admin/knowledge/retrieve", response_model=RetrievalResponse)
def retrieve(payload: RetrievalRequest):
    """Run local intent detection and Smart Strict retrieval without a model call."""
    try:
        return knowledge_service.simulate_retrieval(payload.question)
    except (OSError, ValueError, KeyError, TypeError):
        raise HTTPException(status_code=503, detail="Knowledge retrieval is temporarily unavailable.") from None
