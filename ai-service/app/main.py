from fastapi import FastAPI

app = FastAPI(title="Barangay Reporting AI Service")

@app.get("/health")
def health():
    return {"status": "ok"}
