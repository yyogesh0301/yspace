/**
 * Chat Room Application - Frontend JavaScript
 * 
 * Handles WebSocket connections, message sending/receiving,
 * and UI updates for the real-time chat application.
 */

// Configuration - Backend API URL
// In production, this should be set to your backend URL
const API_URL = window.location.origin; // Use same origin, or set to backend URL
const WS_URL = API_URL.replace(/^http/, 'ws'); // Convert http to ws

// Application state
let ws = null;
let currentRoom = null;
let userId = null;

/**
 * Update connection status display
 */
function updateStatus(message, isConnected = false) {
    const status = document.getElementById('status');
    status.textContent = message;
    status.className = isConnected ? 'connected' : '';
}

/**
 * Add a message to the chat display
 */
function addMessage(senderId, content, timestamp) {
    const messagesDiv = document.getElementById('messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    
    const header = document.createElement('div');
    header.className = 'message-header';
    const time = new Date(timestamp).toLocaleTimeString();
    header.textContent = `${senderId.substring(0, 8)} @ ${time}`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = content;
    
    messageDiv.appendChild(header);
    messageDiv.appendChild(contentDiv);
    messagesDiv.appendChild(messageDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

/**
 * Connect to a chat room via WebSocket
 */
async function connect() {
    const roomInput = document.getElementById('room-input');
    const room = roomInput.value.trim() || 'general';
    
    if (ws && ws.readyState === WebSocket.OPEN) {
        alert('Already connected!');
        return;
    }

    // Construct WebSocket URL
    const wsUrl = `${WS_URL}/ws/${room}`;
    
    console.log('Connecting to:', wsUrl);
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log('WebSocket connected');
        updateStatus(`Connected to room: ${room}`, true);
        currentRoom = room;
        document.getElementById('connect-btn').disabled = true;
        document.getElementById('disconnect-btn').disabled = false;
        document.getElementById('room-input').disabled = true;
        document.getElementById('message-input').disabled = false;
        document.getElementById('send-btn').disabled = false;
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'connection') {
                userId = data.user_id;
                updateStatus(`Connected to room: ${room} (Your ID: ${userId.substring(0, 8)})`, true);
                
                // Display history messages
                if (data.history && data.history.length > 0) {
                    data.history.forEach(msg => {
                        addMessage(msg.sender_id, msg.content, msg.timestamp);
                    });
                }
            } else if (data.type === 'message') {
                addMessage(data.sender_id, data.content, data.timestamp);
            }
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateStatus('Connection error');
    };

    ws.onclose = () => {
        console.log('WebSocket disconnected');
        updateStatus('Disconnected');
        currentRoom = null;
        userId = null;
        document.getElementById('connect-btn').disabled = false;
        document.getElementById('disconnect-btn').disabled = true;
        document.getElementById('room-input').disabled = false;
        document.getElementById('message-input').disabled = true;
        document.getElementById('send-btn').disabled = true;
    };
}

/**
 * Disconnect from the chat room
 */
function disconnect() {
    if (ws) {
        ws.close();
        ws = null;
    }
}

/**
 * Send a message to the current room
 */
function sendMessage() {
    const messageInput = document.getElementById('message-input');
    const content = messageInput.value.trim();
    
    if (!content || !ws || ws.readyState !== WebSocket.OPEN) {
        return;
    }

    try {
        ws.send(JSON.stringify({
            type: 'message',
            content: content
        }));
        messageInput.value = '';
    } catch (error) {
        console.error('Error sending message:', error);
        updateStatus('Error sending message');
    }
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    // Allow Enter key to send message
    document.getElementById('message-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    // Allow Enter key to connect
    document.getElementById('room-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            connect();
        }
    });
});

