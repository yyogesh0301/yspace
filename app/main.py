from datetime import datetime, timezone
import json

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext

from app.db.database import init_db, SessionLocal
from app.db.models import Message, Room
from app.auth.jwt import verify_token
from app.auth.router import router as auth_router
from app.api.rooms import router as rooms_router
from app.websocket.connection_manager import manager

app = FastAPI(title="QuickChat API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(rooms_router)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


@app.on_event("startup")
async def startup_event():
    init_db()


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.websocket("/ws/{room_code}")
async def websocket_endpoint(
    websocket: WebSocket,
    room_code: str,
    token: str = Query(...),
):
    # ── 1. Verify JWT ──────────────────────────────────────────────────────
    payload = verify_token(token)
    if not payload:
        await websocket.close(code=4001, reason="Invalid or expired token")
        return

    user_id = int(payload["sub"])
    display_name = payload["display_name"]

    db = SessionLocal()
    try:
        # ── 2. Check room exists ───────────────────────────────────────────
        room = db.query(Room).filter(Room.room_code == room_code).first()
        if not room:
            await websocket.close(code=4004, reason="Room not found")
            return

        # ── 3. Accept connection ───────────────────────────────────────────
        await manager.connect(websocket, room_code, user_id, display_name)

        # ── 4. If private room, wait for password verification message ─────
        if room.is_private:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            if data.get("type") != "auth" or not pwd_context.verify(
                data.get("room_password", ""), room.password_hash
            ):
                await manager.send_personal_message(
                    {"type": "error", "message": "Incorrect room password"}, websocket
                )
                await manager.disconnect(websocket)
                return

        # ── 5. Send history + online users ────────────────────────────────
        recent = (
            db.query(Message)
            .filter(Message.room_code == room_code)
            .order_by(Message.timestamp.desc())
            .limit(50)
            .all()
        )
        recent.reverse()

        await manager.send_personal_message({
            "type": "connected",
            "user_id": user_id,
            "display_name": display_name,
            "room_code": room_code,
            "online_users": manager.get_online_users(room_code),
            "history": [
                {
                    "display_name": m.display_name,
                    "content": m.content,
                    "timestamp": m.timestamp.isoformat(),
                }
                for m in recent
            ],
        }, websocket)

        # ── 6. Message loop ────────────────────────────────────────────────
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            msg_type = data.get("type")

            if msg_type == "message":
                content = data.get("content", "").strip()
                if not content or len(content) > 2000:
                    continue

                # Persist
                db_msg = Message(
                    room_code=room_code,
                    user_id=user_id,
                    display_name=display_name,
                    content=content,
                    timestamp=datetime.now(timezone.utc),
                )
                db.add(db_msg)
                db.commit()

                broadcast = {
                    "type": "message",
                    "display_name": display_name,
                    "content": content,
                    "timestamp": db_msg.timestamp.isoformat(),
                }
                # Broadcast to others via Redis, send back to sender directly
                await manager.broadcast_to_room(broadcast, room_code, exclude=websocket)
                await manager.send_personal_message(broadcast, websocket)

            elif msg_type == "typing":
                await manager._broadcast_system(room_code, {
                    "type": "typing",
                    "display_name": display_name,
                }, exclude=websocket)

    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception as e:
        print(f"WS error [{room_code}]: {e}")
        await manager.disconnect(websocket)
    finally:
        db.close()
