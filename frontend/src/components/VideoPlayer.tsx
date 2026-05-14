import { useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { MicOff } from 'lucide-react'
import Avatar from './Avatar'

interface VideoPlayerProps {
  stream: MediaStream | null
  displayName: string
  avatarUrl: string | null
  emoji?: string | null
  nameColor?: string | null
  profileColor?: string | null
  isMuted?: boolean
  isVideoOff?: boolean
  isSpeaking?: boolean
  isLocal?: boolean
  size?: 'normal' | 'large' | 'small'
}

export default function VideoPlayer({
  stream,
  displayName,
  avatarUrl,
  emoji,
  nameColor,
  profileColor,
  isMuted,
  isVideoOff,
  isSpeaking,
  isLocal,
  size = 'normal',
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  const hasVideo = stream && stream.getVideoTracks().some((t) => t.enabled) && !isVideoOff

  const sizeClasses = {
    small: 'aspect-video min-h-[80px] sm:min-h-[120px]',
    normal: 'aspect-video min-h-[140px] sm:min-h-[200px]',
    large: 'aspect-video min-h-[200px] sm:min-h-[400px]',
  }

  const borderStyle = profileColor
    ? { borderColor: profileColor, borderWidth: '2px', borderStyle: 'solid' as const }
    : undefined

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className={`relative rounded-2xl overflow-hidden glass ${sizeClasses[size]} ${
        isSpeaking ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-dark-900' : ''
      }`}
      style={!isSpeaking ? borderStyle : undefined}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`w-full h-full object-cover ${isLocal ? 'mirror' : ''}`}
          style={isLocal ? { transform: 'scaleX(-1)' } : undefined}
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center bg-dark-800"
          style={profileColor ? { backgroundColor: `${profileColor}20` } : undefined}
        >
          <Avatar
            src={avatarUrl}
            name={displayName}
            size={size === 'large' ? 'xl' : 'lg'}
            isSpeaking={isSpeaking}
          />
        </div>
      )}

      {/* Name label */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-xs text-white">
          {isSpeaking && (
            <motion.div
              animate={{ scale: [1, 1.3, 1] }}
              transition={{ duration: 0.5, repeat: Infinity }}
              className="w-2 h-2 rounded-full bg-green-400"
            />
          )}
          {emoji && <span className="text-sm">{emoji}</span>}
          <span style={nameColor ? { color: nameColor } : undefined}>
            {displayName}{isLocal ? ' (Вы)' : ''}
          </span>
        </div>
        {isMuted && (
          <div className="px-2 py-1 rounded-lg bg-red-500/80 backdrop-blur-sm">
            <MicOff className="w-3 h-3 text-white" />
          </div>
        )}
      </div>
    </motion.div>
  )
}
