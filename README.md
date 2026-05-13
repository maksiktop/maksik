# ТелеМост — Платформа для видеозвонков

Веб-приложение для аудио и видеозвонков на базе WebRTC.

![TeleMost](https://img.shields.io/badge/TeleMost-Video%20Calls-6366f1?style=for-the-badge)

## Возможности

- **Комнаты** — создание комнат с названием и описанием
- **Ссылки** — генерация ссылок для приглашения участников
- **Регистрация/Вход** — авторизация с логином и паролем
- **Гостевой доступ** — вход без регистрации по ссылке
- **Поиск** — поиск комнат по названию
- **Аватарки** — загрузка аватарок для пользователей и комнат
- **Два режима отображения** — галерея (все участники) и спикер (активный говорящий)
- **Красивый дизайн** — стеклянный UI с плавными анимациями (Framer Motion)

## Стек технологий

### Backend
- **FastAPI** — REST API + WebSocket сигнальный сервер
- **SQLAlchemy** + **aiosqlite** — асинхронная ORM + SQLite
- **JWT** — аутентификация
- **Pillow** — обработка аватарок

### Frontend
- **React 18** + **TypeScript**
- **Vite** — сборка
- **Tailwind CSS** — стили
- **Framer Motion** — анимации
- **Zustand** — стейт менеджмент
- **WebRTC** — видео/аудио связь peer-to-peer

## Быстрый старт (разработка)

### Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Приложение будет доступно на `http://localhost:5173` (фронтенд проксирует API запросы на бэкенд).

## Продакшн деплой

Подробная инструкция по развёртыванию на VPS с SSL — см. файл [DEPLOY.md](./DEPLOY.md).

## Структура проекта

```
├── backend/
│   ├── main.py          # FastAPI приложение
│   ├── config.py        # Настройки
│   ├── database.py      # База данных
│   ├── models.py        # SQLAlchemy модели
│   ├── schemas.py       # Pydantic схемы
│   ├── auth.py          # JWT аутентификация
│   ├── utils.py         # Утилиты (аватарки)
│   ├── signaling.py     # WebSocket сигнальный сервер
│   └── routes/
│       ├── users.py     # Роуты пользователей
│       └── rooms.py     # Роуты комнат
├── frontend/
│   ├── src/
│   │   ├── api/         # HTTP клиент
│   │   ├── components/  # UI компоненты
│   │   ├── hooks/       # WebRTC хук
│   │   ├── pages/       # Страницы
│   │   ├── store/       # Zustand стор
│   │   └── types/       # TypeScript типы
│   └── ...
├── Dockerfile           # Multi-stage сборка
├── docker-compose.yml   # Docker Compose конфиг
├── nginx.conf           # Nginx конфиг для проксирования
└── DEPLOY.md            # Инструкция по деплою на VPS
```

## Домен

Приложение адаптировано под домен **maksiktopik.ru**.

## Лицензия

MIT
