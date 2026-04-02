import { createContext, useContext, useState, useCallback } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem('token')
    const displayName = localStorage.getItem('displayName')
    const isGuest = localStorage.getItem('isGuest') === 'true'
    return token ? { token, displayName, isGuest } : null
  })

  const saveAuth = useCallback((data) => {
    localStorage.setItem('token', data.token)
    localStorage.setItem('displayName', data.display_name)
    localStorage.setItem('isGuest', String(data.is_guest))
    setAuth({ token: data.token, displayName: data.display_name, isGuest: data.is_guest })
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('displayName')
    localStorage.removeItem('isGuest')
    setAuth(null)
  }, [])

  const continueAsGuest = useCallback(async () => {
    const res = await api.post('/auth/guest')
    saveAuth(res.data)
    return res.data
  }, [saveAuth])

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password })
    saveAuth(res.data)
    return res.data
  }, [saveAuth])

  const register = useCallback(async (username, password) => {
    const res = await api.post('/auth/register', { username, password })
    saveAuth(res.data)
    return res.data
  }, [saveAuth])

  return (
    <AuthContext.Provider value={{ auth, login, register, continueAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
