import random
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.auth.jwt import create_access_token
from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.db.models import User, Message

router = APIRouter(prefix="/auth", tags=["auth"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

_ADJECTIVES = ["Purple", "Blue", "Red", "Green", "Swift", "Brave", "Wild", "Calm", "Dark", "Bright", "Silent", "Neon"]
_ANIMALS = ["Fox", "Tiger", "Wolf", "Eagle", "Bear", "Hawk", "Lion", "Panda", "Raven", "Lynx", "Viper", "Shark"]


def _generate_guest_name() -> str:
    return f"{random.choice(_ADJECTIVES)}{random.choice(_ANIMALS)}#{random.randint(100, 9999)}"


# ── Schemas ──────────────────────────────────────────────────────────────────

class AuthResponse(BaseModel):
    token: str
    display_name: str
    is_guest: bool
    user_id: int


class RegisterRequest(BaseModel):
    username: str
    password: str


class LoginRequest(BaseModel):
    username: str
    password: str


class MeResponse(BaseModel):
    user_id: int
    username: str
    display_name: str
    is_guest: bool


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/guest", response_model=AuthResponse)
def create_guest(db: Session = Depends(get_db)):
    display_name = _generate_guest_name()
    # Make a stable unique username from display_name
    username = f"guest_{display_name.replace('#', '_').lower()}"
    guest = User(username=username, display_name=display_name, is_guest=True)
    db.add(guest)
    db.commit()
    db.refresh(guest)
    token = create_access_token({"sub": str(guest.id), "display_name": display_name, "is_guest": True})
    return AuthResponse(token=token, display_name=display_name, is_guest=True, user_id=guest.id)


@router.post("/register", response_model=AuthResponse)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    username = request.username.strip().lower()
    if not re.match(r'^[a-z0-9_]{3,20}$', username):
        raise HTTPException(400, "Username must be 3-20 chars, letters/numbers/underscores only")
    if len(request.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    if db.query(User).filter(User.username == username, User.is_guest == False).first():
        raise HTTPException(409, "Username already taken")
    user = User(
        username=username,
        display_name=request.username.strip(),
        password_hash=pwd_context.hash(request.password),
        is_guest=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id), "display_name": user.display_name, "is_guest": False})
    return AuthResponse(token=token, display_name=user.display_name, is_guest=False, user_id=user.id)


@router.post("/login", response_model=AuthResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    username = request.username.strip().lower()
    user = db.query(User).filter(User.username == username, User.is_guest == False).first()
    if not user or not pwd_context.verify(request.password, user.password_hash):
        raise HTTPException(401, "Invalid username or password")
    token = create_access_token({"sub": str(user.id), "display_name": user.display_name, "is_guest": False})
    return AuthResponse(token=token, display_name=user.display_name, is_guest=False, user_id=user.id)


@router.get("/me", response_model=MeResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return MeResponse(
        user_id=current_user.id,
        username=current_user.username,
        display_name=current_user.display_name,
        is_guest=current_user.is_guest,
    )


@router.get("/me/messages")
def get_my_messages(
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.is_guest:
        raise HTTPException(403, "Message history is only available for registered users")
    messages = (
        db.query(Message)
        .filter(Message.user_id == current_user.id)
        .order_by(Message.timestamp.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "room_code": m.room_code,
            "content": m.content,
            "timestamp": m.timestamp.isoformat(),
        }
        for m in messages
    ]
