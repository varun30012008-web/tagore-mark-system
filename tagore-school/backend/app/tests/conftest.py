"""
Test fixtures.

These tests run against a REAL PostgreSQL instance (the same engine used in
production) because the models rely on PostgreSQL-specific types (UUID,
JSONB). Point TEST_DATABASE_URL at a disposable database before running,
e.g. via `docker compose -f docker-compose.yml up -d postgres` and:

    TEST_DATABASE_URL=postgresql+psycopg2://tagore_admin:pass@localhost:5432/tagore_school_test \
        pytest
"""
import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient

os.environ.setdefault(
    "DATABASE_URL",
    os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg2://tagore_admin:change_this_password@localhost:5432/tagore_school_test"),
)

from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User, Teacher, RoleEnum  # noqa: E402
from app.core.security import hash_password  # noqa: E402

TEST_DB_URL = os.environ["DATABASE_URL"]
engine = create_engine(TEST_DB_URL, future=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def _get_db_override():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _get_db_override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture(scope="function", autouse=True)
def reset_rate_limiter():
    """
    The login rate limiter (slowapi) tracks state at the app/process level by
    design - that's the whole point in production (10 attempts/minute per
    IP, persisting across requests). In tests, many test functions issue
    several login calls against the same TestClient IP within one process,
    so without a reset the limiter would incorrectly bleed state between
    unrelated tests. This fixture clears it before every test.
    """
    from app.main import app
    app.state.limiter.reset()
    yield


@pytest.fixture
def admin_user(db_session):
    user = User(username="admin", password_hash=hash_password("admin_pass_123"), role=RoleEnum.ADMIN)
    db_session.add(user)
    db_session.commit()
    return user
