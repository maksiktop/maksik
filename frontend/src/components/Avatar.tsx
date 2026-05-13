import { motion } from 'framer-motion'

interface AvatarProps {
  src?: string | null
  name: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  isSpeaking?: boolean
}

const sizeMap = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-24 h-24 text-3xl',
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function getColor(name: string): string {
  const colors = [
    'from-indigo-500 to-purple-500',
    'from-pink-500 to-rose-500',
    'from-emerald-500 to-teal-500',
    'from-amber-500 to-orange-500',
    'from-cyan-500 to-blue-500',
    'from-violet-500 to-fuchsia-500',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
}

export default function Avatar({ src, name, size = 'md', className = '', isSpeaking }: AvatarProps) {
  return (
    <motion.div
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden flex-shrink-0 ${sizeMap[size]} ${className}`}
      animate={isSpeaking ? { boxShadow: ['0 0 0 0 rgba(99,102,241,0)', '0 0 0 4px rgba(99,102,241,0.5)', '0 0 0 0 rgba(99,102,241,0)'] } : {}}
      transition={isSpeaking ? { duration: 1.5, repeat: Infinity } : {}}
    >
      {src ? (
        <img src={src} alt={name} className="w-full h-full object-cover" />
      ) : (
        <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${getColor(name)} font-semibold text-white`}>
          {getInitials(name)}
        </div>
      )}
    </motion.div>
  )
}
