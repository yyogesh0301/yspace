# Testing Guide - Chat Room Application

This guide explains how to test and verify all functionality of the chat application.

## Prerequisites

1. **Start the application**:
   ```bash
   docker-compose up --build
   ```

2. **Wait for all services to be healthy**:
   - Check status: `docker-compose ps`
   - All services should show "healthy" status
   - Check logs: `docker-compose logs app`

3. **Verify services are running**:
   - FastAPI: `http://localhost:8000`
   - PostgreSQL: `localhost:5435` (port 5435 on host)
   - Redis: `localhost:6379`

---

## Basic Functionality Tests

### Test 1: Application Startup

**Steps:**
1. Open browser to `http://localhost:8000`
2. You should see the chat interface

**Expected Result:**
- Page loads without errors
- Status shows "Disconnected"
- Input fields are visible
- Connect button is enabled

---

### Test 2: Connect to a Room

**Steps:**
1. Enter a room name (e.g., "general" or "test-room")
2. Click "Connect" button
3. Wait for connection

**Expected Result:**
- Status changes to "Connected to room: [room-name]"
- Your user ID is displayed (shortened UUID)
- Connect button becomes disabled
- Disconnect button becomes enabled
- Message input field becomes enabled
- Room input becomes disabled

**Verify in Browser Console:**
- Open Developer Tools (F12)
- Check Console tab for WebSocket connection messages
- Should see: `WebSocket connection opened`

---

### Test 3: Send and Receive Messages

**Steps:**
1. Connect to a room (e.g., "general")
2. Type a message in the message input
3. Press Enter or click "Send"
4. Message should appear in the chat area

**Expected Result:**
- Message appears immediately in the chat
- Message shows:
  - Sender ID (first 8 characters of UUID)
  - Timestamp
  - Message content
- Message input clears after sending
- Messages scroll to bottom automatically

**Verify Message Format:**
- Each message should have:
  - Header with sender ID and time
  - Content with your message text

---

### Test 4: Multiple Users in Same Room

**Steps:**
1. Open **two browser tabs/windows**
2. In Tab 1: Connect to room "general"
3. In Tab 2: Connect to room "general"
4. Send a message from Tab 1
5. Check Tab 2

**Expected Result:**
- Both tabs show "Connected" status
- Each tab has a different user ID
- Message sent from Tab 1 appears in both tabs
- Message sent from Tab 2 appears in both tabs
- Messages are in chronological order

**Verify:**
- Each connection gets a unique user ID
- Messages broadcast to all connected users
- Real-time synchronization works

---

### Test 5: Multiple Rooms

**Steps:**
1. Open **two browser tabs**
2. Tab 1: Connect to room "room1"
3. Tab 2: Connect to room "room2"
4. Send messages in each room

**Expected Result:**
- Messages in "room1" only appear in Tab 1
- Messages in "room2" only appear in Tab 2
- Rooms are isolated from each other
- Each room maintains separate message history

---

### Test 6: Message History on Reconnect

**Steps:**
1. Connect to room "history-test"
2. Send 3-5 messages
3. Disconnect
4. Connect again to the same room "history-test"

**Expected Result:**
- Previous messages (up to 50) are loaded
- Messages appear in chronological order
- New messages can be sent
- History persists across connections

**Verify in Database:**
```bash
docker-compose exec postgres psql -U postgres -d chatdb -c "SELECT COUNT(*) FROM messages WHERE room_id = 'history-test';"
```

---

### Test 7: Disconnect and Reconnect

**Steps:**
1. Connect to a room
2. Send a message
3. Click "Disconnect"
4. Connect again to the same room

**Expected Result:**
- Status changes to "Disconnected"
- Can reconnect successfully
- Previous messages are loaded
- Can send new messages

---

### Test 8: Enter Key Functionality

**Steps:**
1. Connect to a room
2. Type a message
3. Press Enter key (instead of clicking Send)

