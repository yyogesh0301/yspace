import { useState, useEffect, useRef } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useWebSocket } from '../hooks/useWebSocket'
import api from '../api/client'

// ── Sub-components ────────────────────────────────────────────────────────────

function MessageBubble({ msg, myName }) {
  const isMe = msg.display_name === myName
  const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <div className={`msg-enter flex items-start gap-3 px-4 py-1 hover:bg-black/10 group`}>
      <div className="w-8 h-8 rounded-full bg-discord-accent flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">
        {msg.display_name[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className={`font-semibold text-sm ${isMe ? 'text-discord-accent' : 'text-white'}`}>
            {msg.display_name}
          </span>
          <span className="text-discord-muted text-xs opacity-0 group-hover:opacity-100 transition-opacity">
            {time}
          </span>
        </div>
        <p className="text-discord-text text-sm leading-relaxed break-words">{msg.content}</p>
      </div>
    </div>
  )
}

function OnlineUsers({ users }) {
  return (
    <div className="w-52 bg-discord-secondary flex-shrink-0 flex flex-col">
      <div className="px-4 py-3 border-b border-black/20">
        <h3 className="text-discord-muted text-xs font-semibold uppercase tracking-wider">
          Online — {users.length}
        </h3>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {users.map((u) => (
          <div key={u.user_id} className="flex items-center gap-2 px-4 py-1.5 hover:bg-white/5 rounded mx-1">
            <div className="relative">
              <div className="w-7 h-7 rounded-full bg-discord-accent flex items-center justify-center text-white text-xs font-bold">
                {u.display_name[0].toUpperCase()}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-discord-green rounded-full border-2 border-discord-secondary" />
            </div>
            <span className="text-discord-subtext text-sm truncate">{u.display_name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function TypingIndicator({ users }) {
  if (!users.length) return null
  const text = users.length === 1
    ? `${users[0]} is typing...`
    : `${users.slice(0, -1).join(', ')} and ${users.at(-1)} are typing...`
  return (
    <div className="px-4 pb-1 text-discord-muted text-xs italic h-5">{text}</div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ChatRoom() {
  const { roomCode } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { auth } = useAuth()

  const [roomPassword, setRoomPassword] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createPasswordInput, setCreatePasswordInput] = useState('')
  const [roomReady, setRoomReady] = useState(false)
  const [wsError, setWsError] = useState('')

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const typingTimeout = useRef(null)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)

  // Redirect to landing if not authenticated
  useEffect(() => {
    if (!auth) navigate('/')
  }, [auth, navigate])

  // Determine flow: new room, private, or direct join
  useEffect(() => {
    if (!auth) return

    if (state?.isNew) {
      setShowCreateModal(true)
    } else if (state?.isPrivate) {
      setShowPasswordModal(true)
    } else {
      setRoomReady(true)
    }
  }, [state, auth])

  const { status, messages, onlineUsers, typingUsers, sendMessage, sendTyping } = useWebSocket({
    roomCode: roomReady ? roomCode : null,
    token: auth?.token,
    roomPassword,
    onError: setWsError,
  })

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typingUsers])

  const handleCreateRoom = async () => {
    try {
      await api.post(`/rooms/${roomCode}`, { password: createPasswordInput || null })
      if (createPasswordInput) setRoomPassword(createPasswordInput)
      setShowCreateModal(false)
      setRoomReady(true)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create room'
      // Room may already exist (race condition), just join
      if (err.response?.status === 409) {
        setShowCreateModal(false)
        setRoomReady(true)
      } else {
        alert(msg)
      }
    }
  }

  const handleVerifyPassword = async () => {
    try {
      await api.post(`/rooms/${roomCode}/verify-password`, { password: passwordInput })
      setRoomPassword(passwordInput)
      setShowPasswordModal(false)
      setRoomReady(true)
    } catch {
      setPasswordError('Incorrect password')
    }
  }

  const handleSend = () => {
    const content = draft.trim()
    if (!content) return
    sendMessage(content)
    setDraft('')
    inputRef.current?.focus()
  }

  const handleInputChange = (e) => {
    setDraft(e.target.value)
    sendTyping()
    clearTimeout(typingTimeout.current)
    typingTimeout.current = setTimeout(() => {}, 2000)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!auth) return null

  return (
    <div className="flex flex-col h-screen bg-discord-bg">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-discord-secondary border-b border-black/20 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-discord-muted hover:text-white transition-colors text-lg">←</button>
          <span className="text-discord-muted font-bold">#</span>
          <h1 className="text-white font-semibold">{roomCode}</h1>
          <div className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-discord-green' : status === 'connecting' ? 'bg-discord-mention' : 'bg-discord-danger'}`} />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-discord-muted text-sm hidden sm:block">{auth.displayName}</span>
          <button
            onClick={copyLink}
            className="bg-discord-input hover:bg-white/10 text-discord-subtext hover:text-white text-xs px-3 py-1.5 rounded transition-colors"
          >
            {copied ? '✓ Copied!' : '🔗 Share'}
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Messages */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {wsError ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-discord-danger text-lg mb-2">⚠️ {wsError}</p>
                <button onClick={() => navigate('/')} className="text-discord-accent hover:underline text-sm">← Back to home</button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto py-4 space-y-0.5">
                {status === 'connecting' && (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-discord-muted animate-pulse">Connecting to #{roomCode}...</p>
                  </div>
                )}
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} msg={msg} myName={auth.displayName} />
                ))}
                {messages.length === 0 && status === 'connected' && (
                  <div className="px-4 py-8 text-center text-discord-muted">
                    <p className="text-2xl mb-2">👋</p>
                    <p className="font-semibold text-white">Welcome to #{roomCode}</p>
                    <p className="text-sm mt-1">This is the beginning of this room. Say hi!</p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
              <TypingIndicator users={typingUsers} />
            </>
          )}

          {/* Input */}
          <div className="px-4 pb-4 flex-shrink-0">
            <div className="flex items-center gap-2 bg-discord-input rounded-lg px-4 py-3">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={`Message #${roomCode}`}
                maxLength={2000}
                disabled={status !== 'connected'}
                className="flex-1 bg-transparent text-discord-text placeholder-discord-muted outline-none text-sm disabled:opacity-50"
              />
              <button
                onClick={handleSend}
                disabled={!draft.trim() || status !== 'connected'}
                className="text-discord-muted hover:text-white disabled:opacity-30 transition-colors text-lg"
              >
                ➤
              </button>
            </div>
          </div>
        </div>

        {/* Online users sidebar */}
        <OnlineUsers users={onlineUsers} />
      </div>

      {/* Create room modal */}
      {showCreateModal && (
        <Modal title={`Create #${roomCode}`} onClose={() => navigate('/')}>
          <p className="text-discord-subtext text-sm mb-4">
            This room doesn't exist yet. Create it now?
          </p>
          <div className="mb-4">
            <label className="text-discord-subtext text-xs font-semibold uppercase mb-1 block">
              Room password (optional)
            </label>
            <input
              type="password"
              value={createPasswordInput}
              onChange={(e) => setCreatePasswordInput(e.target.value)}
              placeholder="Leave blank for public room"
              className="w-full bg-discord-tertiary text-discord-text placeholder-discord-muted px-3 py-2 rounded text-sm outline-none focus:ring-2 focus:ring-discord-accent"
            />
            <p className="text-discord-muted text-xs mt-1">Set a password to make this room private 🔒</p>
          </div>
          <button
            onClick={handleCreateRoom}
            className="w-full bg-discord-accent hover:bg-discord-accent-hover text-white font-semibold py-2 rounded transition-colors"
          >
            Create Room
          </button>
        </Modal>
      )}

      {/* Password modal */}
      {showPasswordModal && (
        <Modal title={`🔒 #${roomCode} is private`} onClose={() => navigate('/')}>
          <p className="text-discord-subtext text-sm mb-4">Enter the room password to join.</p>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => { setPasswordInput(e.target.value); setPasswordError('') }}
            onKeyDown={(e) => e.key === 'Enter' && handleVerifyPassword()}
            placeholder="Room password"
            autoFocus
            className="w-full bg-discord-tertiary text-discord-text placeholder-discord-muted px-3 py-2 rounded text-sm outline-none focus:ring-2 focus:ring-discord-accent mb-1"
          />
          {passwordError && <p className="text-discord-danger text-xs mb-3">{passwordError}</p>}
          <button
            onClick={handleVerifyPassword}
            className="w-full bg-discord-accent hover:bg-discord-accent-hover text-white font-semibold py-2 rounded transition-colors mt-3"
          >
            Join Room
          </button>
        </Modal>
      )}
    </div>
  )
}

function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
      <div className="bg-discord-secondary rounded-lg w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-bold text-lg">{title}</h2>
          <button onClick={onClose} className="text-discord-muted hover:text-white transition-colors">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
