#!/bin/bash
#
# ТелеМост — Скрипт автоматической установки на VDS
# Использование: curl -fsSL https://raw.githubusercontent.com/maksiktop/maksik/main/install.sh | bash
# Или: wget -qO- https://raw.githubusercontent.com/maksiktop/maksik/main/install.sh | bash
#
# Что делает скрипт:
#   1. Обновляет систему и устанавливает зависимости
#   2. Настраивает файрвол (UFW)
#   3. Устанавливает Docker и Docker Compose
#   4. Клонирует репозиторий
#   5. Генерирует безопасный секретный ключ
#   6. Получает SSL-сертификат через Let's Encrypt
#   7. Настраивает и запускает всё через Docker Compose
#   8. Настраивает автоматическое обновление сертификатов
#

set -euo pipefail

# ========================== ЦВЕТА ==========================
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# ========================== ФУНКЦИИ ==========================

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[OK]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo ""
    echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}  $1${NC}"
    echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "Этот скрипт нужно запускать от root!"
        log_info "Используйте: sudo bash install.sh"
        exit 1
    fi
}

check_os() {
    if [[ ! -f /etc/os-release ]]; then
        log_error "Не удалось определить ОС. Поддерживается только Ubuntu 20.04/22.04/24.04."
        exit 1
    fi

    source /etc/os-release
    if [[ "$ID" != "ubuntu" && "$ID" != "debian" ]]; then
        log_warn "Обнаружена ОС: $PRETTY_NAME. Скрипт тестировался на Ubuntu, но попробуем продолжить."
    fi
    log_success "ОС: $PRETTY_NAME"
}

prompt_domain() {
    echo ""
    echo -e "${CYAN}╔════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║       ТелеМост — Установка на VDS              ║${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════════════╝${NC}"
    echo ""

    # Домен
    read -rp "$(echo -e ${YELLOW}"Введите ваш домен (по умолчанию: maksiktopik.ru): "${NC})" DOMAIN
    DOMAIN=${DOMAIN:-maksiktopik.ru}

    # Email для SSL
    read -rp "$(echo -e ${YELLOW}"Введите ваш email (для SSL-сертификата): "${NC})" EMAIL
    if [[ -z "$EMAIL" ]]; then
        log_error "Email обязателен для получения SSL-сертификата!"
        exit 1
    fi

    # Установка TURN-сервера
    read -rp "$(echo -e ${YELLOW}"Установить TURN-сервер (coturn) для надёжной работы за NAT? [y/N]: "${NC})" INSTALL_TURN
    INSTALL_TURN=${INSTALL_TURN:-n}

    # Директория установки
    INSTALL_DIR="/opt/telemost"
    read -rp "$(echo -e ${YELLOW}"Директория установки (по умолчанию: ${INSTALL_DIR}): "${NC})" CUSTOM_DIR
    INSTALL_DIR=${CUSTOM_DIR:-$INSTALL_DIR}

    echo ""
    log_info "Конфигурация:"
    log_info "  Домен:      $DOMAIN"
    log_info "  Email:      $EMAIL"
    log_info "  TURN:       $( [[ "$INSTALL_TURN" =~ ^[Yy]$ ]] && echo 'Да' || echo 'Нет' )"
    log_info "  Директория: $INSTALL_DIR"
    echo ""

    read -rp "$(echo -e ${YELLOW}"Продолжить установку? [Y/n]: "${NC})" CONFIRM
    CONFIRM=${CONFIRM:-y}
    if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
        log_info "Установка отменена."
        exit 0
    fi
}

# ========================== ШАГ 1: ОБНОВЛЕНИЕ СИСТЕМЫ ==========================

install_dependencies() {
    log_step "Шаг 1/8: Обновление системы и установка зависимостей"

    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get upgrade -y -qq -o Dpkg::Options::="--force-confold"
    apt-get install -y -qq curl git ufw wget gnupg lsb-release ca-certificates apt-transport-https

    # Создать swap если его нет (нужен для сборки Docker на серверах с малым RAM)
    if ! swapon --show | grep -q '/swapfile'; then
        log_info "Создание swap-файла (2 ГБ) для сборки..."
        fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
        log_success "Swap создан (2 ГБ)"
    else
        log_success "Swap уже настроен"
    fi

    log_success "Система обновлена, зависимости установлены"
}

# ========================== ШАГ 2: ФАЙРВОЛ ==========================

