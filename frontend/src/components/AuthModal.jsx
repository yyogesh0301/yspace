import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function AuthModal({ onSuccess, onClose, defaultTab = 'guest' }) {
  const { continueAsGuest, login, register } = useAuth()
  const [tab, setTab] = useState(defaultTab) // 'guest' | 'login' | 'register'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setError('')
    setLoading(true)
    try {
      if (tab === 'guest') {
        await continueAsGuest()
      } else if (tab === 'login') {
        if (!username || !password) { setError('Fill in all fields'); setLoading(false); return }
        await login(username, password)
      } else {
        if (!username || !password) { setError('Fill in all fields'); setLoading(false); return }
        await register(username, password)
      }
      onSuccess()
    } catch (err) {
      setError(err.response?.data?.detail || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => { if (e.key === 'Enter') handleSubmit() }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
      <div className="bg-discord-secondary rounded-lg w-full max-w-sm p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-white font-bold text-lg">Join QuickChat</h2>
          <button onClick={onClose} className="text-discord-muted hover:text-white transition-colors">✕</button>
        </div>
        <p className="text-discord-muted text-sm mb-5">Choose how you want to join</p>

        {/* Tabs */}
        <div className="flex bg-discord-tertiary rounded-lg p-1 mb-5 gap-1">
          {[
            { key: 'guest', label: '👤 Guest' },
            { key: 'login', label: 'Login' },
            { key: 'register', label: 'Register' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => { setTab(key); setError('') }}
              className={`flex-1 text-sm py-1.5 rounded-md font-medium transition-colors ${
                tab === key
                  ? 'bg-discord-accent text-white'
                  : 'text-discord-subtext hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === 'guest' ? (
          <div className="mb-4 text-center">
            <p className="text-discord-subtext text-sm mb-2">
              You'll get a random name like <span className="text-white font-semibold">PurpleFox#821</span>
            </p>
            <p className="text-discord-muted text-xs">No password needed. Your name is saved in this browser.</p>
          </div>
        ) : (
          <div className="space-y-3 mb-4">
            <div>
              <label className="text-discord-subtext text-xs font-semibold uppercase block mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={handleKey}
                placeholder="your_username"
                autoFocus
                className="w-full bg-discord-tertiary text-discord-text placeholder-discord-muted px-3 py-2 rounded text-sm outline-none focus:ring-2 focus:ring-discord-accent"
              />
            </div>
            <div>
              <label className="text-discord-subtext text-xs font-semibold uppercase block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKey}
                placeholder="••••••••"
                className="w-full bg-discord-tertiary text-discord-text placeholder-discord-muted px-3 py-2 rounded text-sm outline-none focus:ring-2 focus:ring-discord-accent"
              />
            </div>
          </div>
        )}

        {error && <p className="text-discord-danger text-sm mb-3">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-discord-accent hover:bg-discord-accent-hover disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition-colors"
        >
          {loading ? '...' : tab === 'guest' ? 'Continue as Guest' : tab === 'login' ? 'Login' : 'Create Account'}
        </button>

        {tab === 'guest' && (
          <p className="text-discord-muted text-xs text-center mt-3">
            Want to keep your history?{' '}
            <button onClick={() => setTab('register')} className="text-discord-accent hover:underline">
              Register instead
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
