import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Landing from './pages/Landing'
import ChatRoom from './pages/ChatRoom'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/room/:roomCode" element={<ChatRoom />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
