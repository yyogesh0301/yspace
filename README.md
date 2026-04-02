# Real-time Chat Room Web Application

A Real-time chat room application designed with scalability in mind built with FastAPI, WebSockets, PostgreSQL, and Redis.

## Architecture

This application demonstrates backend engineering principles with a focus on:
- **WebSockets**: Native FastAPI WebSocket support for real-time communication
- **Async Handling**: Proper async/await patterns throughout
- **Scalability**: Redis pub/sub enables horizontal scaling across multiple instances
- **Data Persistence**: PostgreSQL stores message history

### Key Components

1. **WebSocket Connection Manager** (`app/websocket/connection_manager.py`)
   - Manages active connections per room
   - Handles connection lifecycle (connect/disconnect)
   - Integrates with Redis for cross-instance messaging

2. **Redis Pub/Sub** (`app/redis/pubsub.py`)
   - Publishes messages to room-specific channels
   - Subscribes to channels for receiving messages from other instances
   - Enables horizontal scaling

3. **Database Models** (`app/db/models.py`)
   - SQLAlchemy models for message storage
   - Indexed on room_id, sender_id, and timestamp for efficient queries

4. **FastAPI Application** (`app/main.py`)
   - WebSocket endpoint: `/ws/{room_id}`
   - Serves static frontend files
   - CORS middleware for cross-origin requests
   - Loads message history on room join

5. **Frontend** (`frontend/`)
   - HTML, CSS, and JavaScript separated from backend
   - WebSocket client implementation
   - Real-time UI updates

## Setup Instructions

### Quick Start with Docker (Recommended)

The easiest way to run the application is using Docker Compose, which sets up all services automatically.

**Prerequisites:**
- Docker and Docker Compose installed

**Steps:**

1. **Build and start all services**:
   ```bash
   docker-compose up --build
   ```

2. **Access the application**:
   - Open your browser to `http://localhost:8000`
   - Enter a room name (default: "general")
   - Click "Connect"
   - Start chatting!

3. **Stop the services**:
   ```bash
   docker-compose down
   ```

4. **Stop and remove volumes** (clears database and Redis data):
   ```bash
   docker-compose down -v
   ```

**Docker Services:**
- **FastAPI App**: `http://localhost:8000`
- **PostgreSQL**: `localhost:5432` (user: `chatuser`, password: `chatpassword`, db: `chatdb`)
- **Redis**: `localhost:6379`

The Docker setup automatically:
- Creates and initializes the PostgreSQL database
- Sets up Redis with persistence
- Configures networking between services
- Handles health checks and dependencies

### Manual Installation

### Prerequisites

- Python 3.8+
- PostgreSQL (running and accessible)
- Redis (running and accessible)

### Installation

1. **Clone or navigate to the project directory**

2. **Create a virtual environment** (recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables** (optional, defaults provided):
   ```bash
   # Create a .env file or set environment variables
   export DATABASE_URL="postgresql://user:password@localhost:5432/chatdb"
   export REDIS_URL="redis://localhost:6379/0"
   ```

5. **Create PostgreSQL database**:
   ```sql
   CREATE DATABASE chatdb;
   ```

6. **Run the application**:
   ```bash
   uvicorn app.main:app --reload
   ```

   Or use Python directly:
   ```bash
   python -m app.main
   ```

7. **Access the application**:
   - Open your browser to `http://localhost:8000`
   - Enter a room name (default: "general")
   - Click "Connect"
   - Start chatting!

## API Endpoints

### WebSocket
- **`/ws/{room_id}`**: WebSocket endpoint for chat connections
  - On connect: Receives connection confirmation with user_id and message history
  - Send messages: `{"type": "message", "content": "your message"}`
  - Receives messages: `{"type": "message", "sender_id": "...", "content": "...", "timestamp": "..."}`

### HTTP
- **`GET /`**: Serves the chat frontend page
- **`GET /health`**: Health check endpoint

## Features

- ✅ Anonymous users with auto-generated UUIDs
- ✅ Multiple chat rooms
- ✅ Real-time message broadcasting via WebSockets
- ✅ Message history (last 50 messages) loaded on room join
- ✅ Redis pub/sub for multi-instance support
- ✅ Proper connection cleanup on disconnect
- ✅ Room cleanup when empty

## Design Decisions

1. **Redis Pub/Sub**: Used for message broadcasting to support horizontal scaling. When a message is received, it's published to Redis, and all instances subscribe to room channels.

2. **Message History**: Limited to last 50 messages to balance performance and user experience. Can be adjusted in `app/main.py`.

3. **Connection Management**: Each WebSocket connection is tracked with user_id and room_id. Cleanup happens automatically on disconnect.

4. **No Authentication**: As per requirements, users are anonymous with generated IDs. This can be extended later.

5. **Minimal Frontend**: Simple HTML/JavaScript for testing. Focus is on backend architecture.

## Testing

For comprehensive testing instructions, see **[TESTING.md](TESTING.md)**.

### Quick Test Steps:

1. **Start the application**:
   ```bash
   docker-compose up --build
   ```

2. **Open browser**: `http://localhost:8000`

3. **Test basic functionality**:
   - Connect to a room (e.g., "general")
   - Send messages
   - Open multiple tabs to test multi-user chat
   - Test different rooms

4. **Verify services**:
   ```bash
   # Check service status
   docker-compose ps
   
   # Check logs
   docker-compose logs app
   
   # Test health endpoint
   curl http://localhost:8000/health
   ```

### Testing Multi-Instance Scaling

To test horizontal scaling:

1. Start first instance:
   ```bash
   uvicorn app.main:app --port 8000
   ```

2. Start second instance:
   ```bash
   uvicorn app.main:app --port 8001
   ```

3. Connect clients to different instances but same room
4. Messages should broadcast across both instances via Redis

See **[TESTING.md](TESTING.md)** for detailed testing procedures.

## Future Enhancements

- User authentication and authorization
- Private/direct messaging
- Typing indicators
- Online user list
- Message reactions
- File/image sharing
- Rate limiting

## License

This project is for demonstration purposes.

