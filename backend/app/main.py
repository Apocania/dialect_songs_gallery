from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import OperationalError

from app.api.router import router
from app.core.config import settings

app = FastAPI(title="乡音之间 · Mujica API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET"])
app.include_router(router)
app.mount("/media", StaticFiles(directory=settings.media_root, check_dir=False), name="media")


@app.exception_handler(OperationalError)
async def unavailable_database(request: Request, exc: OperationalError):
    return JSONResponse(status_code=503, content={"detail": "资料服务暂不可用，请稍后重试"})
