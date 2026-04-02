import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AuthModal from '../components/AuthModal'
import api from '../api/client'

export default function Landing() {
  const { auth, logout } = useAuth()
  const navigate = useNavigate()

  const [roomInput, setRoomInput] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [pendingRoom, setPendingRoom] = useState('')

  // After auth resolves, send user to the room they wanted
  const handleAuthSuccess = () => {
    setShowAuth(false)
    if (pendingRoom) handleGo(pendingRoom)
  }

  const handleGo = async (roomCode = roomInput) => {
    const code = roomCode.trim().toLowerCase().replace(/\s+/g, '-')
    if (!code) return

    // Basic client-side validation
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(code) && code.length < 3) {
      setError('Room name must be at least 3 characters (letters, numbers, hyphens)')
      return
    }

    // Must have a token to join — get guest token if not logged in
    if (!auth) {
      setPendingRoom(code)
      setShowAuth(true)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data } = await api.get(`/rooms/${code}/status`)

      if (!data.exists) {
        // New room — navigate to it, ChatRoom will handle creation
        navigate(`/room/${code}`, { state: { isNew: true } })
      } else if (data.is_private) {
        // Existing private room — navigate, ChatRoom will ask for password
        navigate(`/room/${code}`, { state: { isPrivate: true } })
      } else {
        // Public room — just join
        navigate(`/room/${code}`)
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleGo()
  }

  return (
    <div className="min-h-screen bg-discord-tertiary flex flex-col">
      {/* Top nav */}
      <nav className="flex items-center justify-between px-8 py-4">
        <span className="text-white font-bold text-xl tracking-tight">💬 QuickChat</span>
        <div className="flex items-center gap-4">
          {auth ? (
            <>
              <span className="text-discord-subtext text-sm">
                {auth.isGuest ? '👤' : '✅'} {auth.displayName}
              </span>
              {auth.isGuest ? (
                // Guests: offer to upgrade to a real account
                <button
                  onClick={() => { setPendingRoom(''); setShowAuth(true) }}
                  className="bg-discord-accent hover:bg-discord-accent-hover text-white text-sm font-medium px-4 py-2 rounded transition-colors"
                >
                  Login / Register
                </button>
              ) : (
                // Registered users: show logout
                <button
                  onClick={logout}
                  className="text-discord-subtext hover:text-white text-sm transition-colors"
                >
                  Logout
                </button>
              )}
            </>
          ) : (
            <button
              onClick={() => { setPendingRoom(''); setShowAuth(true) }}
              className="bg-discord-accent hover:bg-discord-accent-hover text-white text-sm font-medium px-4 py-2 rounded transition-colors"
            >
              Login / Register
            </button>
          )}
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 -mt-16">
        <h1 className="text-5xl font-extrabold text-white mb-3 text-center">
          Start chatting instantly
        </h1>
        <p className="text-discord-subtext text-lg mb-10 text-center">
          No account needed. Just pick a room name and share the link.
        </p>

        {/* Room input */}
        <div className="w-full max-w-md">
          <div className="flex gap-2">
            <input
              type="text"
              value={roomInput}
              onChange={(e) => { setRoomInput(e.target.value); setError('') }}
              onKeyDown={handleKeyDown}
              placeholder="your-room-name"
              maxLength={50}
              className="flex-1 bg-discord-input text-discord-text placeholder-discord-muted px-4 py-3 rounded-lg text-base outline-none focus:ring-2 focus:ring-discord-accent transition-all"
              autoFocus
            />
            <button
              onClick={() => handleGo()}
              disabled={loading || !roomInput.trim()}
              className="bg-discord-accent hover:bg-discord-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              {loading ? '...' : 'Go →'}
            </button>
          </div>

          {error && <p className="text-discord-danger text-sm mt-2">{error}</p>}

          <p className="text-discord-muted text-sm mt-3 text-center">
            Share the link — anyone with it can join
          </p>
        </div>

        {/* Feature hints */}
        <div className="flex gap-8 mt-16 text-center">
          {[
            { icon: '⚡', label: 'Instant', sub: 'No signup required' },
            { icon: '🔒', label: 'Private rooms', sub: 'Password protect your room' },
            { icon: '📜', label: 'History', sub: 'Messages persist for members' },
          ].map(({ icon, label, sub }) => (
            <div key={label} className="flex flex-col items-center gap-1">
              <span className="text-2xl">{icon}</span>
              <span className="text-white font-semibold text-sm">{label}</span>
              <span className="text-discord-muted text-xs">{sub}</span>
            </div>
          ))}
        </div>
      </main>

      {showAuth && (
        <AuthModal
          onSuccess={handleAuthSuccess}
          onClose={() => { setShowAuth(false); setPendingRoom('') }}
          defaultTab={auth?.isGuest && !pendingRoom ? 'login' : 'guest'}
        />
      )}
    </div>
  )
}