**Expected Result:**
- Message is sent
- Works the same as clicking Send button

---

## Advanced Functionality Tests

### Test 9: Multi-Instance Scaling (Redis Pub/Sub)

**Purpose:** Verify messages sync across multiple FastAPI instances

**Steps:**
1. **Start first instance** (already running on port 8000)
2. **Start second instance**:
   ```bash
   # In a new terminal, run without Docker
   # First, set environment variables
   export DATABASE_URL="postgresql://postgres:postgres@localhost:5435/chatdb"
   export REDIS_URL="redis://localhost:6379/0"
   
   # Install dependencies if not already done
   pip install -r requirements.txt
   
   # Run second instance on different port
   uvicorn app.main:app --port 8001 --host 0.0.0.0
   ```

3. **Test cross-instance messaging**:
   - Open Tab 1: Connect to `ws://localhost:8000/ws/test-room`
   - Open Tab 2: Connect to `ws://localhost:8001/ws/test-room`
   - Send message from Tab 1
   - Check Tab 2 (should receive message)

**Expected Result:**
- Messages sent to instance 1 appear in instance 2
- Messages sent to instance 2 appear in instance 1
- Redis pub/sub is working correctly
- Horizontal scaling works

**Alternative: Using Docker Compose Scaling:**
```bash
# Scale app service to 3 instances
docker-compose up --scale app=3

# Note: You'll need to use different ports or a load balancer
# This is more complex, so manual testing is easier
```

---

### Test 10: Database Persistence

**Steps:**
1. Connect to room "persistence-test"
2. Send 5 messages
3. Stop all containers: `docker-compose down`
4. Start containers again: `docker-compose up`
5. Connect to room "persistence-test"

**Expected Result:**
- Previous messages are still there
- Data persisted in PostgreSQL volume
- Messages load correctly

**Verify Database:**
```bash
# Check messages in database
docker-compose exec postgres psql -U postgres -d chatdb -c "SELECT room_id, sender_id, content, timestamp FROM messages ORDER BY timestamp DESC LIMIT 10;"
```

---

### Test 11: Redis Persistence

**Steps:**
1. Connect to a room
2. Send messages
3. Check Redis:
   ```bash
   docker-compose exec redis redis-cli
   # In Redis CLI:
   KEYS *
   # Should see room channels if any active
   ```

**Expected Result:**
- Redis is running
- Can connect to Redis
- Pub/sub channels exist for active rooms

---

### Test 12: Error Handling

**Test Invalid Input:**
1. Connect to a room
2. Try sending empty message (just spaces)
3. Try sending very long message

