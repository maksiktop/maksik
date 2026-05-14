import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Save, Loader2, Smile, Palette, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/api/client'
import type { User } from '@/types'
import Avatar from '@/components/Avatar'

const EMOJI_LIST = [
  '😀', '😎', '🤩', '😇', '🥳', '😜', '🤗', '😈',
  '🔥', '⭐', '💎', '🎮', '🎯', '🚀', '💡', '🎵',
  '🌈', '🦊', '🐱', '🐶', '🦁', '🐼', '🦄', '🐉',
  '👑', '💪', '✌️', '🤘', '💜', '💙', '💚', '💛',
  '🏆', '⚡', '🎸', '🎨', '🌟', '🍀', '🎭', '🧊',
]

const COLOR_PRESETS = [
  '#FF6B6B', '#FF8E53', '#FFC107', '#4ECB71', '#26C6DA',
  '#42A5F5', '#7E57C2', '#EC407A', '#AB47BC', '#26A69A',
  '#EF5350', '#FF7043', '#FFCA28', '#66BB6A', '#29B6F6',
  '#5C6BC0', '#8D6E63', '#78909C', '#FFFFFF', '#E0E0E0',
]

export default function Profile() {
  const { user, setUser } = useAuthStore()
  const [displayName, setDisplayName] = useState(user?.display_name || '')
  const [emoji, setEmoji] = useState(user?.emoji || '')
  const [nameColor, setNameColor] = useState(user?.name_color || '')
  const [profileColor, setProfileColor] = useState(user?.profile_color || '')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showNameColorPicker, setShowNameColorPicker] = useState(false)
  const [showProfileColorPicker, setShowProfileColorPicker] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!user) return null

  const handleSave = async () => {
    setSaving(true)
    try {
      const updated = await api.patch<User>('/auth/me', {
        display_name: displayName,
        emoji: emoji || '',
        name_color: nameColor || '',
        profile_color: profileColor || '',
      })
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
            <div
              className="rounded-full"
              style={profileColor ? { boxShadow: `0 0 0 3px ${profileColor}` } : undefined}
            >
              <Avatar src={user.avatar_url} name={user.display_name} size="xl" />
            </div>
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

          {/* Preview of name with emoji and color */}
          <div className="mt-4 px-4 py-2 rounded-xl bg-black/40 flex items-center gap-2">
            {emoji && <span className="text-lg">{emoji}</span>}
            <span className="font-medium" style={{ color: nameColor || '#FFFFFF' }}>
              {displayName || user.display_name}
            </span>
          </div>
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

          {/* Emoji picker */}
          <div>
            <label className="block text-sm text-dark-300 mb-1.5">Смайлик рядом с ником</label>
            <div className="relative">
              <button
                onClick={() => {
                  setShowEmojiPicker(!showEmojiPicker)
                  setShowNameColorPicker(false)
                  setShowProfileColorPicker(false)
                }}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-left flex items-center justify-between hover:border-indigo-500/50 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Smile className="w-4 h-4 text-dark-400" />
                  {emoji ? (
                    <span className="text-lg">{emoji}</span>
                  ) : (
                    <span className="text-dark-500">Выберите смайлик</span>
                  )}
                </span>
                {emoji && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setEmoji('') }}
                    className="p-1 rounded-lg hover:bg-white/10 text-dark-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </button>

              <AnimatePresence>
                {showEmojiPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className="absolute z-20 mt-2 left-0 right-0 p-3 rounded-xl glass border border-white/10"
                  >
                    <div className="grid grid-cols-8 gap-1">
                      {EMOJI_LIST.map((e) => (
                        <button
                          key={e}
                          onClick={() => { setEmoji(e); setShowEmojiPicker(false) }}
                          className={`p-1.5 text-lg rounded-lg hover:bg-white/10 transition-colors ${
                            emoji === e ? 'bg-indigo-500/30 ring-1 ring-indigo-500' : ''
                          }`}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Name color picker */}
          <div>
            <label className="block text-sm text-dark-300 mb-1.5">Цвет ника</label>
            <div className="relative">
              <button
                onClick={() => {
                  setShowNameColorPicker(!showNameColorPicker)
                  setShowEmojiPicker(false)
                  setShowProfileColorPicker(false)
                }}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-left flex items-center justify-between hover:border-indigo-500/50 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-dark-400" />
                  {nameColor ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: nameColor }} />
                      <span style={{ color: nameColor }}>{nameColor}</span>
                    </span>
                  ) : (
                    <span className="text-dark-500">По умолчанию (белый)</span>
                  )}
                </span>
                {nameColor && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setNameColor('') }}
                    className="p-1 rounded-lg hover:bg-white/10 text-dark-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </button>

              <AnimatePresence>
                {showNameColorPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className="absolute z-20 mt-2 left-0 right-0 p-3 rounded-xl glass border border-white/10"
                  >
                    <div className="grid grid-cols-10 gap-1.5 mb-3">
                      {COLOR_PRESETS.map((c) => (
                        <button
                          key={c}
                          onClick={() => { setNameColor(c); setShowNameColorPicker(false) }}
                          className={`w-full aspect-square rounded-lg border-2 transition-transform hover:scale-110 ${
                            nameColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={nameColor || '#FFFFFF'}
                        onChange={(e) => setNameColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent"
                      />
                      <span className="text-xs text-dark-400">Или выберите свой цвет</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Profile color picker */}
          <div>
            <label className="block text-sm text-dark-300 mb-1.5">Цвет профиля</label>
            <div className="relative">
              <button
                onClick={() => {
                  setShowProfileColorPicker(!showProfileColorPicker)
                  setShowEmojiPicker(false)
                  setShowNameColorPicker(false)
                }}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-left flex items-center justify-between hover:border-indigo-500/50 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-dark-400" />
                  {profileColor ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: profileColor }} />
                      <span>{profileColor}</span>
                    </span>
                  ) : (
                    <span className="text-dark-500">По умолчанию</span>
                  )}
                </span>
                {profileColor && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setProfileColor('') }}
                    className="p-1 rounded-lg hover:bg-white/10 text-dark-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </button>

              <AnimatePresence>
                {showProfileColorPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    className="absolute z-20 mt-2 left-0 right-0 p-3 rounded-xl glass border border-white/10"
                  >
                    <div className="grid grid-cols-10 gap-1.5 mb-3">
                      {COLOR_PRESETS.map((c) => (
                        <button
                          key={c}
                          onClick={() => { setProfileColor(c); setShowProfileColorPicker(false) }}
                          className={`w-full aspect-square rounded-lg border-2 transition-transform hover:scale-110 ${
                            profileColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={profileColor || '#6366F1'}
                        onChange={(e) => setProfileColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent"
                      />
                      <span className="text-xs text-dark-400">Или выберите свой цвет</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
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
