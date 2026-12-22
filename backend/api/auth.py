import re

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from core.security import create_access_token, get_current_user, hash_password, verify_password
from database.connection import SessionLocal, get_db
from models.user import User
from schemas.auth import AuthTokenResponse, UserLogin, UserRegister, UserResponse
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import index_transactions
from utils.data_generator import seed_database_if_empty

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _build_token_response(user: User) -> AuthTokenResponse:
    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return AuthTokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


def _ensure_demo_ml_ready(user_id: int) -> None:
    db = SessionLocal()
    try:
        retrain_anomaly_detector(db, user_id=user_id)
        index_transactions(db, user_id=user_id)
    finally:
        db.close()


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role="user",
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _build_token_response(user)


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return _build_token_response(user)


@router.post("/demo", response_model=AuthTokenResponse)
def demo_login(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Instant 1-click recruiter demo workspace preloaded with realistic data."""
    demo_user = seed_database_if_empty(db)
    # Ensure anomaly flags exist immediately if missing
    from models.transaction import Transaction

    has_anomalies = (
        db.query(Transaction)
        .filter(Transaction.user_id == demo_user.id, Transaction.is_anomaly == True)
        .first()
    )
    if not has_anomalies:
        retrain_anomaly_detector(db, user_id=demo_user.id)
    background_tasks.add_task(_ensure_demo_ml_ready, demo_user.id)
    return _build_token_response(demo_user)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)

