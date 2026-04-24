require('dotenv').config();
const express = require('express');
const { Telegraf } = require('telegraf');
const fs = require('fs');
const path = require('path');
const https = require('https');

const app = express();
const bot = new Telegraf(process.env.BOT_TOKEN);

// ─── Paths ────────────────────────────────────────────────────────────────────
const WISHES_FILE   = path.join(__dirname, 'storage', 'wishes.json');
const SESSIONS_FILE = path.join(__dirname, 'storage', 'sessions.json');
const PHOTOS_DIR    = path.join(__dirname, 'uploads', 'photos');
const VOICES_DIR    = path.join(__dirname, 'uploads', 'voices');

// ─── Init dirs & files ────────────────────────────────────────────────────────
[PHOTOS_DIR, VOICES_DIR, path.join(__dirname, 'storage')].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});
if (!fs.existsSync(WISHES_FILE))   fs.writeFileSync(WISHES_FILE,   '[]');
if (!fs.existsSync(SESSIONS_FILE)) fs.writeFileSync(SESSIONS_FILE, '{}');

// ─── Storage helpers ──────────────────────────────────────────────────────────
function readWishes()        { return JSON.parse(fs.readFileSync(WISHES_FILE,  'utf8')); }
function writeWishes(data)   { fs.writeFile(WISHES_FILE, JSON.stringify(data, null, 2), () => {}); }
const sessions = {};

function getSession(userId)       { return sessions[userId] || null; }
function setSession(userId, data) { sessions[userId] = data; }
function clearSession(userId)     { delete sessions[userId]; }

// ─── File download ────────────────────────────────────────────────────────────
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https.get(url, res => {
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(); });
    }).on('error', err => { fs.unlink(destPath, () => {}); reject(err); });
  });
}

// ─── Bot flow constants ───────────────────────────────────────────────────────
const QUESTIONS = [
  { key: 'display_name',        text: '1/6\nКак тебя подписать?' },
  { key: 'superpower_text',     text: '2/6\nКак ты бы описал его одной «суперсилой»?\nМожно словом, образом или метафорой.' },
  { key: 'future_plan_text',    text: '3/6\nЕсть ли что-то, что ты давно хотел(а) сделать вместе с ним?' },
  { key: 'first_impression',    text: '4/6\nКаким было твоё первое впечатление о нём?' },
  { key: 'congratulation_text', text: '5/6\nНапиши пару слов поздравления, как будто говоришь лично ему.' },
  { key: 'gift_text',           text: '6/6\nЕсли бы ты мог подарить ему что угодно, вообще без ограничений, что бы это было?' },
];

const STEP_VOICE   = QUESTIONS.length;      // 6
const STEP_PHOTO   = QUESTIONS.length + 1;  // 7
const STEP_CONFIRM = QUESTIONS.length + 2;  // 8

// ─── Keyboards ────────────────────────────────────────────────────────────────
const SKIP_KEYBOARD = {
  reply_markup: {
    keyboard: [['ПРОПУСТИТЬ']],
    resize_keyboard: true,
    one_time_keyboard: true,
  },
};

const CONFIRM_KEYBOARD = {
  reply_markup: {
    keyboard: [['✅ ОТПРАВИТЬ'], ['🔄 ЗАНОВО']],
    resize_keyboard: true,
    one_time_keyboard: true,
  },
};

const START_KEYBOARD = {
  reply_markup: {
    keyboard: [['🚀 СТАРТ']],
    resize_keyboard: true,
    one_time_keyboard: true,
  },
};

const RESTART_KEYBOARD = {
  reply_markup: {
    keyboard: [['🔄 ЗАНОВО']],
    resize_keyboard: true,
    one_time_keyboard: true,
  },
};

const REMOVE_KEYBOARD = {
  reply_markup: { remove_keyboard: true },
};

