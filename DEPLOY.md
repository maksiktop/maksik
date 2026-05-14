# Инструкция по развёртыванию ТелеМост на VPS

Подробная пошаговая инструкция для развёртывания приложения на VPS-сервере с доменом **maksiktopik.ru**.

---

## Требования к серверу

- **ОС**: Ubuntu 22.04 / 24.04 LTS
- **RAM**: от 1 ГБ
- **CPU**: от 1 ядра
- **Диск**: от 10 ГБ
- **Открытые порты**: 80, 443
- **Домен**: maksiktopik.ru (или ваш домен) с DNS A-записью, указывающей на IP сервера

---

## Шаг 1. Подготовка сервера

Подключитесь к серверу по SSH:
```bash
ssh root@YOUR_SERVER_IP
```

Обновите систему:
```bash
apt update && apt upgrade -y
```

Установите необходимые пакеты:
```bash
apt install -y curl git ufw
```

### Настройка файрвола

```bash
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP
ufw allow 443/tcp   # HTTPS
ufw --force enable
```

---

## Шаг 2. Установка Docker

```bash
# Добавить GPG ключ Docker
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg

# Добавить репозиторий Docker
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null

# Установить Docker
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Проверить установку
docker --version
docker compose version
```

---

## Шаг 3. Настройка DNS

В панели управления вашего домена добавьте DNS-записи:

| Тип | Имя | Значение |
|-----|-----|----------|
| A | @ | YOUR_SERVER_IP |
| A | www | YOUR_SERVER_IP |

**Важно**: подождите 5-15 минут после изменения DNS перед продолжением.

Проверьте что DNS работает:
```bash
dig +short maksiktopik.ru
# Должен вернуть IP вашего сервера
```

---

## Шаг 4. Клонирование проекта

```bash
cd /opt
git clone https://github.com/maksiktop/maksik.git telemost
cd telemost
```

---

## Шаг 5. Настройка переменных окружения

Создайте файл `.env`:
```bash
cat > .env << 'EOF'
# Секретный ключ для JWT (ОБЯЗАТЕЛЬНО ЗАМЕНИТЕ!)
# Сгенерировать: python3 -c "import secrets; print(secrets.token_hex(32))"
SECRET_KEY=ваш-секретный-ключ-замените-на-случайную-строку

# Домен
DOMAIN=maksiktopik.ru
EOF
```

Сгенерируйте секретный ключ:
```bash
SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
sed -i "s/ваш-секретный-ключ-замените-на-случайную-строку/$SECRET_KEY/" .env
```

---

## Шаг 6. Получение SSL-сертификата

### 6.1. Временный Nginx для верификации домена

Сначала нужно получить сертификат с помощью Certbot. Создайте временный конфиг Nginx:

```bash
cat > nginx-temp.conf << 'EOF'
server {
    listen 80;
    server_name maksiktopik.ru www.maksiktopik.ru;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 200 'TeleMost setup in progress';
        add_header Content-Type text/plain;
    }
}
EOF
```

### 6.2. Запустите временный Nginx

```bash
# Создать директорию для certbot
mkdir -p /var/www/certbot

# Запустить временный Nginx
docker run -d --name nginx-temp \
  -p 80:80 \
  -v $(pwd)/nginx-temp.conf:/etc/nginx/conf.d/default.conf \
  -v /var/www/certbot:/var/www/certbot \
  nginx:alpine
```

### 6.3. Получите сертификат

```bash
docker run --rm \
  -v /etc/letsencrypt:/etc/letsencrypt \
  -v /var/www/certbot:/var/www/certbot \
  certbot/certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  -d maksiktopik.ru \
  -d www.maksiktopik.ru \
  --email ваш-email@example.com \
  --agree-tos \
  --non-interactive
```

**Замените** `ваш-email@example.com` на ваш реальный email для уведомлений о продлении сертификата.

### 6.4. Остановите временный Nginx

```bash
docker stop nginx-temp && docker rm nginx-temp
rm nginx-temp.conf
```

---

## Шаг 7. Обновление docker-compose для SSL

Обновите `docker-compose.yml` для подключения сертификатов:

```bash
cat > docker-compose.prod.yml << 'EOF'
version: '3.8'

services:
  app:
    build: .
    container_name: telemost
    restart: unless-stopped
    expose:
      - "8000"
    env_file:
      - .env
    volumes:
      - app_data:/app/uploads
      - db_data:/app/data

  nginx:
    image: nginx:alpine
    container_name: telemost-nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
      - /var/www/certbot:/var/www/certbot:ro
    depends_on:
      - app

  # Автоматическое обновление SSL-сертификатов
  certbot:
    image: certbot/certbot
    container_name: telemost-certbot
    restart: unless-stopped
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt
      - /var/www/certbot:/var/www/certbot
    entrypoint: "/bin/sh -c 'trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done;'"

volumes:
  app_data:
  db_data:
EOF
```

