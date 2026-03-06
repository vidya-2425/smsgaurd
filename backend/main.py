from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from model import FraudDetector
import pandas as pd
import io
from typing import List, Dict, Any


app = FastAPI(title="SMSGuard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

detector = FraudDetector()
detector.train()


class SMSRequest(BaseModel):
    message: str


class BulkResult(BaseModel):
    id: int
    message: str
    label: str
    score: float
    confidence: float
    flagged_terms: List[str]


@app.post("/analyze")
def analyze_single(req: SMSRequest) -> Dict[str, Any]:
    return detector.predict(req.message)


@app.post("/analyze/bulk")
async def analyze_bulk(file: UploadFile = File(...)) -> Dict[str, Any]:
    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode()))
    msg_col = next(
        (c for c in df.columns if c.lower() in ["message", "sms", "text", "body"]),
        df.columns[0],
    )
    results = []
    for i, row in df.iterrows():
        msg = str(row[msg_col])
        r = detector.predict(msg)
        results.append(
            {
                "id": i + 1,
                "message": msg,
                **r,
            }
        )

    return {
        "results": results,
        "total": len(results),
        "fraud": sum(1 for r in results if r["label"] == "FRAUD"),
        "suspicious": sum(1 for r in results if r["label"] == "SUSPICIOUS"),
        "safe": sum(1 for r in results if r["label"] == "SAFE"),
    }


@app.get("/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "model": "TF-IDF + Logistic Regression"}

