#!/bin/bash
#
# ТелеМост — Нативная установка на VDS (без Docker)
# Для серверов с 1 ГБ RAM и выше
#
# Использование: sudo bash install-native.sh
#
# Что устанавливает:
#   - Python 3.12 + pip + зависимости
#   - Nginx (reverse proxy + SSL)
#   - Certbot (SSL-сертификаты Let's Encrypt)
#   - Systemd-сервис для автозапуска
#

set -euo pipefail

# ========================== ЦВЕТА ==========================
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m'

log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[OK]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1"; }
log_step()    { echo ""; echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; echo -e "${CYAN}  $1${NC}"; echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; echo ""; }

# ========================== ПРОВЕРКИ ==========================

check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "Запустите от root: sudo bash install-native.sh"
        exit 1
    fi
}

# ========================== ВВОД ДАННЫХ ==========================

prompt_config() {
    echo ""
    echo -e "${CYAN}╔════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║   ТелеМост — Нативная установка (без Docker)   ║${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════════════╝${NC}"
    echo ""

    read -rp "$(echo -e ${YELLOW}"Домен (по умолчанию: maksiktopik.ru): "${NC})" DOMAIN
    DOMAIN=${DOMAIN:-maksiktopik.ru}

    read -rp "$(echo -e ${YELLOW}"Email для SSL-сертификата: "${NC})" EMAIL
    if [[ -z "$EMAIL" ]]; then
        log_error "Email обязателен!"
        exit 1
    fi

    INSTALL_DIR="/opt/telemost"
    read -rp "$(echo -e ${YELLOW}"Директория (по умолчанию: ${INSTALL_DIR}): "${NC})" CUSTOM_DIR
    INSTALL_DIR=${CUSTOM_DIR:-$INSTALL_DIR}

    echo ""
    log_info "Домен:      $DOMAIN"
    log_info "Email:      $EMAIL"
    log_info "Директория: $INSTALL_DIR"
    echo ""

    read -rp "$(echo -e ${YELLOW}"Продолжить? [Y/n]: "${NC})" CONFIRM
    if [[ ! "${CONFIRM:-y}" =~ ^[Yy]$ ]]; then
        exit 0
    fi
}

# ========================== ШАГ 1: СИСТЕМА ==========================

setup_system() {
    log_step "Шаг 1/7: Обновление системы"

    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get upgrade -y -qq -o Dpkg::Options::="--force-confold"
    apt-get install -y -qq curl git ufw wget software-properties-common \
        python3 python3-pip python3-venv nginx certbot python3-certbot-nginx

    # Swap
    if ! swapon --show | grep -q '/swapfile'; then
        log_info "Создание swap (1 ГБ)..."
        fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
        log_success "Swap создан"
    fi

    log_success "Система готова"
}

# ========================== ШАГ 2: ФАЙРВОЛ ==========================

setup_firewall() {
    log_step "Шаг 2/7: Файрвол"

    ufw allow 22/tcp
    ufw allow 80/tcp
    ufw allow 443/tcp
    ufw --force enable

    log_success "Файрвол настроен"
}

# ========================== ШАГ 3: ПРОЕКТ ==========================

clone_project() {
    log_step "Шаг 3/7: Клонирование проекта"

    if [[ -d "$INSTALL_DIR/.git" ]]; then
        log_warn "Проект уже существует, обновляем..."
        cd "$INSTALL_DIR"
        git fetch origin
        git reset --hard origin/main 2>/dev/null || git reset --hard origin/master 2>/dev/null || true
    else
        mkdir -p "$(dirname "$INSTALL_DIR")"
        git clone https://github.com/maksiktop/maksik.git "$INSTALL_DIR"
    fi
    cd "$INSTALL_DIR"

    log_success "Проект в $INSTALL_DIR"
}

# ========================== ШАГ 4: PYTHON ==========================

setup_python() {
    log_step "Шаг 4/7: Python-окружение"

    cd "$INSTALL_DIR"

    # Виртуальное окружение
    python3 -m venv venv
    source venv/bin/activate

    pip install --upgrade pip
    pip install -r backend/requirements.txt

    # .env
    SECRET_KEY=$(openssl rand -hex 32)
    cat > "$INSTALL_DIR/.env" << EOF
SECRET_KEY=$SECRET_KEY
DOMAIN=$DOMAIN
EOF

    log_success "Python-зависимости установлены"
}

# ========================== ШАГ 5: NGINX + SSL ==========================

setup_nginx_ssl() {
    log_step "Шаг 5/7: Nginx + SSL"

    # Проверить DNS
    SERVER_IP=$(curl -s ifconfig.me 2>/dev/null || echo "unknown")
    DOMAIN_IP=$(dig +short "$DOMAIN" 2>/dev/null | head -1 || echo "")

    if [[ -z "$DOMAIN_IP" ]]; then
        log_warn "DNS для $DOMAIN не разрешается. Убедитесь что A-запись -> $SERVER_IP"
        read -rp "$(echo -e ${YELLOW}"Продолжить? [y/N]: "${NC})" DNS_OK
        [[ ! "$DNS_OK" =~ ^[Yy]$ ]] && exit 1
    elif [[ "$DOMAIN_IP" != "$SERVER_IP" ]]; then
        log_warn "DNS: $DOMAIN -> $DOMAIN_IP, IP сервера: $SERVER_IP"
        read -rp "$(echo -e ${YELLOW}"Продолжить? [y/N]: "${NC})" DNS_OK
        [[ ! "$DNS_OK" =~ ^[Yy]$ ]] && exit 1
    else
        log_success "DNS: $DOMAIN -> $SERVER_IP"
    fi

    # Nginx конфиг (сначала HTTP для получения SSL)
    cat > /etc/nginx/sites-available/telemost << NGINX_EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}
