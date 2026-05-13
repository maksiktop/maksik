import re
import uuid

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from auth import get_current_user, get_optional_user
from config import settings
from database import get_db
from models import Room, User
from schemas import RoomCreate, RoomUpdate, RoomResponse, RoomListResponse, RoomVerifyPassword, UserResponse
from utils import save_avatar

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[-\s]+", "-", text)
    return text[:80] + "-" + uuid.uuid4().hex[:6]


def room_to_response(room: Room) -> RoomResponse:
    owner_resp = None
    if room.owner:
        owner_resp = UserResponse.model_validate(room.owner)
    return RoomResponse(
        id=room.id,
        name=room.name,
        slug=room.slug,
        description=room.description,
        avatar_url=room.avatar_url,
        owner_id=room.owner_id,
        owner=owner_resp,
        is_active=room.is_active,
        has_password=room.password_hash is not None,
        created_at=room.created_at,
        share_url=f"https://{settings.DOMAIN}/room/{room.slug}",
    )


@router.post("", response_model=RoomResponse)
async def create_room(
    data: RoomCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    slug = slugify(data.name)
    password_hash = None
    if data.password:
        password_hash = bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode()
    room = Room(
        name=data.name,
        slug=slug,
        description=data.description,
        password_hash=password_hash,
        owner_id=user.id,
    )
    db.add(room)
    await db.commit()

    result = await db.execute(
        select(Room).options(selectinload(Room.owner)).where(Room.id == room.id)
    )
    room = result.scalar_one()
    return room_to_response(room)


@router.get("", response_model=RoomListResponse)
async def list_rooms(
    search: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    my: bool = Query(False),
    user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Room).options(selectinload(Room.owner)).where(Room.is_active.is_(True))
    count_query = select(func.count(Room.id)).where(Room.is_active.is_(True))

    if my and user:
        query = query.where(Room.owner_id == user.id)
        count_query = count_query.where(Room.owner_id == user.id)

    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(Room.name.ilike(pattern), Room.description.ilike(pattern))
        )
        count_query = count_query.where(
            or_(Room.name.ilike(pattern), Room.description.ilike(pattern))
        )

    query = query.order_by(Room.created_at.desc()).offset(skip).limit(limit)

    result = await db.execute(query)
    rooms = result.scalars().all()

    total_result = await db.execute(count_query)
    total = total_result.scalar()

    return RoomListResponse(
        rooms=[room_to_response(r) for r in rooms],
        total=total or 0,
    )


@router.get("/{slug}", response_model=RoomResponse)
async def get_room(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Room).options(selectinload(Room.owner)).where(Room.slug == slug)
    )
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return room_to_response(room)


@router.patch("/{slug}", response_model=RoomResponse)
async def update_room(
    slug: str,
    data: RoomUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Room).options(selectinload(Room.owner)).where(Room.slug == slug)
    )
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Not the room owner")

    if data.name is not None:
        room.name = data.name
    if data.description is not None:
        room.description = data.description
    if data.remove_password:
        room.password_hash = None
    elif data.password is not None:
        room.password_hash = bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode()

    await db.commit()
    await db.refresh(room)
    return room_to_response(room)


@router.post("/{slug}/avatar", response_model=RoomResponse)
async def upload_room_avatar(
    slug: str,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Room).options(selectinload(Room.owner)).where(Room.slug == slug)
    )
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Not the room owner")

    avatar_url = await save_avatar(file, "rooms")
    room.avatar_url = avatar_url
    await db.commit()
    await db.refresh(room)
    return room_to_response(room)


@router.delete("/{slug}")
async def delete_room(
    slug: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Room).where(Room.slug == slug))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Not the room owner")

    room.is_active = False
    await db.commit()
    return {"detail": "Room deleted"}


@router.post("/{slug}/verify-password")
async def verify_room_password(
    slug: str,
    data: RoomVerifyPassword,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Room).where(Room.slug == slug))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if not room.password_hash:
        return {"valid": True}
    valid = bcrypt.checkpw(data.password.encode(), room.password_hash.encode())
    if not valid:
        raise HTTPException(status_code=403, detail="Неверный пароль")
    return {"valid": True}
