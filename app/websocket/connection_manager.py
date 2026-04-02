from typing import Dict, Set, Optional
from fastapi import WebSocket
import json

from app.redis.pubsub import redis_pubsub


class ConnectionManager:
    def __init__(self):
        # room_code -> Set[WebSocket]
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # WebSocket -> {user_id, display_name, room_code}
        self.connection_info: Dict[WebSocket, dict] = {}

    async def connect(self, websocket: WebSocket, room_code: str, user_id: int, display_name: str):
        await websocket.accept()

        if room_code not in self.active_connections:
            self.active_connections[room_code] = set()
            await redis_pubsub.subscribe_to_room(room_code, self._handle_redis_message)

        self.active_connections[room_code].add(websocket)
        self.connection_info[websocket] = {
            "user_id": user_id,
            "display_name": display_name,
            "room_code": room_code,
        }

        # Notify others in the room
        await self._broadcast_system(room_code, {
            "type": "user_joined",
            "display_name": display_name,
            "online_users": self.get_online_users(room_code),
        }, exclude=websocket)

    async def disconnect(self, websocket: WebSocket):
        if websocket not in self.connection_info:
            return

        info = self.connection_info.pop(websocket)
        room_code = info["room_code"]
        display_name = info["display_name"]

        if room_code in self.active_connections:
            self.active_connections[room_code].discard(websocket)
            if not self.active_connections[room_code]:
                del self.active_connections[room_code]
                await redis_pubsub.unsubscribe_from_room(room_code)
            else:
                # Notify remaining users
                await self._broadcast_system(room_code, {
                    "type": "user_left",
                    "display_name": display_name,
                    "online_users": self.get_online_users(room_code),
                })

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        try:
            await websocket.send_json(message)
        except Exception:
            pass

    async def broadcast_to_room(self, message: dict, room_code: str, exclude: Optional[WebSocket] = None):
        """Broadcast to local connections + publish to Redis for other instances."""
        await self._local_broadcast(room_code, message, exclude)
        await redis_pubsub.publish_message(room_code, message)

    async def _broadcast_system(self, room_code: str, message: dict, exclude: Optional[WebSocket] = None):
        """Broadcast system events (join/leave/typing) only to local connections — no Redis persistence."""
        await self._local_broadcast(room_code, message, exclude)

    async def _local_broadcast(self, room_code: str, message: dict, exclude: Optional[WebSocket] = None):
        if room_code not in self.active_connections:
            return
        dead = []
        for ws in self.active_connections[room_code]:
            if ws == exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    async def _handle_redis_message(self, data: dict):
        """Handle messages arriving from Redis (sent by other instances)."""
        room_code = data.get("room_code")
        if room_code:
            await self._local_broadcast(room_code, data)

    def get_room_connections_count(self, room_code: str) -> int:
        return len(self.active_connections.get(room_code, set()))

    def get_online_users(self, room_code: str) -> list:
        if room_code not in self.active_connections:
            return []
        seen = set()
        users = []
        for ws in self.active_connections[room_code]:
            info = self.connection_info.get(ws)
            if info and info["display_name"] not in seen:
                seen.add(info["display_name"])
                users.append({"user_id": info["user_id"], "display_name": info["display_name"]})
        return users

    def get_info(self, websocket: WebSocket) -> Optional[dict]:
        return self.connection_info.get(websocket)


manager = ConnectionManager()