setup_firewall() {
    log_step "Шаг 2/8: Настройка файрвола (UFW)"

    ufw allow 22/tcp    # SSH
    ufw allow 80/tcp    # HTTP
    ufw allow 443/tcp   # HTTPS

    if [[ "$INSTALL_TURN" =~ ^[Yy]$ ]]; then
        ufw allow 3478/tcp   # TURN TCP
        ufw allow 3478/udp   # TURN UDP
        ufw allow 5349/tcp   # TURN TLS
        ufw allow 5349/udp   # TURN DTLS
        ufw allow 49152:65535/udp  # TURN relay
    fi

    ufw --force enable
    log_success "Файрвол настроен"
}

# ========================== ШАГ 3: DOCKER ==========================

install_docker() {
    log_step "Шаг 3/8: Установка Docker"

    if command -v docker &> /dev/null; then
        log_warn "Docker уже установлен: $(docker --version)"
    else
        # Добавить GPG ключ Docker
        install -m 0755 -d /etc/apt/keyrings
        curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
        chmod a+r /etc/apt/keyrings/docker.asc

        # Добавить репозиторий
        echo \
          "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
          $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | \
          tee /etc/apt/sources.list.d/docker.list > /dev/null

        apt-get update -qq
        apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

        systemctl enable docker
        systemctl start docker

        log_success "Docker установлен: $(docker --version)"
    fi

    if docker compose version &> /dev/null; then
        log_success "Docker Compose: $(docker compose version --short)"
    else
        log_error "Docker Compose не найден!"
        exit 1
    fi
}

# ========================== ШАГ 4: КЛОНИРОВАНИЕ ==========================

clone_project() {
    log_step "Шаг 4/8: Клонирование проекта"

    if [[ -d "$INSTALL_DIR/.git" ]]; then
        log_warn "Проект уже существует в $INSTALL_DIR"
        cd "$INSTALL_DIR"
        git fetch origin
        git reset --hard origin/main 2>/dev/null || git reset --hard origin/master 2>/dev/null || true
        log_success "Проект обновлён"
    else
        mkdir -p "$(dirname "$INSTALL_DIR")"
        git clone https://github.com/maksiktop/maksik.git "$INSTALL_DIR"
        cd "$INSTALL_DIR"
        log_success "Проект клонирован в $INSTALL_DIR"
    fi
}

# ========================== ШАГ 5: КОНФИГУРАЦИЯ ==========================

generate_config() {
    log_step "Шаг 5/8: Генерация конфигурации"

    # Секретный ключ
    SECRET_KEY=$(openssl rand -hex 32)

    # Создать .env
    cat > "$INSTALL_DIR/.env" << EOF
SECRET_KEY=$SECRET_KEY
DOMAIN=$DOMAIN
EOF

    log_success ".env создан с секретным ключом"

    # Обновить nginx.conf с правильным доменом
    if [[ "$DOMAIN" != "maksiktopik.ru" ]]; then
        log_info "Обновление nginx.conf для домена $DOMAIN..."
        sed -i "s/maksiktopik.ru/$DOMAIN/g" "$INSTALL_DIR/nginx.conf"
        log_success "nginx.conf обновлён для домена $DOMAIN"
    fi

    # Создать production docker-compose с привязкой к хосту сертификатов
    cat > "$INSTALL_DIR/docker-compose.prod.yml" << 'COMPOSE_EOF'
version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.prod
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
COMPOSE_EOF

    log_success "docker-compose.prod.yml создан"
}

# ========================== ШАГ 6: SSL ==========================

