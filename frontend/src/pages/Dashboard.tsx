import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, X, Loader2, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '@/api/client'
import type { Room, RoomListResponse } from '@/types'
import RoomCard from '@/components/RoomCard'

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [rooms, setRooms] = useState<Room[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(searchParams.get('create') === 'true')
  const [newRoomName, setNewRoomName] = useState('')
  const [newRoomDesc, setNewRoomDesc] = useState('')
  const [newRoomPassword, setNewRoomPassword] = useState('')
  const [creating, setCreating] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'my'>('all')

  const fetchRooms = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      if (activeTab === 'my') params.set('my', 'true')
      const data = await api.get<RoomListResponse>(`/rooms?${params}`)
      setRooms(data.rooms)
      setTotal(data.total)
    } catch {
      toast.error('Не удалось загрузить комнаты')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRooms()
  }, [search, activeTab])

  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setShowCreate(true)
      setSearchParams({})
    }
  }, [searchParams, setSearchParams])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      await api.post<Room>('/rooms', {
        name: newRoomName,
        description: newRoomDesc || null,
        password: newRoomPassword || null,
      })
      toast.success('Комната создана!')
      setShowCreate(false)
      setNewRoomName('')
      setNewRoomDesc('')
      setNewRoomPassword('')
      fetchRooms()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ошибка создания')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-3xl font-bold text-white"
          >
            Комнаты
          </motion.h1>

          <motion.button
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl gradient-bg text-white font-medium"
          >
            <Plus className="w-4 h-4" />
            Создать комнату
          </motion.button>
        </div>

        {/* Search & Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск комнат по названию..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>
          <div className="flex rounded-xl overflow-hidden glass">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'all' ? 'gradient-bg text-white' : 'text-dark-400 hover:text-white'
              }`}
            >
              Все комнаты
            </button>
            <button
              onClick={() => setActiveTab('my')}
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === 'my' ? 'gradient-bg text-white' : 'text-dark-400 hover:text-white'
              }`}
            >
              Мои комнаты
            </button>
          </div>
        </div>

        {/* Room Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : rooms.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20"
          >
            <p className="text-dark-400 text-lg mb-4">
              {search ? 'Ничего не найдено' : 'Пока нет комнат'}
            </p>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowCreate(true)}
              className="px-6 py-3 rounded-xl gradient-bg text-white font-medium"
            >
              Создать первую комнату
            </motion.button>
          </motion.div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room, i) => (
                <RoomCard key={room.id} room={room} index={i} />
              ))}
            </div>
            <p className="text-center text-dark-500 text-sm mt-6">
              Показано {rooms.length} из {total}
            </p>
          </>
        )}

        {/* Create Modal */}
        <AnimatePresence>
          {showCreate && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowCreate(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md glass rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-white">Новая комната</h2>
                  <button onClick={() => setShowCreate(false)} className="text-dark-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label className="block text-sm text-dark-300 mb-1.5">Название</label>
                    <input
                      type="text"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="Название комнаты"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-dark-300 mb-1.5">Описание (необязательно)</label>
                    <textarea
                      value={newRoomDesc}
                      onChange={(e) => setNewRoomDesc(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                      placeholder="Опишите комнату..."
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-dark-300 mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        Пароль (необязательно)
                      </span>
                    </label>
                    <input
                      type="password"
                      value={newRoomPassword}
                      onChange={(e) => setNewRoomPassword(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="Оставьте пустым для открытой комнаты"
                    />
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={creating}
                    className="w-full py-3 rounded-xl gradient-bg text-white font-semibold disabled:opacity-50"
                  >
                    {creating ? 'Создание...' : 'Создать комнату'}
                  </motion.button>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
