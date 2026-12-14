"""Read-only metrics and answer review endpoints."""

from fastapi import APIRouter

from backend.services.analytics_service import evaluation


router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary")
def summary():
    """Read the official metrics, matched-pair comparison and quality review status."""
    return evaluation("official")


@router.get("/results")
def results():
    """Read the official question-by-question results and referenced knowledge entries."""
    return evaluation("official", include_results=True)


@router.get("/hybrid")
def hybrid():
    """Read the separate hybrid run and its question-by-question results."""
    return evaluation("hybrid", include_results=True)
