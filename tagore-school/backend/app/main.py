import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.config import settings
from app.database.session import Base, engine, SessionLocal
from app.models.user import User, Teacher, RoleEnum
from app.core.security import hash_password
from app.api.v1.auth import router as auth_router, limiter
from app.api.v1.account import router as account_router
from app.api.v1.students import router as students_router
from app.api.v1.teacher import router as teacher_router
from app.api.v1.admin import router as admin_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("tagore-school")

app = FastAPI(
    title="Tagore Matric Higher Secondary School - Student Performance Management API",
    description="Marks management, dynamic examinations, ranking, leaderboards and prediction-ready analytics.",
    version="1.0.0",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list if settings.cors_origins_list else ["*"],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url)
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """
    Standard defensive HTTP headers on every response. These don't replace
    HTTPS/TLS (which must be terminated by a reverse proxy in production)
    but they close off a few common attack classes (clickjacking, MIME
    sniffing, referrer leakage) at essentially no cost.
    """
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


API_PREFIX = "/api/v1"
app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(account_router, prefix=API_PREFIX)
app.include_router(students_router, prefix=API_PREFIX)
app.include_router(teacher_router, prefix=API_PREFIX)
app.include_router(admin_router, prefix=API_PREFIX)


@app.get("/health")
def health_check():
    return {"status": "ok"}


def bootstrap_default_admin():
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.role == RoleEnum.ADMIN).first()
        if existing:
            return
        admin_user = User(
            username=settings.DEFAULT_ADMIN_USERNAME,
            password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
            role=RoleEnum.ADMIN,
        )
        db.add(admin_user)
        db.commit()
        logger.info("Bootstrapped default admin account '%s'. CHANGE THE PASSWORD IMMEDIATELY.",
                     settings.DEFAULT_ADMIN_USERNAME)
    finally:
        db.close()


@app.on_event("startup")
def on_startup():
    # NOTE: for production, replace create_all with Alembic migrations
    # (scaffolding provided under backend/alembic/). create_all is safe/idempotent
    # here and keeps first-run setup simple for the school's deployment.
    Base.metadata.create_all(bind=engine)
    bootstrap_default_admin()
