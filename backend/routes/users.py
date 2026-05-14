import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import hash_password, verify_password, create_access_token, get_current_user
from database import get_db
from models import User
from schemas import (
    RegisterRequest,
    LoginRequest,
    GuestJoinRequest,
    TokenResponse,
    UserResponse,
    UserUpdate,
)
from utils import save_avatar

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.username == data.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already taken")

    user = User(
        username=data.username,
        display_name=data.display_name,
        password_hash=hash_password(data.password),
        is_guest=False,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token({"sub": user.id})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token({"sub": user.id})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/guest", response_model=TokenResponse)
async def guest_join(data: GuestJoinRequest, db: AsyncSession = Depends(get_db)):
    guest_username = f"guest_{uuid.uuid4().hex[:8]}"
    user = User(
        username=guest_username,
        display_name=data.display_name,
        password_hash=hash_password(uuid.uuid4().hex),
        is_guest=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token({"sub": user.id})
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse)
async def update_me(
    data: UserUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if data.display_name is not None:
        user.display_name = data.display_name
    if data.emoji is not None:
        user.emoji = data.emoji if data.emoji else None
    if data.name_color is not None:
        user.name_color = data.name_color if data.name_color else None
    if data.profile_color is not None:
        user.profile_color = data.profile_color if data.profile_color else None
    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.post("/me/avatar", response_model=UserResponse)
async def upload_user_avatar(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    avatar_url = await save_avatar(file, "users")
    user.avatar_url = avatar_url
    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)
