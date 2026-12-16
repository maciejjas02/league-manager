from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import admin_routes
import schedule_referee_routes
import match_routes
import public_routes
import club_routes
import models
import schemas
from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from database import SessionLocal, engine, get_db
from seed import seed_default_users

models.Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = SessionLocal()
    try:
        seed_default_users(db)
        match_routes.ensure_sample_report(db)
    finally:
        db.close()
    yield

app = FastAPI(
    title="League Manager API",
    description="Backend wspomagający zarządzanie amatorskimi ligami piłkarskimi",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(club_routes.router)
app.include_router(public_routes.router)
app.include_router(match_routes.router)
app.include_router(schedule_referee_routes.router)
app.include_router(admin_routes.router)

@app.get("/")
def read_root():
    return {"status": "online", "message": "Baza danych i serwer League Manager działają poprawnie!"}


@app.post("/api/auth/register", response_model=schemas.TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: schemas.UserRegister, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Podaj poprawny adres e-mail",
        )

    existing = db.query(models.User).filter(models.User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Konto z tym adresem e-mail już istnieje",
        )

    new_user = models.User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        role=models.RoleEnum.fan,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(new_user.id, new_user.role.value)
    return schemas.TokenResponse(access_token=token, user=new_user)


@app.post("/api/auth/login", response_model=schemas.TokenResponse)
def login(payload: schemas.UserLogin, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.query(models.User).filter(models.User.email == normalized_email).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Nieprawidłowy adres e-mail lub hasło",
        )

    token = create_access_token(user.id, user.role.value)
    return schemas.TokenResponse(access_token=token, user=user)


@app.get("/api/auth/me", response_model=schemas.UserOut)
def read_current_user(current_user: models.User = Depends(get_current_user)):
    return current_user


@app.patch("/api/admin/users/{user_id}/role", response_model=schemas.UserOut)
def update_user_role(
    user_id: int,
    payload: schemas.RoleUpdate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_roles(models.RoleEnum.admin)),
):
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Użytkownik nie istnieje")

    target_user.role = payload.role
    db.commit()
    db.refresh(target_user)
    return target_user