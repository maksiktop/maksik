import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { Camera, Save, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/api/client'
import type { User } from '@/types'
import Avatar from '@/components/Avatar'

export default function Profile() {
  const { user, setUser } = useAuthStore()
  const [displayName, setDisplayName] = useState(user?.display_name || '')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!user) return null

  const handleSave = async () => {
    setSaving(true)
    try {
      const updated = await api.patch<User>('/auth/me', { display_name: displayName })
      setUser(updated)
      toast.success('Профиль обновлён!')
    } catch {
      toast.error('Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const updated = await api.post<User>('/auth/me/avatar', formData)
      setUser(updated)
      toast.success('Аватар обновлён!')
    } catch {
      toast.error('Ошибка загрузки аватара')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md glass rounded-3xl p-8"
      >
        <h1 className="text-2xl font-bold text-white text-center mb-8">Профиль</h1>

        <div className="flex flex-col items-center mb-8">
          <div className="relative group">
            <Avatar src={user.avatar_url} name={user.display_name} size="xl" />
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {uploading ? (
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              ) : (
                <Camera className="w-6 h-6 text-white" />
              )}
            </motion.button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>
          <p className="text-dark-400 text-sm mt-3">Нажмите для смены аватара</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-dark-300 mb-1.5">Логин</label>
            <input
              type="text"
              value={user.username}
              disabled
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-dark-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-sm text-dark-300 mb-1.5">Отображаемое имя</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 rounded-xl gradient-bg text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Сохранить
          </motion.button>
        </div>
      </motion.div>
    </div>
  )
}
