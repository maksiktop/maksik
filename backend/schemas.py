from datetime import datetime

from pydantic import BaseModel, Field


# --- Auth ---
class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    display_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6)


class LoginRequest(BaseModel):
    username: str
    password: str


class GuestJoinRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=100)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


# --- User ---
class UserResponse(BaseModel):
    id: str
    username: str
    display_name: str
    avatar_url: str | None
    emoji: str | None = None
    name_color: str | None = None
    profile_color: str | None = None
    is_guest: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    display_name: str | None = None
    emoji: str | None = None
    name_color: str | None = None
    profile_color: str | None = None


# --- Room ---
class RoomCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(None, max_length=500)
    password: str | None = Field(None, min_length=1, max_length=100)


class RoomUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    description: str | None = Field(None, max_length=500)
    password: str | None = Field(None, max_length=100)
    remove_password: bool = False


class RoomResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: str | None
    avatar_url: str | None
    owner_id: str
    owner: UserResponse | None = None
    is_active: bool
    has_password: bool = False
    created_at: datetime
    share_url: str | None = None

    model_config = {"from_attributes": True}


class RoomVerifyPassword(BaseModel):
    password: str


class RoomListResponse(BaseModel):
    rooms: list[RoomResponse]
    total: int
