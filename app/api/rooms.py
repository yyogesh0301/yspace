import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.db.models import Message, Room, User

router = APIRouter(prefix="/rooms", tags=["rooms"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

_ROOM_CODE_RE = re.compile(r'^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$')


# ── Schemas ───────────────────────────────────────────────────────────────────

class RoomStatusResponse(BaseModel):
    exists: bool
    is_private: bool
    member_count: int


class CreateRoomRequest(BaseModel):
    password: Optional[str] = None


class CreateRoomResponse(BaseModel):
    room_code: str
    is_private: bool
    created_at: datetime


class VerifyPasswordRequest(BaseModel):
    password: str


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/{room_code}/status", response_model=RoomStatusResponse)
def get_room_status(room_code: str, db: Session = Depends(get_db)):
    """Check if a room exists and whether it's private. Used by frontend before joining."""
    room = db.query(Room).filter(Room.room_code == room_code).first()
    if not room:
        return RoomStatusResponse(exists=False, is_private=False, member_count=0)

    from app.websocket.connection_manager import manager
    count = manager.get_room_connections_count(room_code)
    return RoomStatusResponse(exists=True, is_private=room.is_private, member_count=count)


@router.post("/{room_code}", response_model=CreateRoomResponse, status_code=201)
def create_room(
    room_code: str,
    request: CreateRoomRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a room. Anyone (guest or registered) can create a room."""
    room_code = room_code.lower().strip()
    if not _ROOM_CODE_RE.match(room_code):
        raise HTTPException(400, "Room name must be 3-50 chars, lowercase letters/numbers/hyphens")
    if db.query(Room).filter(Room.room_code == room_code).first():
        raise HTTPException(409, f"Room '{room_code}' already exists")

    password_hash = None
    is_private = False
    if request.password:
        if len(request.password) < 4:
            raise HTTPException(400, "Room password must be at least 4 characters")
        password_hash = pwd_context.hash(request.password)
        is_private = True

    room = Room(
        room_code=room_code,
        password_hash=password_hash,
        is_private=is_private,
        created_by=current_user.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return CreateRoomResponse(room_code=room.room_code, is_private=room.is_private, created_at=room.created_at)


@router.post("/{room_code}/verify-password")
def verify_room_password(room_code: str, request: VerifyPasswordRequest, db: Session = Depends(get_db)):
    """Verify password for a private room before allowing WebSocket connection."""
    room = db.query(Room).filter(Room.room_code == room_code).first()
    if not room:
        raise HTTPException(404, "Room not found")
    if not room.is_private:
        return {"ok": True}
    if not pwd_context.verify(request.password, room.password_hash):
        raise HTTPException(403, "Incorrect room password")
    return {"ok": True}


@router.get("/{room_code}/messages")
def get_room_messages(room_code: str, limit: int = 50, db: Session = Depends(get_db)):
    """Get recent message history for a room."""
    messages = (
        db.query(Message)
        .filter(Message.room_code == room_code)
        .order_by(Message.timestamp.asc())
        .limit(min(limit, 200))
        .all()
    )
    return [
        {
            "id": m.id,
            "display_name": m.display_name,
            "content": m.content,
            "timestamp": m.timestamp.isoformat(),
        }
        for m in messages
    ]
