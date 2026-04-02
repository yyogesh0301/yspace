import { useEffect, useRef, useState, useCallback } from 'react'

const WS_BASE = import.meta.env.VITE_WS_URL || ''

function getWsBase() {
  if (WS_BASE) return WS_BASE
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${window.location.host}`
}

export function useWebSocket({ roomCode, token, roomPassword, onError }) {
  const wsRef = useRef(null)
  const [status, setStatus] = useState('connecting') // connecting | connected | disconnected | error
  const [messages, setMessages] = useState([])
  const [onlineUsers, setOnlineUsers] = useState([])
  const [typingUsers, setTypingUsers] = useState([]) // display_names currently typing
  const typingTimers = useRef({})

  const connect = useCallback(() => {
    if (!token || !roomCode) return

    const url = `${getWsBase()}/ws/${roomCode}?token=${token}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      // If private room, send password as first message
      if (roomPassword) {
        ws.send(JSON.stringify({ type: 'auth', room_password: roomPassword }))
      }
    }

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)

      switch (data.type) {
        case 'connected':
          setStatus('connected')
          setOnlineUsers(data.online_users || [])
          setMessages(
            (data.history || []).map((m) => ({ ...m, id: crypto.randomUUID() }))
          )
          break

        case 'message':
          setMessages((prev) => [...prev, { ...data, id: crypto.randomUUID() }])
          // Clear typing indicator for this sender
          clearTyping(data.display_name)
          break

        case 'user_joined':
        case 'user_left':
          setOnlineUsers(data.online_users || [])
          break

        case 'typing':
          handleTypingIndicator(data.display_name)
          break

        case 'error':
          setStatus('error')
          onError?.(data.message)
          ws.close()
          break

        default:
          break
      }
    }

    ws.onclose = () => setStatus('disconnected')
    ws.onerror = () => setStatus('error')
  }, [roomCode, token, roomPassword])

  const handleTypingIndicator = (displayName) => {
    setTypingUsers((prev) => (prev.includes(displayName) ? prev : [...prev, displayName]))
    // Auto-clear after 3s of no new typing event
    clearTimeout(typingTimers.current[displayName])
    typingTimers.current[displayName] = setTimeout(() => clearTyping(displayName), 3000)
  }

  const clearTyping = (displayName) => {
    setTypingUsers((prev) => prev.filter((n) => n !== displayName))
    clearTimeout(typingTimers.current[displayName])
    delete typingTimers.current[displayName]
  }

  useEffect(() => {
    connect()
    return () => {
      wsRef.current?.close()
    }
  }, [connect])

  const sendMessage = useCallback((content) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'message', content }))
    }
  }, [])

  const sendTyping = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing' }))
    }
  }, [])

  return { status, messages, onlineUsers, typingUsers, sendMessage, sendTyping }
}
