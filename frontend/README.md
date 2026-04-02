# Frontend - Chat Room Application

This directory contains the frontend files for the real-time chat room application.

## Structure

```
frontend/
├── index.html      # Main HTML file
├── css/
│   └── style.css   # Stylesheet
└── js/
    └── app.js      # JavaScript application logic
```

## Files

### `index.html`
- Main HTML structure
- Contains the chat interface elements
- Links to CSS and JavaScript files

### `css/style.css`
- All styling for the chat interface
- Responsive design
- Message display styles
- Button and input styling

### `js/app.js`
- WebSocket connection management
- Message sending and receiving
- UI state management
- Event handlers

## Configuration

The frontend is configured to connect to the backend automatically using the same origin. If you need to connect to a different backend URL, modify the `API_URL` constant in `js/app.js`:

```javascript
const API_URL = 'http://your-backend-url:8000';
```

## Development

### Local Development

1. **Option 1: Served by FastAPI** (Recommended)
   - The FastAPI backend serves the frontend files
   - Just run the backend: `docker-compose up` or `uvicorn app.main:app`
   - Access at: `http://localhost:8000`

2. **Option 2: Separate Frontend Server**
   - Use a simple HTTP server (e.g., Python's http.server, Node's http-server)
   - Update `API_URL` in `js/app.js` to point to your backend
   - Example with Python:
     ```bash
     cd frontend
     python -m http.server 3000
     ```
   - Access at: `http://localhost:3000`
   - Backend should be running on `http://localhost:8000`

### CORS Configuration

If running frontend and backend on different ports/origins, ensure CORS is properly configured in the backend (`app/main.py`). The current configuration allows all origins (`allow_origins=["*"]`), which should work for development.

For production, update CORS settings:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://your-frontend-domain.com"],  # Specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

## Features

- ✅ Real-time WebSocket communication
- ✅ Multiple chat rooms
- ✅ Message history display
- ✅ Connection status indicators
- ✅ Responsive design
- ✅ Keyboard shortcuts (Enter to send/connect)

## Browser Support

- Modern browsers with WebSocket support
- Chrome, Firefox, Safari, Edge (latest versions)

## Future Enhancements

- User authentication UI
- Typing indicators
- Online user list
- Message reactions
- File upload interface
- Dark mode
- Mobile-responsive improvements

