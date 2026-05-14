import json
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from jose import JWTError, jwt

from config import settings

router = APIRouter()

# room_slug -> {user_id: WebSocket}
rooms: dict[str, dict[str, WebSocket]] = {}
# user_id -> user_info
user_info: dict[str, dict[str, Any]] = {}


async def broadcast_to_room(room_slug: str, message: dict, exclude_user: str | None = None):
    if room_slug not in rooms:
        return
    disconnected = []
    for uid, ws in rooms[room_slug].items():
        if uid == exclude_user:
            continue
        try:
            await ws.send_json(message)
        except Exception:
            disconnected.append(uid)
    for uid in disconnected:
        rooms[room_slug].pop(uid, None)


def get_room_participants(room_slug: str) -> list[dict]:
    if room_slug not in rooms:
        return []
    participants = []
    for uid in rooms[room_slug]:
        info = user_info.get(uid, {})
        participants.append({
            "user_id": uid,
            "display_name": info.get("display_name", "Unknown"),
            "avatar_url": info.get("avatar_url"),
            "emoji": info.get("emoji"),
            "name_color": info.get("name_color"),
            "profile_color": info.get("profile_color"),
        })
    return participants


@router.websocket("/ws/room/{room_slug}")
async def websocket_room(websocket: WebSocket, room_slug: str):
    await websocket.accept()

    current_user_id: str | None = None
    try:
        # Wait for auth message
        auth_data = await websocket.receive_json()
        if auth_data.get("type") != "auth":
            await websocket.close(code=4001, reason="First message must be auth")
            return

        token = auth_data.get("token", "")
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            current_user_id = payload.get("sub")
        except JWTError:
            await websocket.close(code=4001, reason="Invalid token")
            return

        if not current_user_id:
            await websocket.close(code=4001, reason="Invalid token")
            return

        # Store user info
        user_info[current_user_id] = {
            "display_name": auth_data.get("display_name", "Unknown"),
            "avatar_url": auth_data.get("avatar_url"),
            "emoji": auth_data.get("emoji"),
            "name_color": auth_data.get("name_color"),
            "profile_color": auth_data.get("profile_color"),
        }

        # Join room
        if room_slug not in rooms:
            rooms[room_slug] = {}
        rooms[room_slug][current_user_id] = websocket

        # Notify others about new peer
        await broadcast_to_room(room_slug, {
            "type": "peer_joined",
            "user_id": current_user_id,
            "display_name": auth_data.get("display_name", "Unknown"),
            "avatar_url": auth_data.get("avatar_url"),
            "emoji": auth_data.get("emoji"),
            "name_color": auth_data.get("name_color"),
            "profile_color": auth_data.get("profile_color"),
        }, exclude_user=current_user_id)

        # Send current participants to new peer
        await websocket.send_json({
            "type": "room_state",
            "participants": get_room_participants(room_slug),
            "your_id": current_user_id,
        })

        # Handle messages
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type in ("offer", "answer", "ice_candidate"):
                target_id = data.get("target_id")
                if target_id and room_slug in rooms and target_id in rooms[room_slug]:
                    info = user_info.get(current_user_id, {})
                    forward = {
                        "type": msg_type,
                        "from_id": current_user_id,
                        "display_name": info.get("display_name", "Unknown"),
                        "avatar_url": info.get("avatar_url"),
                        "emoji": info.get("emoji"),
                        "name_color": info.get("name_color"),
                        "profile_color": info.get("profile_color"),
                    }
                    if msg_type == "offer":
                        forward["sdp"] = data.get("sdp")
                    elif msg_type == "answer":
                        forward["sdp"] = data.get("sdp")
                    elif msg_type == "ice_candidate":
                        forward["candidate"] = data.get("candidate")
                    try:
                        await rooms[room_slug][target_id].send_json(forward)
                    except Exception:
                        pass

            elif msg_type == "speaking":
                await broadcast_to_room(room_slug, {
                    "type": "speaking",
                    "user_id": current_user_id,
                    "is_speaking": data.get("is_speaking", False),
                }, exclude_user=current_user_id)

    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        if current_user_id and room_slug in rooms:
            rooms[room_slug].pop(current_user_id, None)
            user_info.pop(current_user_id, None)

            await broadcast_to_room(room_slug, {
                "type": "peer_left",
                "user_id": current_user_id,
            })

            if not rooms[room_slug]:
                del rooms[room_slug]
