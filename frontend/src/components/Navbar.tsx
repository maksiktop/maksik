import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Video, LogOut, User, Plus, Search } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import Avatar from './Avatar'

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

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

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link to="/dashboard">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl glass glass-hover text-sm"
                  >
                    <Search className="w-4 h-4" />
                    <span className="hidden sm:inline">Поиск</span>
                  </motion.button>
                </Link>
                <Link to="/dashboard?create=true">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl gradient-bg text-white text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="hidden sm:inline">Создать</span>
                  </motion.button>
                </Link>
                <Link to="/profile" className="flex items-center gap-2">
                  <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
                  <span className="hidden sm:inline text-sm text-dark-300">{user.display_name}</span>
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
        </div>
      </div>
    </motion.nav>
  )
}
