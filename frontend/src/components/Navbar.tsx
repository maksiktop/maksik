import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Video, LogOut, User, Plus, Search, Menu, X } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import Avatar from './Avatar'

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 left-0 right-0 z-50 glass border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 group">
            <motion.div
              whileHover={{ rotate: 15 }}
              className="p-2 rounded-xl gradient-bg"
            >
              <Video className="w-5 h-5 text-white" />
            </motion.div>
            <span className="text-xl font-bold gradient-text">ТелеМост</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <Link to="/dashboard">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl glass glass-hover text-sm"
                  >
                    <Search className="w-4 h-4" />
                    Поиск
                  </motion.button>
                </Link>
                <Link to="/dashboard?create=true">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl gradient-bg text-white text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    Создать
                  </motion.button>
                </Link>
                <Link to="/profile" className="flex items-center gap-2">
                  <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
                  <span className="text-sm" style={{ color: user.name_color || undefined }}>
                    {user.emoji && <span className="mr-1">{user.emoji}</span>}
                    {user.display_name}
                  </span>
                </Link>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleLogout}
                  className="p-2 rounded-xl glass glass-hover text-dark-400 hover:text-red-400"
                >
                  <LogOut className="w-4 h-4" />
                </motion.button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 rounded-xl glass glass-hover text-sm"
                  >
                    Войти
                  </motion.button>
                </Link>
                <Link to="/register">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 rounded-xl gradient-bg text-white text-sm font-medium"
                  >
                    Регистрация
                  </motion.button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-xl glass glass-hover text-dark-300"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden border-t border-white/5"
          >
            <div className="px-4 py-3 space-y-2">
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl glass-hover text-sm">
                    <Search className="w-4 h-4" /> Поиск комнат
                  </Link>
                  <Link to="/dashboard?create=true" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl gradient-bg text-white text-sm font-medium">
                    <Plus className="w-4 h-4" /> Создать комнату
                  </Link>
                  <Link to="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-3 py-3 rounded-xl glass-hover text-sm">
                    <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
                    <span style={{ color: user.name_color || undefined }}>
                      {user.emoji && <span className="mr-1">{user.emoji}</span>}
                      {user.display_name}
                    </span>
                  </Link>
                  <button onClick={() => { handleLogout(); setMobileOpen(false) }} className="flex items-center gap-3 px-3 py-3 rounded-xl glass-hover text-sm text-red-400 w-full">
                    <LogOut className="w-4 h-4" /> Выйти
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="block px-3 py-3 rounded-xl glass-hover text-sm text-center">
                    Войти
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="block px-3 py-3 rounded-xl gradient-bg text-white text-sm font-medium text-center">
                    Регистрация
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  )
}
