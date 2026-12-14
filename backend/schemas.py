"""Request validation and response contracts for the React client."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from safety_handler import MAX_QUESTION_LENGTH


ChatMode = Literal["baseline", "strict", "hybrid"]


class CustomerChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(
        strict=True, min_length=1, max_length=MAX_QUESTION_LENGTH,
        examples=["How do I make cold brew at home?"],
    )
    @field_validator("question")
    @classmethod
    def question_has_text(cls, value: str) -> str:
        question = value.strip()
        if not question:
            raise ValueError("Enter a question.")
        return question


class CustomerChatResponse(BaseModel):
    answer: str | None


class ChatRequest(CustomerChatRequest):
    mode: ChatMode = "strict"


class ChatResponse(BaseModel):
    question: str
    answer: str | None
    mode: ChatMode
    intents: list[str] | None = None
    retrieved_kb_ids: list[str] | None = None
    retrieved_count: int | None = None
    input_tokens: int | None = None
    output_tokens: int | None = None
    total_tokens: int | None = None
    latency_s: float
    estimated_cost: float | None = None
    estimated_cost_currency: Literal["USD"] = "USD"
    pricing_basis: str | None = None
    model: str | None = None
    response_source: Literal["groq", "local"] | None = None
    api_called: bool | None = None
    response_status: Literal["api_success", "local", "api_failure", "error"]
    error_code: str | None = None


class KnowledgeEntry(BaseModel):
    id: str
    topic: str
    text: str


class KnowledgeResponse(BaseModel):
    count: int
    entries: list[KnowledgeEntry]
    provenance: dict[str, Literal["original", "additional"]] = Field(default_factory=dict)


class RetrievalRequest(CustomerChatRequest):
    @field_validator("question")
    @classmethod
    def question_has_text(cls, value: str) -> str:
        super().question_has_text(value)
        return value


class RetrievedEntry(KnowledgeEntry):
    score: float | None = None


class RetrievalResponse(BaseModel):
    question: str
    intents: list[str]
    total_entries: int
    retrieved_count: int
    retrieved_kb_ids: list[str]
    entries: list[RetrievedEntry]
    latency_ms: float
    status: Literal["matched", "no_match"]


class KnowledgeHealthResponse(BaseModel):
    status: Literal["passed", "failed", "unavailable"]
    checks: dict[str, bool | None]


class RequestError(BaseModel):
    detail: str
