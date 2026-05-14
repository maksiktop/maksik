import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Users, Copy, ExternalLink, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import type { Room } from '@/types'
import Avatar from './Avatar'

interface RoomCardProps {
  room: Room
  index: number
}

export default function RoomCard({ room, index }: RoomCardProps) {
  const copyLink = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const url = room.share_url || `${window.location.origin}/room/${room.slug}`
    navigator.clipboard.writeText(url)
    toast.success('Ссылка скопирована!')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
    >
      <Link to={`/room/${room.slug}`} className="block">
        <div className="glass rounded-2xl p-5 glass-hover group cursor-pointer h-full">
          <div className="flex items-start gap-4">
            <Avatar src={room.avatar_url} name={room.name} size="lg" />
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-white truncate group-hover:text-indigo-400 transition-colors flex items-center gap-1.5">
                {room.name}
                {room.has_password && <Lock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />}
              </h3>
              {room.description && (
                <p className="text-sm text-dark-400 mt-1 line-clamp-2">{room.description}</p>
              )}
              <div className="flex items-center gap-2 mt-3 text-xs text-dark-500">
                {room.owner && (
                  <div className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span style={{ color: room.owner.name_color || undefined }}>
                      {room.owner.emoji && <span className="mr-0.5">{room.owner.emoji}</span>}
                      {room.owner.display_name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/5">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={copyLink}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-dark-300 transition-colors"
            >
              <Copy className="w-3 h-3" />
              Копировать ссылку
            </motion.button>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg gradient-bg text-xs text-white font-medium ml-auto"
            >
              <ExternalLink className="w-3 h-3" />
              Войти
            </motion.div>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