// ─── Summary builder ──────────────────────────────────────────────────────────
function buildSummary(data) {
  return (
    `📋 Вот что у нас получилось:\n\n` +
    `👤 Имя: ${data.display_name}\n` +
    `⚡ Суперсила: ${data.superpower_text}\n` +
    `🤝 Планы вместе: ${data.future_plan_text}\n` +
    `💭 Первое впечатление: ${data.first_impression}\n` +
    `🎉 Поздравление: ${data.congratulation_text}\n` +
    `🎁 Подарок: ${data.gift_text}\n` +
    `🎤 Голосовое: ${data.voice_file ? '✅ есть' : '— пропущено'}\n` +
    `📷 Фото: ${data.photo_file ? '✅ есть' : '— пропущено'}\n\n` +
    `Если всё верно — нажми ✅ ОТПРАВИТЬ.\nЕсли хочешь исправить — нажми 🔄 ЗАНОВО.`
  );
}

// ─── /start ───────────────────────────────────────────────────────────────────
bot.start(async ctx => {
  clearSession(ctx.from.id);
  await ctx.reply(
    'Привет! Мы готовим сюрприз для Серёги Петрова на день рождения 🎉\n' +
    'Это займёт 2-3 минуты. Постарайся ответить от души, он это правда увидит 🙂',
    START_KEYBOARD
  );
});

