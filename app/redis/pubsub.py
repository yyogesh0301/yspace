"""
Redis pub/sub module for message broadcasting.

This module handles Redis pub/sub operations for broadcasting messages
to all instances in a horizontally scalable architecture.

Design decision: Using Redis pub/sub allows multiple FastAPI instances
to share message broadcasts. When a message is received via WebSocket,
it's published to Redis. All instances subscribe to room channels and
broadcast to their local WebSocket connections.
"""

import redis
import json
import os
import asyncio
from typing import Callable, Optional

# Redis connection URL from environment or default
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# Create Redis client
redis_client = redis.from_url(REDIS_URL, decode_responses=True)


class RedisPubSub:
    """
    Redis pub/sub manager for room-based message broadcasting.
    
    This class handles publishing messages to Redis channels and
    subscribing to channels for receiving messages from other instances.
    """
    
    def __init__(self):
        self.pubsub = None
        self.subscribed_rooms = set()
        self.message_handler: Optional[Callable] = None
        self.listener_task: Optional[asyncio.Task] = None
    
    async def publish_message(self, room_id: str, message_data: dict):
        """
        Publish a message to a Redis channel for a specific room.
        
        Args:
            room_id: The chat room identifier
            message_data: Dictionary containing message details
        """
        channel = f"room:{room_id}"
        # Run in thread pool to avoid blocking the event loop
        await asyncio.to_thread(redis_client.publish, channel, json.dumps(message_data))
    
    async def subscribe_to_room(self, room_id: str, message_handler: Callable):
        """
        Subscribe to a Redis channel for a room.
        
        Args:
            room_id: The chat room identifier
            message_handler: Async function to call when a message is received
        """
        if self.pubsub is None:
            self.pubsub = redis_client.pubsub()
        
        channel = f"room:{room_id}"
        if channel not in self.subscribed_rooms:
            self.pubsub.subscribe(channel)
            self.subscribed_rooms.add(channel)
            self.message_handler = message_handler
            
            # Start listening for messages in background (only once)
            if self.listener_task is None or self.listener_task.done():
                self.listener_task = asyncio.create_task(self._listen_for_messages())
    
    async def unsubscribe_from_room(self, room_id: str):
        """
        Unsubscribe from a Redis channel for a room.
        
        Args:
            room_id: The chat room identifier
        """
        if self.pubsub is None:
            return
        
        channel = f"room:{room_id}"
        if channel in self.subscribed_rooms:
            self.pubsub.unsubscribe(channel)
            self.subscribed_rooms.discard(channel)
    
    async def _listen_for_messages(self):
        """
        Internal method to listen for Redis pub/sub messages.
        Runs in background and calls the message handler when messages arrive.
        """
        if self.pubsub is None:
            return
        
        while True:
            try:
                # Run blocking get_message in thread pool
                message = await asyncio.to_thread(
                    self.pubsub.get_message,
                    ignore_subscribe_messages=True,
                    timeout=1.0
                )
                if message and message['type'] == 'message':
                    data = json.loads(message['data'])
                    if self.message_handler:
                        await self.message_handler(data)
            except Exception as e:
                print(f"Error in Redis listener: {e}")
                await asyncio.sleep(1)


# Global Redis pub/sub instance
redis_pubsub = RedisPubSub()

