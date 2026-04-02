from fastapi import Depends, HTTPException, Header
from sqlalchemy.orm import Session

from app.auth.jwt import verify_token
from app.db.database import get_db
from app.db.models import User


async def get_current_user(authorization: str = Header(None), db: Session = Depends(get_db)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization[7:]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def get_current_registered_user(user: User = Depends(get_current_user)) -> User:
    if user.is_guest:
        raise HTTPException(status_code=403, detail="This action requires a registered account")
    return user
