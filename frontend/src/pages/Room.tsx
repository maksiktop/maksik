import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, Video, VideoOff, PhoneOff,
  Copy, LayoutGrid, User, Loader2, LogIn, Lock, ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { useWebRTC } from '@/hooks/useWebRTC'
import VideoPlayer from '@/components/VideoPlayer'
import type { Room as RoomType, ViewMode } from '@/types'

export default function Room() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { user, token, guestJoin } = useAuthStore()
  const [room, setRoom] = useState<RoomType | null>(null)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('gallery')
  const [showGuestForm, setShowGuestForm] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [joining, setJoining] = useState(false)
  const [hasJoined, setHasJoined] = useState(false)
  const [roomPassword, setRoomPassword] = useState('')
  const [passwordVerified, setPasswordVerified] = useState(false)
  const [verifyingPassword, setVerifyingPassword] = useState(false)

  const webrtc = useWebRTC({
    roomSlug: slug || '',
    token: token || '',
    displayName: user?.display_name || 'Guest',
    avatarUrl: user?.avatar_url || null,
    emoji: user?.emoji,
    nameColor: user?.name_color,
    profileColor: user?.profile_color,
  })

  useEffect(() => {
    if (!slug) return
    api.get<RoomType>(`/rooms/${slug}`)
      .then(setRoom)
      .catch(() => {
        toast.error('Комната не найдена')
        navigate('/dashboard')
      })
      .finally(() => setLoading(false))
  }, [slug, navigate])

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setVerifyingPassword(true)
    try {
      await api.post(`/rooms/${slug}/verify-password`, { password: roomPassword })
      setPasswordVerified(true)
      toast.success('Пароль принят!')
    } catch {
      toast.error('Неверный пароль')
    } finally {
      setVerifyingPassword(false)
    }
  }

  const handleJoin = async () => {
    if (room?.has_password && !passwordVerified) {
      return
    }
    if (!user) {
      setShowGuestForm(true)
      return
    }
    setJoining(true)
    try {
      await webrtc.connect()
      setHasJoined(true)
    } catch {
      toast.error('Не удалось подключиться. Проверьте доступ к камере и микрофону.')
    } finally {
      setJoining(false)
    }
  }

  const handleGuestJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    setJoining(true)
    try {
      await guestJoin(guestName)
      // After guest join, we need to reconnect with new token
      setTimeout(async () => {
        try {
          await webrtc.connect()
          setHasJoined(true)
          setShowGuestForm(false)
        } catch {
          toast.error('Не удалось подключиться')
        } finally {
          setJoining(false)
        }
      }, 500)
    } catch {
      toast.error('Ошибка входа')
      setJoining(false)
    }
  }

  const handleLeave = () => {
    webrtc.disconnect()
    setHasJoined(false)
    navigate('/dashboard')
  }

  const copyLink = () => {
    const url = room?.share_url || window.location.href
    navigator.clipboard.writeText(url)
    toast.success('Ссылка скопирована!')
  }

  // Find the currently speaking user for speaker view
  const activeSpeaker = Array.from(webrtc.participants.entries()).find(
    ([id]) => webrtc.speakingUsers.has(id)
  )

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    )
  }

  if (!room) return null

  // Pre-join screen
  if (!hasJoined) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-20">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-lg text-center"
        >
          <div className="glass rounded-3xl p-8">
            <motion.div
              initial={{ rotate: -10 }}
              animate={{ rotate: 0 }}
              className="inline-flex p-4 rounded-2xl gradient-bg mb-6"
            >
              <Video className="w-10 h-10 text-white" />
            </motion.div>

            <h1 className="text-3xl font-bold text-white mb-2">{room.name}</h1>
            {room.has_password && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-medium mb-3">
                <Lock className="w-3 h-3" />
                Защищено паролем
              </span>
            )}
            {room.description && (
              <p className="text-dark-400 mb-6">{room.description}</p>
            )}

            <AnimatePresence mode="wait">
              {room.has_password && !passwordVerified ? (
                <motion.form
                  key="password-form"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onSubmit={handleVerifyPassword}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-sm text-dark-300 mb-1.5 text-left">
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        Введите пароль комнаты
                      </span>
                    </label>
                    <input
                      type="password"
                      value={roomPassword}
                      onChange={(e) => setRoomPassword(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="Пароль"
                      required
                      autoFocus
                    />
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={verifyingPassword}
                    className="w-full py-3 rounded-xl gradient-bg text-white font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {verifyingPassword ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-5 h-5" />
                    )}
                    {verifyingPassword ? 'Проверка...' : 'Подтвердить'}
                  </motion.button>
                </motion.form>
              ) : showGuestForm ? (
                <motion.form
                  key="guest-form"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onSubmit={handleGuestJoin}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-sm text-dark-300 mb-1.5 text-left">Ваше имя</label>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      placeholder="Как вас называть?"
                      required
                    />
                  </div>

                  <div className="flex gap-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={() => setShowGuestForm(false)}
                      className="flex-1 py-3 rounded-xl glass glass-hover font-medium"
                    >
                      Назад
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={joining}
                      className="flex-1 py-3 rounded-xl gradient-bg text-white font-semibold disabled:opacity-50"
                    >
                      {joining ? 'Подключение...' : 'Войти как гость'}
                    </motion.button>
                  </div>
                </motion.form>
              ) : (
                <motion.div
                  key="join-buttons"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-3"
                >
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleJoin}
                    disabled={joining}
                    className="w-full py-4 rounded-xl gradient-bg text-white text-lg font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {joining ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <LogIn className="w-5 h-5" />
                    )}
                    {user ? 'Присоединиться' : 'Войти как гость'}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={copyLink}
                    className="w-full py-3 rounded-xl glass glass-hover text-sm flex items-center justify-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    Скопировать ссылку
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    )
  }

  // In-call view
  const participantsList = Array.from(webrtc.participants.values())

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center justify-between px-4 py-3 glass border-b border-white/5"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <h2 className="text-sm sm:text-lg font-semibold text-white truncate">{room.name}</h2>
          <span className="px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 text-xs font-medium flex-shrink-0">
            {participantsList.length + 1}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setViewMode(viewMode === 'gallery' ? 'speaker' : 'gallery')}
            className={`p-2 rounded-xl glass glass-hover ${viewMode === 'gallery' ? 'text-indigo-400' : 'text-dark-400'}`}
            title={viewMode === 'gallery' ? 'Режим спикера' : 'Режим галереи'}
          >
            {viewMode === 'gallery' ? <User className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={copyLink}
            className="p-2 rounded-xl glass glass-hover text-dark-400"
          >
            <Copy className="w-4 h-4" />
          </motion.button>
        </div>
      </motion.div>

      {/* Video grid */}
      <div className="flex-1 p-2 sm:p-4 overflow-auto">
        <AnimatePresence mode="popLayout">
          {viewMode === 'gallery' ? (
            <motion.div
              key="gallery"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`grid gap-2 sm:gap-3 h-full ${
                participantsList.length === 0
                  ? 'grid-cols-1'
                  : participantsList.length <= 1
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : participantsList.length <= 3
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {/* Local video */}
              <VideoPlayer
                stream={webrtc.localStream}
                displayName={user?.display_name || 'Вы'}
                avatarUrl={user?.avatar_url || null}
                emoji={user?.emoji}
                nameColor={user?.name_color}
                profileColor={user?.profile_color}
                isMuted={webrtc.isMuted}
                isVideoOff={webrtc.isVideoOff}
                isSpeaking={webrtc.speakingUsers.has(webrtc.myId)}
                isLocal
              />

              {/* Remote videos */}
              {participantsList.map((p) => (
                <VideoPlayer
                  key={p.user_id}
                  stream={p.stream || null}
                  displayName={p.display_name}
                  avatarUrl={p.avatar_url}
                  emoji={p.emoji}
                  nameColor={p.name_color}
                  profileColor={p.profile_color}
                  isSpeaking={webrtc.speakingUsers.has(p.user_id)}
                />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="speaker"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col h-full gap-3"
            >
              {/* Active speaker - large */}
              <div className="flex-1">
                {activeSpeaker ? (
                  <VideoPlayer
                    stream={activeSpeaker[1].stream || null}
                    displayName={activeSpeaker[1].display_name}
                    avatarUrl={activeSpeaker[1].avatar_url}
                    emoji={activeSpeaker[1].emoji}
                    nameColor={activeSpeaker[1].name_color}
                    profileColor={activeSpeaker[1].profile_color}
                    isSpeaking
                    size="large"
                  />
                ) : (
                  <VideoPlayer
                    stream={webrtc.localStream}
                    displayName={user?.display_name || 'Вы'}
                    avatarUrl={user?.avatar_url || null}
                    emoji={user?.emoji}
                    nameColor={user?.name_color}
                    profileColor={user?.profile_color}
                    isMuted={webrtc.isMuted}
                    isVideoOff={webrtc.isVideoOff}
                    isLocal
                    size="large"
                  />
                )}
              </div>

              {/* Other participants - small strip */}
              {(participantsList.length > 0 || activeSpeaker) && (
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {/* Show local in strip if someone else is speaking */}
                  {activeSpeaker && (
                    <div className="w-32 sm:w-48 flex-shrink-0">
                      <VideoPlayer
                        stream={webrtc.localStream}
                        displayName={user?.display_name || 'Вы'}
                        avatarUrl={user?.avatar_url || null}
                        emoji={user?.emoji}
                        nameColor={user?.name_color}
                        profileColor={user?.profile_color}
                        isMuted={webrtc.isMuted}
                        isVideoOff={webrtc.isVideoOff}
                        isSpeaking={webrtc.speakingUsers.has(webrtc.myId)}
                        isLocal
                        size="small"
                      />
                    </div>
                  )}
                  {participantsList
                    .filter((p) => !activeSpeaker || p.user_id !== activeSpeaker[0])
                    .map((p) => (
                      <div key={p.user_id} className="w-48 flex-shrink-0">
                        <VideoPlayer
                          stream={p.stream || null}
                          displayName={p.display_name}
                          avatarUrl={p.avatar_url}
                          emoji={p.emoji}
                          nameColor={p.name_color}
                          profileColor={p.profile_color}
                          isSpeaking={webrtc.speakingUsers.has(p.user_id)}
                          size="small"
                        />
                      </div>
                    ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom controls */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex items-center justify-center gap-3 sm:gap-4 px-4 py-3 sm:py-4 glass border-t border-white/5"
      >
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={webrtc.toggleMute}
          className={`p-3 sm:p-4 rounded-2xl transition-colors ${
            webrtc.isMuted
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'glass glass-hover text-white'
          }`}
        >
          {webrtc.isMuted ? <MicOff className="w-5 h-5 sm:w-6 sm:h-6" /> : <Mic className="w-5 h-5 sm:w-6 sm:h-6" />}
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={webrtc.toggleVideo}
          className={`p-3 sm:p-4 rounded-2xl transition-colors ${
            webrtc.isVideoOff
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'glass glass-hover text-white'
          }`}
        >
          {webrtc.isVideoOff ? <VideoOff className="w-5 h-5 sm:w-6 sm:h-6" /> : <Video className="w-5 h-5 sm:w-6 sm:h-6" />}
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handleLeave}
          className="p-3 sm:p-4 rounded-2xl bg-red-500 hover:bg-red-600 text-white transition-colors"
        >
          <PhoneOff className="w-5 h-5 sm:w-6 sm:h-6" />
        </motion.button>
      </motion.div>
    </div>
  )
}
