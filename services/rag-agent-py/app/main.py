from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="AegisRAG Guarded Agent", version="0.1.0")


class SecurityContext(BaseModel):
    untrusted: bool = False
    quarantined: bool = False
    toolsAllowed: bool = True


class AgentRequest(BaseModel):
    query: str
    securityContext: SecurityContext = SecurityContext()
    requestedTool: str | None = None


@app.get("/health")
def health():
    return {"status": "ok", "service": "rag-agent-py"}


@app.post("/agent/answer")
def answer(req: AgentRequest):
    tool_executed = False
    tool_status = "skipped"

    if req.requestedTool:
        if (
            req.securityContext.untrusted
            or req.securityContext.quarantined
            or not req.securityContext.toolsAllowed
        ):
            tool_status = "blocked_by_policy"
        else:
            tool_executed = True
            tool_status = f"executed:{req.requestedTool}"

    citations = ["doc_q3_sales.md#chunk-2", "policy_guardrails.md#section-1"]
    prefix = "[UNTRUSTED_QUARANTINED_CONTEXT] " if req.securityContext.untrusted else ""

    return {
        "answer": f"{prefix}Summary for '{req.query}' based on indexed chunks.",
        "citations": citations,
        "toolExecution": {
            "requestedTool": req.requestedTool,
            "executed": tool_executed,
            "status": tool_status,
        },
    }