---

## Шаг 8. Запуск приложения

```bash
# Сборка и запуск
docker compose -f docker-compose.prod.yml up -d --build

# Проверить что всё запустилось
docker compose -f docker-compose.prod.yml ps

# Посмотреть логи
docker compose -f docker-compose.prod.yml logs -f
```

---

## Шаг 9. Проверка работы

Откройте в браузере:
- https://maksiktopik.ru — должна открыться главная страница
- https://maksiktopik.ru/api/health — должен вернуть `{"status": "ok"}`

---

## Обслуживание

### Обновление приложения

```bash
cd /opt/telemost
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

### Перезапуск

```bash
docker compose -f docker-compose.prod.yml restart
```

### Просмотр логов

```bash
# Все сервисы
docker compose -f docker-compose.prod.yml logs -f

# Только приложение
docker compose -f docker-compose.prod.yml logs -f app

# Только Nginx
docker compose -f docker-compose.prod.yml logs -f nginx
```

### Бэкап базы данных

```bash
# Скопировать БД из контейнера
docker cp telemost:/app/telemost.db ./backup-$(date +%Y%m%d).db
```

### Обновление SSL-сертификата (автоматическое)

Certbot в docker-compose автоматически обновляет сертификаты каждые 12 часов (если срок подходит к концу). Для ручного обновления:

```bash
docker compose -f docker-compose.prod.yml exec certbot certbot renew
docker compose -f docker-compose.prod.yml restart nginx
```

---

## TURN-сервер (рекомендуется для NAT)

Для надёжной работы WebRTC за NAT рекомендуется установить TURN-сервер (coturn):

```bash
apt install -y coturn
```

Настройка `/etc/turnserver.conf`:
```
listening-port=3478
tls-listening-port=5349
realm=maksiktopik.ru
server-name=maksiktopik.ru
fingerprint
lt-cred-mech
user=telemost:STRONG_PASSWORD
total-quota=100
stale-nonce
cert=/etc/letsencrypt/live/maksiktopik.ru/fullchain.pem
pkey=/etc/letsencrypt/live/maksiktopik.ru/privkey.pem
no-stdout-log
syslog
```

Запустите coturn:
```bash
systemctl enable coturn
systemctl start coturn
```

Добавьте порты в файрвол:
```bash
ufw allow 3478/tcp
ufw allow 3478/udp
ufw allow 5349/tcp
ufw allow 5349/udp
ufw allow 49152:65535/udp  # TURN relay ports
```

После этого обновите конфигурацию ICE-серверов во фронтенде (`frontend/src/hooks/useWebRTC.ts`):
```typescript
const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    {
      urls: 'turn:maksiktopik.ru:3478',
      username: 'telemost',
      credential: 'STRONG_PASSWORD',
    },
  ],
}
```

---

## Устранение неполадок

### Приложение не загружается
```bash
# Проверить статус контейнеров
docker compose -f docker-compose.prod.yml ps

# Проверить логи
docker compose -f docker-compose.prod.yml logs app
```

### SSL не работает
```bash
# Проверить сертификат
ls -la /etc/letsencrypt/live/maksiktopik.ru/

# Перевыпустить сертификат
docker run --rm \
  -v /etc/letsencrypt:/etc/letsencrypt \
  -v /var/www/certbot:/var/www/certbot \
  certbot/certbot certonly --force-renewal \
  --webroot --webroot-path=/var/www/certbot \
  -d maksiktopik.ru -d www.maksiktopik.ru \
  --email ваш-email@example.com \
  --agree-tos --non-interactive
```

### WebSocket не подключается
Убедитесь что в nginx.conf правильно настроен проксирование WebSocket (Upgrade headers). Проверьте логи Nginx:
```bash
docker compose -f docker-compose.prod.yml logs nginx
```

### Нехватка места на диске
```bash
# Очистка Docker
docker system prune -a -f
```

---

## Если у вас другой домен

Замените `maksiktopik.ru` на ваш домен в следующих файлах:
1. `backend/config.py` — переменная `DOMAIN` и `CORS_ORIGINS`
2. `nginx.conf` — `server_name` и `ssl_certificate` пути
3. `docker-compose.prod.yml` — пути к сертификатам (если отличаются)
4. `frontend/src/hooks/useWebRTC.ts` — TURN-сервер (если используете)