setup_ssl() {
    log_step "Шаг 6/8: Получение SSL-сертификата"

    # Проверить DNS
    log_info "Проверка DNS для $DOMAIN..."
    SERVER_IP=$(curl -s ifconfig.me || curl -s icanhazip.com || echo "unknown")
    DOMAIN_IP=$(dig +short "$DOMAIN" 2>/dev/null | head -1 || echo "")

    if [[ -z "$DOMAIN_IP" ]]; then
        log_warn "Не удалось разрешить DNS для $DOMAIN"
        log_warn "Убедитесь что A-запись указывает на IP: $SERVER_IP"
        read -rp "$(echo -e ${YELLOW}"Продолжить всё равно? [y/N]: "${NC})" DNS_CONTINUE
        if [[ ! "$DNS_CONTINUE" =~ ^[Yy]$ ]]; then
            log_error "Настройте DNS и запустите скрипт снова."
            exit 1
        fi
    elif [[ "$DOMAIN_IP" != "$SERVER_IP" ]]; then
        log_warn "DNS $DOMAIN -> $DOMAIN_IP, но IP сервера: $SERVER_IP"
        log_warn "Если это proxy/CDN (Cloudflare), всё может работать."
        read -rp "$(echo -e ${YELLOW}"Продолжить? [y/N]: "${NC})" DNS_CONTINUE
        if [[ ! "$DNS_CONTINUE" =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        log_success "DNS: $DOMAIN -> $SERVER_IP"
    fi

    # Проверить существующий сертификат
    if [[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
        log_warn "SSL-сертификат уже существует для $DOMAIN"
        read -rp "$(echo -e ${YELLOW}"Перевыпустить? [y/N]: "${NC})" REISSUE
        if [[ ! "$REISSUE" =~ ^[Yy]$ ]]; then
            log_success "Используем существующий сертификат"
            return
        fi
    fi

    # Остановить всё что занимает порт 80
    log_info "Освобождаем порт 80..."
    docker stop telemost-nginx 2>/dev/null || true
    docker rm telemost-nginx 2>/dev/null || true
    systemctl stop nginx 2>/dev/null || true
    fuser -k 80/tcp 2>/dev/null || true

    # Создать директорию для certbot
    mkdir -p /var/www/certbot

    # Временный nginx для верификации
    log_info "Запускаем временный Nginx для верификации домена..."

    cat > /tmp/nginx-certbot.conf << NGINX_EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 200 'TeleMost setup in progress...';
        add_header Content-Type text/plain;
    }
}
NGINX_EOF

    docker run -d --name nginx-certbot \
        -p 80:80 \
        -v /tmp/nginx-certbot.conf:/etc/nginx/conf.d/default.conf:ro \
        -v /var/www/certbot:/var/www/certbot \
        nginx:alpine

    sleep 2

    # Получить сертификат
    log_info "Запрашиваем SSL-сертификат у Let's Encrypt..."

    docker run --rm \
        -v /etc/letsencrypt:/etc/letsencrypt \
        -v /var/www/certbot:/var/www/certbot \
        certbot/certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        -d "$DOMAIN" \
        -d "www.$DOMAIN" \
        --email "$EMAIL" \
        --agree-tos \
        --non-interactive \
        --force-renewal

    SSL_EXIT=$?

    # Остановить временный nginx
    docker stop nginx-certbot 2>/dev/null || true
    docker rm nginx-certbot 2>/dev/null || true
    rm -f /tmp/nginx-certbot.conf

    if [[ $SSL_EXIT -ne 0 ]]; then
        log_error "Не удалось получить SSL-сертификат!"
        log_error "Убедитесь что:"
        log_error "  1. DNS A-запись для $DOMAIN указывает на IP этого сервера ($SERVER_IP)"
        log_error "  2. Порт 80 доступен из интернета"
        log_error "  3. Домен доступен (нет блокировок)"
        exit 1
    fi

    log_success "SSL-сертификат получен для $DOMAIN"
}

# ========================== ШАГ 7: ЗАПУСК ==========================

start_application() {
    log_step "Шаг 7/8: Сборка и запуск приложения"

    cd "$INSTALL_DIR"

    # Собрать frontend на хосте (в Docker не хватает RAM на серверах с 1 ГБ)
    log_info "Сборка frontend (на хосте через Docker)..."
    docker run --rm \
        -v "$INSTALL_DIR/frontend:/app" \
        -w /app \
        -e NODE_OPTIONS="--max-old-space-size=512" \
        node:20-alpine sh -c "npm install --no-audit --no-fund && npm run build"

    if [[ ! -d "$INSTALL_DIR/frontend/dist" ]]; then
        log_error "Сборка frontend не удалась!"
        exit 1
    fi
    log_success "Frontend собран"

    log_info "Сборка Docker-образа backend..."
    docker compose -f docker-compose.prod.yml build --no-cache

    log_info "Запуск контейнеров..."
    docker compose -f docker-compose.prod.yml up -d

    # Подождать запуска
    log_info "Ожидание запуска сервисов..."
    sleep 5

    # Проверить статус
    if docker compose -f docker-compose.prod.yml ps | grep -q "running"; then
        log_success "Контейнеры запущены!"
    else
        log_error "Проблема с запуском контейнеров:"
        docker compose -f docker-compose.prod.yml ps
        docker compose -f docker-compose.prod.yml logs --tail=20
        exit 1
    fi

    # Проверить health endpoint
    sleep 3
    HEALTH=$(curl -sk "https://$DOMAIN/api/health" 2>/dev/null || curl -s "http://localhost:8000/api/health" 2>/dev/null || echo "")
    if echo "$HEALTH" | grep -q '"ok"'; then
        log_success "API работает! Health: $HEALTH"
    else
        log_warn "API health check не прошёл (может потребоваться время для полного запуска)"
        log_info "Проверьте вручную: curl https://$DOMAIN/api/health"
    fi
}

# ========================== ШАГ 8: TURN-СЕРВЕР ==========================

setup_turn() {
    if [[ ! "$INSTALL_TURN" =~ ^[Yy]$ ]]; then
        return
    fi

    log_step "Шаг 8/8: Установка TURN-сервера (coturn)"

    apt-get install -y -qq coturn

    # Генерируем пароль для TURN
    TURN_PASSWORD=$(openssl rand -hex 16)

    # Настройка coturn
    cat > /etc/turnserver.conf << TURN_EOF
# ТелеМост TURN Server Configuration
listening-port=3478
tls-listening-port=5349
realm=$DOMAIN
server-name=$DOMAIN
fingerprint
lt-cred-mech
user=telemost:$TURN_PASSWORD
total-quota=100
stale-nonce
cert=/etc/letsencrypt/live/$DOMAIN/fullchain.pem
pkey=/etc/letsencrypt/live/$DOMAIN/privkey.pem
no-stdout-log
syslog
no-multicast-peers
TURN_EOF

    # Включить coturn
    sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true

    systemctl enable coturn
    systemctl restart coturn

    log_success "TURN-сервер установлен"
    log_info "TURN-пользователь: telemost"
    log_info "TURN-пароль: $TURN_PASSWORD"
    log_warn "Обновите frontend/src/hooks/useWebRTC.ts, добавив TURN-сервер:"
    echo ""
    echo "  {
    urls: 'turn:$DOMAIN:3478',
    username: 'telemost',
    credential: '$TURN_PASSWORD',
  }"
    echo ""

    # Сохранить пароль
    echo "TURN_USER=telemost" >> "$INSTALL_DIR/.env"
    echo "TURN_PASSWORD=$TURN_PASSWORD" >> "$INSTALL_DIR/.env"
}

# ========================== ШАГ 8 (альтернатива): АВТООБНОВЛЕНИЕ ==========================

setup_auto_renew() {
    log_step "Настройка автоматического обновления SSL"

    # Cron задача для перезапуска nginx после обновления сертификатов
    cat > /etc/cron.d/telemost-ssl-renew << CRON_EOF
# Перезапуск Nginx после обновления сертификатов (каждый день в 4:00)
0 4 * * * root docker exec telemost-nginx nginx -s reload 2>/dev/null || true
CRON_EOF

    log_success "Автообновление SSL настроено через Docker certbot + cron"
}

# ========================== ШАГ 9: СКРИПТЫ ОБСЛУЖИВАНИЯ ==========================

create_helper_scripts() {
    log_info "Создание вспомогательных скриптов..."

    # Скрипт обновления
    cat > "$INSTALL_DIR/update.sh" << 'UPDATE_EOF'
#!/bin/bash
set -euo pipefail
echo "Обновление ТелеМост..."
cd "$(dirname "$0")"
git pull
echo "Сборка frontend..."
docker run --rm -v "$(pwd)/frontend:/app" -w /app -e NODE_OPTIONS="--max-old-space-size=512" node:20-alpine sh -c "npm install --no-audit --no-fund && npm run build"
echo "Сборка backend и запуск..."
docker compose -f docker-compose.prod.yml up -d --build
echo "Обновление завершено!"
docker compose -f docker-compose.prod.yml ps
UPDATE_EOF
    chmod +x "$INSTALL_DIR/update.sh"

    # Скрипт бэкапа
    cat > "$INSTALL_DIR/backup.sh" << 'BACKUP_EOF'
#!/bin/bash
set -euo pipefail
BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
echo "Создание бэкапа..."
docker cp telemost:/app/telemost.db "$BACKUP_DIR/telemost-$TIMESTAMP.db"
echo "Бэкап создан: $BACKUP_DIR/telemost-$TIMESTAMP.db"
# Удалить бэкапы старше 30 дней
find "$BACKUP_DIR" -name "telemost-*.db" -mtime +30 -delete 2>/dev/null || true
BACKUP_EOF
    chmod +x "$INSTALL_DIR/backup.sh"

    # Скрипт просмотра логов
    cat > "$INSTALL_DIR/logs.sh" << 'LOGS_EOF'
#!/bin/bash
cd "$(dirname "$0")"
SERVICE="${1:-}"
if [[ -n "$SERVICE" ]]; then
    docker compose -f docker-compose.prod.yml logs -f "$SERVICE"
else
    docker compose -f docker-compose.prod.yml logs -f
fi
LOGS_EOF
    chmod +x "$INSTALL_DIR/logs.sh"

    # Скрипт перезапуска
    cat > "$INSTALL_DIR/restart.sh" << 'RESTART_EOF'
#!/bin/bash
cd "$(dirname "$0")"
echo "Перезапуск ТелеМост..."
docker compose -f docker-compose.prod.yml restart
docker compose -f docker-compose.prod.yml ps
RESTART_EOF
    chmod +x "$INSTALL_DIR/restart.sh"

    # Скрипт статуса
    cat > "$INSTALL_DIR/status.sh" << 'STATUS_EOF'
#!/bin/bash
cd "$(dirname "$0")"
echo "=== Статус контейнеров ==="
docker compose -f docker-compose.prod.yml ps
echo ""
echo "=== Использование ресурсов ==="
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}" telemost telemost-nginx telemost-certbot 2>/dev/null || true
echo ""
echo "=== SSL-сертификат ==="
DOMAIN=$(grep DOMAIN .env 2>/dev/null | cut -d= -f2 || echo "unknown")
if [[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
    echo "Истекает: $(openssl x509 -enddate -noout -in /etc/letsencrypt/live/$DOMAIN/fullchain.pem 2>/dev/null | cut -d= -f2)"
else
    echo "Сертификат не найден"
fi
STATUS_EOF
    chmod +x "$INSTALL_DIR/status.sh"

    # Ежедневный бэкап через cron
    cat > /etc/cron.d/telemost-backup << CRON_EOF
# Ежедневный бэкап базы данных ТелеМост в 3:00
0 3 * * * root $INSTALL_DIR/backup.sh $INSTALL_DIR/backups 2>/dev/null
CRON_EOF

    log_success "Вспомогательные скрипты созданы"
}

# ========================== ФИНАЛЬНЫЙ ВЫВОД ==========================

print_success() {
    echo ""
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                                                          ║${NC}"
    echo -e "${GREEN}║       ТелеМост успешно установлен!                       ║${NC}"
    echo -e "${GREEN}║                                                          ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "  ${CYAN}Сайт:${NC}           https://$DOMAIN"
    echo -e "  ${CYAN}API:${NC}            https://$DOMAIN/api/health"
    echo -e "  ${CYAN}Директория:${NC}     $INSTALL_DIR"
    echo ""
    echo -e "  ${YELLOW}Управление:${NC}"
    echo -e "    ${GREEN}$INSTALL_DIR/status.sh${NC}   — проверить статус"
    echo -e "    ${GREEN}$INSTALL_DIR/update.sh${NC}   — обновить приложение"
    echo -e "    ${GREEN}$INSTALL_DIR/restart.sh${NC}  — перезапустить"
    echo -e "    ${GREEN}$INSTALL_DIR/backup.sh${NC}   — сделать бэкап БД"
    echo -e "    ${GREEN}$INSTALL_DIR/logs.sh${NC}     — просмотреть логи"
    echo -e "    ${GREEN}$INSTALL_DIR/logs.sh app${NC} — логи только приложения"
    echo ""
    echo -e "  ${YELLOW}Автоматически:${NC}"
    echo -e "    • SSL-сертификат обновляется автоматически"
    echo -e "    • Бэкап базы данных каждый день в 3:00"
    echo -e "    • Контейнеры перезапускаются автоматически при сбое"
    echo ""

    if [[ "$INSTALL_TURN" =~ ^[Yy]$ ]]; then
        echo -e "  ${YELLOW}TURN-сервер:${NC}"
        echo -e "    turn:$DOMAIN:3478"
        echo -e "    Пользователь: telemost"
        echo -e "    Пароль: сохранён в $INSTALL_DIR/.env"
        echo ""
    fi

    echo -e "  ${RED}ВАЖНО:${NC} Если вы используете другой домен,"
    echo -e "  обновите CORS в backend/config.py"
    echo ""
}

# ========================== ГЛАВНЫЙ СКРИПТ ==========================

main() {
    check_root
    check_os
    prompt_domain

    install_dependencies
    setup_firewall
    install_docker
    clone_project
    generate_config
    setup_ssl
    start_application
    setup_turn
    setup_auto_renew
    create_helper_scripts
    print_success
}

main "$@"
