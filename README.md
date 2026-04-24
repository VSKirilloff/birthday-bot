# 🎉 Birthday Surprise Bot — Серёга Петров

Telegram-бот собирает поздравления от друзей, а красивая веб-страница отображает их как ленту.

---

## 📁 Структура проекта

```
/app.js                  ← Express сервер + Telegraf бот
/package.json
/.env.example            ← скопируй в .env и заполни
/public/
  index.html             ← веб-страница с поздравлениями
  styles.css
  script.js
/storage/
  wishes.json            ← все поздравления (auto-created)
  sessions.json          ← сессии пользователей (auto-created)
/uploads/
  photos/                ← фото от пользователей (auto-created)
  voices/                ← голосовые от пользователей (auto-created)
```

---

## 🚀 Запуск

### 1. Клонируй/скопируй проект и установи зависимости

```bash
npm install
```

### 2. Создай `.env` файл

```bash
cp .env.example .env
```

Открой `.env` и вставь токен бота:

```
BOT_TOKEN=123456789:AAFxxxxxxxxxxxxxxxxxxxxxx
PORT=3000
PUBLIC_URL=http://localhost:3000
```

**Где взять токен?**
Напиши [@BotFather](https://t.me/BotFather) в Telegram → `/newbot` → следуй инструкциям.

### 3. Запусти

```bash
npm start
```

Или для разработки (с авто-перезапуском):

```bash
npm run dev
```

### 4. Открой веб-страницу

```
http://localhost:3000
```

---

## 🤖 Флоу бота

1. `/start` — приветствие
2. **1/6** — имя
3. **2/6** — суперсила
4. **3/6** — планы вместе
5. **4/6** — первое впечатление
6. **5/6** — поздравление
7. **6/6** — подарок без ограничений
8. Голосовое (или `skip`)
9. Фото (или `skip`)
10. Подтверждение → кнопки **Отправить / Заполнить заново**

Если пользователь отвечает повторно — предыдущая запись заменяется.

---

## 🌐 Деплой на сервер

Для продакшена:
- Используй [Railway](https://railway.app), [Render](https://render.com) или [VPS](https://hetzner.com)
- Установи `PUBLIC_URL` на реальный домен
- Убедись, что папка `uploads/` монтируется в persistent storage

---

## 📦 Зависимости

| Пакет     | Версия  | Назначение               |
|-----------|---------|--------------------------|
| express   | ^4.18.3 | HTTP сервер              |
| telegraf  | ^4.16.3 | Telegram Bot API wrapper |
| dotenv    | ^16.4.5 | Загрузка .env переменных |
| nodemon   | ^3.1.0  | Dev-режим (опционально)  |