**Expected Result:**
- Empty messages are ignored (not sent)
- Long messages are handled (check if there's a limit)

**Test Connection Loss:**
1. Connect to a room
2. Stop the app container: `docker-compose stop app`
3. Try sending a message
4. Restart app: `docker-compose start app`

**Expected Result:**
- Connection closes gracefully
- Error handling works
- Can reconnect after restart

---

## Health Check Tests

### Test 13: Health Endpoint

**Steps:**
1. Open browser: `http://localhost:8000/health`
2. Or use curl: `curl http://localhost:8000/health`

**Expected Result:**
```json
{"status": "healthy"}
```

---

## Performance Tests

### Test 14: Multiple Concurrent Connections

**Steps:**
1. Open 10+ browser tabs
2. Connect all to the same room
3. Send messages from different tabs
4. Monitor performance

**Expected Result:**
- All connections work
- Messages broadcast to all tabs
- No performance degradation
- Check Docker logs for errors

**Monitor Resources:**
```bash
# Check container resource usage
docker stats

# Check app logs
docker-compose logs -f app
```

---

### Test 15: Message Load Test

**Steps:**
1. Connect to a room
2. Send 100+ messages quickly
3. Check database performance
4. Verify all messages are stored

**Expected Result:**
- All messages are saved
- No data loss
- Performance remains acceptable
- Check database: `SELECT COUNT(*) FROM messages;`

---

## Verification Commands

### Check Service Status
```bash
# Check all services
docker-compose ps

# Check specific service logs
docker-compose logs app
docker-compose logs postgres
docker-compose logs redis

# Follow logs in real-time
docker-compose logs -f app
```

### Database Verification
```bash
# Connect to PostgreSQL
docker-compose exec postgres psql -U postgres -d chatdb

# Useful SQL queries:
# Count total messages
SELECT COUNT(*) FROM messages;

# Messages by room
SELECT room_id, COUNT(*) FROM messages GROUP BY room_id;

# Recent messages
SELECT * FROM messages ORDER BY timestamp DESC LIMIT 10;

# Messages in specific room
SELECT * FROM messages WHERE room_id = 'general' ORDER BY timestamp DESC LIMIT 50;
```

### Redis Verification
```bash
# Connect to Redis CLI
docker-compose exec redis redis-cli

# Useful Redis commands:
# List all keys
KEYS *

# Check pub/sub channels
PUBSUB CHANNELS

# Monitor messages (in another terminal)
docker-compose exec redis redis-cli MONITOR
```

### Network Verification
```bash
# Check if services can communicate
docker-compose exec app ping postgres
docker-compose exec app ping redis

# Check environment variables
docker-compose exec app env | grep -E "DATABASE|REDIS"
```

---

## Browser Developer Tools Testing

### WebSocket Inspection

1. **Open Developer Tools** (F12)
2. **Go to Network tab**
3. **Filter by WS** (WebSocket)
4. **Connect to a room**
5. **Click on the WebSocket connection**
6. **Check Messages tab**

**What to Look For:**
- Connection established (status 101)
- Messages sent/received
- Connection close events
- Any errors

### Console Logging

**Check Browser Console for:**
- WebSocket connection status
- Any JavaScript errors
- Message sending/receiving logs

---

## Troubleshooting Common Issues

### Issue: Can't connect to WebSocket
**Check:**
- Is app container running? `docker-compose ps`
- Check app logs: `docker-compose logs app`
- Verify port 8000 is accessible
- Check browser console for errors

### Issue: Messages not appearing
**Check:**
- Is Redis running? `docker-compose ps redis`
- Check Redis logs: `docker-compose logs redis`
- Verify WebSocket connection is open
- Check browser console for errors

### Issue: Messages not persisting
**Check:**
- Is PostgreSQL running? `docker-compose ps postgres`
- Check database: `docker-compose exec postgres psql -U postgres -d chatdb -c "SELECT COUNT(*) FROM messages;"`
- Verify database connection in app logs

### Issue: Multi-instance not working
**Check:**
- Are both instances connected to same Redis?
- Check Redis pub/sub: `docker-compose exec redis redis-cli PUBSUB CHANNELS`
- Verify environment variables are correct
- Check logs from both instances

---

## Test Checklist

Use this checklist to verify all functionality:

- [ ] Application starts successfully
- [ ] Can connect to a room
- [ ] Can send messages
- [ ] Can receive messages
- [ ] Multiple users in same room receive messages
- [ ] Different rooms are isolated
- [ ] Message history loads on reconnect
- [ ] Disconnect/reconnect works
- [ ] Enter key sends messages
- [ ] Multi-instance scaling works (if tested)
- [ ] Database persistence works
- [ ] Health endpoint responds
- [ ] Error handling works
- [ ] No console errors in browser
- [ ] WebSocket connection is stable

---

## Automated Testing (Future)

For automated testing, consider:
- **pytest** for unit tests
- **pytest-asyncio** for async tests
- **WebSocket client libraries** for WebSocket testing
- **Testcontainers** for integration tests with Docker

Example test structure:
```
tests/
├── test_websocket.py
├── test_database.py
├── test_redis.py
└── test_integration.py
```

