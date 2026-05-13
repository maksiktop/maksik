import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Video, Users, Shield, Zap, Globe, Sparkles } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

const features = [
  { icon: Video, title: 'HD Видео и Аудио', desc: 'Кристально чистое качество связи с адаптивным битрейтом' },
  { icon: Users, title: 'Комнаты', desc: 'Создавайте комнаты и приглашайте людей по ссылке' },
  { icon: Shield, title: 'Безопасность', desc: 'Шифрование WebRTC для защиты ваших переговоров' },
  { icon: Zap, title: 'Мгновенное подключение', desc: 'Peer-to-peer соединение без задержек' },
  { icon: Globe, title: 'Гостевой доступ', desc: 'Присоединяйтесь без регистрации по ссылке' },
  { icon: Sparkles, title: 'Два режима', desc: 'Режим спикера или галерея — как вам удобнее' },
]

export default function Home() {
  const { user } = useAuthStore()

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative pt-16 pb-16 sm:pt-20 sm:pb-32 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass text-sm text-dark-300 mb-8"
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            Бесплатные видеозвонки для всех
          </motion.div>

          <motion.h1
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="text-4xl sm:text-5xl md:text-7xl font-extrabold leading-tight mb-6"
          >
            <span className="text-white">Общайтесь</span>
            <br />
            <span className="gradient-text">без границ</span>
          </motion.h1>

          <motion.p
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="text-base sm:text-xl text-dark-400 max-w-2xl mx-auto mb-8 sm:mb-10 px-2"
          >
            ТелеМост — платформа для видеозвонков. Создайте комнату, поделитесь ссылкой
            и начните общаться в один клик.
          </motion.p>

          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            {user ? (
              <Link to="/dashboard">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-6 sm:px-8 py-3 sm:py-4 rounded-2xl gradient-bg text-white text-base sm:text-lg font-semibold shadow-lg shadow-indigo-500/25"
                >
                  Мои комнаты
                </motion.button>
              </Link>
            ) : (
              <>
                <Link to="/register">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-6 sm:px-8 py-3 sm:py-4 rounded-2xl gradient-bg text-white text-base sm:text-lg font-semibold shadow-lg shadow-indigo-500/25"
                  >
                    Начать бесплатно
                  </motion.button>
                </Link>
                <Link to="/login">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-6 sm:px-8 py-3 sm:py-4 rounded-2xl glass glass-hover text-base sm:text-lg font-medium"
                  >
                    Войти
                  </motion.button>
                </Link>
              </>
            )}
          </motion.div>
        </div>

        {/* Decorative floating elements */}
        <motion.div
          animate={{ y: [0, -20, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-40 left-10 w-20 h-20 rounded-2xl gradient-bg opacity-20 blur-sm hidden sm:block"
        />
        <motion.div
          animate={{ y: [0, 20, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-60 right-20 w-16 h-16 rounded-full bg-purple-500 opacity-20 blur-sm hidden sm:block"
        />
      </section>

      {/* Features */}
      <section className="py-12 sm:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.h2
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-2xl sm:text-3xl md:text-4xl font-bold text-center mb-8 sm:mb-16"
          >
            Всё что нужно для <span className="gradient-text">видеосвязи</span>
          </motion.h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -4 }}
                className="glass rounded-2xl p-6 glass-hover"
              >
                <div className="w-12 h-12 rounded-xl gradient-bg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-dark-400 text-sm">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-6 sm:py-8 px-4 border-t border-white/5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-dark-500">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-indigo-500" />
            <span>ТелеМост</span>
          </div>
          <span>maksiktopik.ru</span>
        </div>
      </footer>
    </div>
  )
}