NGINX_EOF

    ln -sf /etc/nginx/sites-available/telemost /etc/nginx/sites-enabled/telemost
    rm -f /etc/nginx/sites-enabled/default
    nginx -t && systemctl reload nginx

    # SSL-сертификат
    if [[ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
        log_info "Получение SSL-сертификата..."
        certbot certonly --webroot --webroot-path=/var/www/html \
            -d "$DOMAIN" -d "www.$DOMAIN" \
            --email "$EMAIL" --agree-tos --non-interactive
    else
        log_success "SSL-сертификат уже существует"
    fi

    # Полный Nginx конфиг с SSL
    cat > /etc/nginx/sites-available/telemost << NGINX_EOF
# HTTP -> HTTPS
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}

# HTTPS
server {
    listen 443 ssl http2;
    server_name $DOMAIN www.$DOMAIN;

    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    client_max_body_size 10M;

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # WebSocket
    location /ws/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 86400;
    }

    # Загрузки (аватарки)
    location /uploads/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
    }

    # Frontend (статика из FastAPI)
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX_EOF

    nginx -t && systemctl reload nginx

    log_success "Nginx + SSL настроены"
}

# ========================== ШАГ 6: SYSTEMD ==========================

setup_service() {
    log_step "Шаг 6/7: Systemd-сервис"

    cat > /etc/systemd/system/telemost.service << SERVICE_EOF
[Unit]
Description=ТелеМост — Платформа видеозвонков
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$INSTALL_DIR/backend
EnvironmentFile=$INSTALL_DIR/.env
ExecStart=$INSTALL_DIR/venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
SERVICE_EOF

    # Копировать предсобранный frontend в static
    if [[ -d "$INSTALL_DIR/frontend/dist" ]]; then
        rm -rf "$INSTALL_DIR/backend/static"
        cp -r "$INSTALL_DIR/frontend/dist" "$INSTALL_DIR/backend/static"
        log_success "Frontend скопирован в backend/static"
    fi

    # Создать директории для загрузок
    mkdir -p "$INSTALL_DIR/backend/uploads/avatars/users"
    mkdir -p "$INSTALL_DIR/backend/uploads/avatars/rooms"

    systemctl daemon-reload
    systemctl enable telemost
    systemctl restart telemost

    sleep 2

    if systemctl is-active --quiet telemost; then
        log_success "Сервис telemost запущен"
    else
        log_error "Сервис не запустился!"
        journalctl -u telemost --no-pager -n 20
        exit 1
    fi
}

# ========================== ШАГ 7: ПРОВЕРКА ==========================

verify_and_finish() {
    log_step "Шаг 7/7: Проверка"

    sleep 2
    HEALTH=$(curl -sk "https://$DOMAIN/api/health" 2>/dev/null || curl -s "http://127.0.0.1:8000/api/health" 2>/dev/null || echo "")
    if echo "$HEALTH" | grep -q '"ok"'; then
        log_success "API: $HEALTH"
    else
        log_warn "API не отвечает (может потребоваться время)"
        log_info "Проверьте: curl https://$DOMAIN/api/health"
    fi

    # Автообновление SSL (certbot уже настраивает cron/timer)
    systemctl enable certbot.timer 2>/dev/null || true

    # Скрипт обновления
    cat > "$INSTALL_DIR/update.sh" << 'EOF'
#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
echo "Обновление ТелеМост..."
git pull
source venv/bin/activate
pip install -r backend/requirements.txt
[ -d frontend/dist ] && cp -r frontend/dist backend/static
systemctl restart telemost
echo "Готово!"
EOF
    chmod +x "$INSTALL_DIR/update.sh"

    # Скрипт бэкапа
    cat > "$INSTALL_DIR/backup.sh" << 'EOF'
#!/bin/bash
BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
cp backend/telemost.db "$BACKUP_DIR/telemost-$TIMESTAMP.db" 2>/dev/null || echo "БД не найдена"
echo "Бэкап: $BACKUP_DIR/telemost-$TIMESTAMP.db"
find "$BACKUP_DIR" -name "telemost-*.db" -mtime +30 -delete 2>/dev/null || true
EOF
    chmod +x "$INSTALL_DIR/backup.sh"

    # Ежедневный бэкап
    cat > /etc/cron.d/telemost-backup << CRON_EOF
0 3 * * * root cd $INSTALL_DIR && bash backup.sh 2>/dev/null
CRON_EOF

    # Вывод
    echo ""
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║       ТелеМост успешно установлен!                       ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "  ${CYAN}Сайт:${NC}         https://$DOMAIN"
    echo -e "  ${CYAN}API:${NC}          https://$DOMAIN/api/health"
    echo -e "  ${CYAN}Директория:${NC}   $INSTALL_DIR"
    echo ""
    echo -e "  ${YELLOW}Управление:${NC}"
    echo -e "    systemctl status telemost    — статус"
    echo -e "    systemctl restart telemost   — перезапуск"
    echo -e "    journalctl -u telemost -f    — логи"
    echo -e "    $INSTALL_DIR/update.sh       — обновление"
    echo -e "    $INSTALL_DIR/backup.sh       — бэкап БД"
    echo ""
    echo -e "  ${YELLOW}Автоматически:${NC}"
    echo -e "    • SSL обновляется через certbot"
    echo -e "    • Бэкап БД каждый день в 3:00"
    echo -e "    • Приложение перезапускается при сбое"
    echo ""
}

# ========================== ГЛАВНЫЙ СКРИПТ ==========================

main() {
    check_root
    prompt_config
    setup_system
    setup_firewall
    clone_project
    setup_python
    setup_nginx_ssl
    setup_service
    verify_and_finish
}

main "$@"