// ─── Message handler ──────────────────────────────────────────────────────────
bot.on('message', async ctx => {
  const userId  = ctx.from.id;
  const session = getSession(userId);
  const text    = ctx.message.text || '';
  console.log(`[${userId}] step: ${session?.step ?? 'no session'} | text: "${text}"`);

  // ── Нет сессии ────────────────────────────────────────────────────────────
  if (!session) {
    if (text.includes('СТАРТ') || text.includes('ЗАНОВО')) {
      setSession(userId, { step: 0, data: {} });
      await ctx.reply(QUESTIONS[0].text, REMOVE_KEYBOARD);
    } else {
      await ctx.reply('Нажми кнопку, чтобы начать 👇', START_KEYBOARD);
    }
    return;
  }

  const { step, data } = session;

 // ── Шаг подтверждения ─────────────────────────────────────────────────────
  if (step === STEP_CONFIRM) {
    if (text.includes('ОТПРАВИТЬ')) {
      const wishes = readWishes();
      const idx    = wishes.findIndex(w => w.telegram_user_id === userId);
      const entry  = {
        id:                  idx >= 0 ? wishes[idx].id : String(Date.now()),
        telegram_user_id:    userId,
        display_name:        data.display_name,
        superpower_text:     data.superpower_text,
        future_plan_text:    data.future_plan_text,
        first_impression:    data.first_impression,
        congratulation_text: data.congratulation_text,
        gift_text:           data.gift_text,
        voice_url:  data.voice_file ? `/uploads/voices/${data.voice_file}` : null,
        photo_url:  data.photo_file ? `/uploads/photos/${data.photo_file}` : null,
        created_at: new Date().toISOString(),
      };
      if (idx >= 0) wishes[idx] = entry; else wishes.push(entry);
      writeWishes(wishes);

      await ctx.reply('Спасибо! 🎉 Твоё поздравление сохранено.\nСерёга точно обрадуется!', REMOVE_KEYBOARD);
      await ctx.reply(
        'Если хочешь заполнить заново (предыдущий вариант перетрётся) — нажми кнопку ниже.',
        RESTART_KEYBOARD
      );
      clearSession(userId);
      return;
    }

    if (text.includes('ЗАНОВО')) {
      setSession(userId, { step: 0, data: {} });
      await ctx.reply(QUESTIONS[0].text, REMOVE_KEYBOARD);
      return;
    }

    await ctx.reply('Выбери один из вариантов 👇', CONFIRM_KEYBOARD);
    return;
  }

  // ── Текстовые вопросы (шаги 0–5) ──────────────────────────────────────────
  if (step < QUESTIONS.length) {
    if (!ctx.message.text) {
      await ctx.reply('Пожалуйста, ответь текстом 🙂');
      return;
    }
    data[QUESTIONS[step].key] = text;
    session.step = step + 1;

    if (session.step < QUESTIONS.length) {
      setSession(userId, session);
      await ctx.reply(QUESTIONS[session.step].text);
    } else {
      session.step = STEP_VOICE;
      setSession(userId, session);
      await ctx.reply(
        '🎤 Отправь голосовое поздравление. Можно короткое 🙂\n' +
        'Если не хочешь или не можешь — нажми ПРОПУСТИТЬ.',
        SKIP_KEYBOARD
      );
    }
    return;
  }

  // ── Голосовое (шаг 6) ─────────────────────────────────────────────────────
  if (step === STEP_VOICE) {
    if (ctx.message.voice) {
      try {
        const link     = await ctx.telegram.getFileLink(ctx.message.voice.file_id);
        const filename = `${userId}_${Date.now()}.ogg`;
        await downloadFile(link.href, path.join(VOICES_DIR, filename));
        data.voice_file = filename;
      } catch (e) {
        console.error('Voice download error:', e.message);
        await ctx.reply('Не удалось сохранить голосовое. Попробуй ещё раз или нажми ПРОПУСТИТЬ.', SKIP_KEYBOARD);
        return;
      }
    } else if (text.includes('ПРОПУСТИТЬ') || text.toLowerCase() === 'skip') {
      data.voice_file = null;
    } else {
      await ctx.reply('Отправь голосовое сообщение или нажми ПРОПУСТИТЬ 🙂', SKIP_KEYBOARD);
      return;
    }

    session.step = STEP_PHOTO;
    setSession(userId, session);
    await ctx.reply(
      '📷 Закинь фотку, которая у тебя ассоциируется с Серёгой 🙂\n' +
      'Если не хочешь или не можешь — нажми ПРОПУСТИТЬ.',
      SKIP_KEYBOARD
    );
    return;
  }

  // ── Фото (шаг 7) ──────────────────────────────────────────────────────────
  if (step === STEP_PHOTO) {
    if (ctx.message.photo) {
      try {
        const photo    = ctx.message.photo[ctx.message.photo.length - 1];
        const link     = await ctx.telegram.getFileLink(photo.file_id);
        const filename = `${userId}_${Date.now()}.jpg`;
        await downloadFile(link.href, path.join(PHOTOS_DIR, filename));
        data.photo_file = filename;
      } catch (e) {
        console.error('Photo download error:', e.message);
        await ctx.reply('Не удалось сохранить фото. Попробуй ещё раз или нажми ПРОПУСТИТЬ.', SKIP_KEYBOARD);
        return;
      }
    } else if (text.includes('ПРОПУСТИТЬ') || text.toLowerCase() === 'skip') {
      data.photo_file = null;
    } else {
      await ctx.reply('Отправь фотографию или нажми ПРОПУСТИТЬ 🙂', SKIP_KEYBOARD);
      return;
    }

    session.step = STEP_CONFIRM;
    setSession(userId, session);
    await ctx.reply(buildSummary(data), CONFIRM_KEYBOARD);
    return;
  }
});

// ─── Express ──────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/wishes', (req, res) => {
  const wishes = readWishes();
  wishes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(wishes);
});

app.get('/export', (req, res) => {
  const wishes = readWishes();
  const dataJson = JSON.stringify(wishes);
  const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  const injected = html.replace(
    '<script src="script.js"></script>',
    `<script>window.__WISHES__ = ${dataJson};</script><script src="script.js"></script>`
  );
  res.setHeader('Content-Disposition', 'attachment; filename="surprise.html"');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(injected);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running → http://localhost:${PORT}`));

// ─── Error handling ───────────────────────────────────────────────────────────
bot.catch((err, ctx) => {
  console.error('Bot error for user', ctx?.from?.id, ':', err.message);
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err.message);
});

bot.launch({ dropPendingUpdates: true }).then(() => console.log('✅ Bot started'));
process.once('SIGINT',  () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
