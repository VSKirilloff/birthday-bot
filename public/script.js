'use strict';

/* ── Floating particles ──────────────────────────────────────────────────── */
(function initParticles() {
  const canvas = document.getElementById('particles');
  const ctx    = canvas.getContext('2d');
  let W, H, particles = [];

  const COLORS = ['rgba(200,146,42,', 'rgba(240,192,96,', 'rgba(139,26,26,', 'rgba(255,220,120,'];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function mkParticle() {
    return {
      x: Math.random() * W,
      y: Math.random() * H + H,
      r: Math.random() * 2.5 + .5,
      speed: Math.random() * .4 + .15,
      drift: (Math.random() - .5) * .3,
      alpha: Math.random() * .5 + .1,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    };
  }

  function init() {
    resize();
    particles = Array.from({ length: 60 }, mkParticle);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color + p.alpha + ')';
      ctx.fill();
      p.y -= p.speed;
      p.x += p.drift;
      if (p.y < -10) { Object.assign(p, mkParticle()); p.y = H + 10; }
    });
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  init();
  draw();
})();

/* ── Scroll reveal ───────────────────────────────────────────────────────── */
const io = new IntersectionObserver(
  entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } }),
  { threshold: .12 }
);

function observeReveal(el) {
  el.classList.add('reveal');
  io.observe(el);
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function initials(name) {
  if (!name) return '?';
  const p = name.trim().split(/\s+/);
  return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
}

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function revealAppend(parent, child, delay) {
  child.classList.add('reveal');
  if (delay) child.classList.add('reveal-d' + delay);
  io.observe(child);
  parent.appendChild(child);
}

/* ── Section builders ────────────────────────────────────────────────────── */

// S1 — Quote cards (superpowers)
function buildQuoteCard(wish) {
  const card = el('div', 'quote-card');
  card.innerHTML = `
    <p class="quote-text">${esc(wish.superpower_text)}</p>
    <span class="quote-author">— ${esc(wish.display_name)}</span>`;
  return card;
}

// S2 — Ribbon items (plans)
const PLAN_ICONS = ['🤝', '🚀', '🎯', '🌍', '🎸', '🏕️', '🎲', '☕', '🛶', '🎭'];
function buildRibbonItem(wish, idx) {
  const item = el('div', 'ribbon-item');
  item.innerHTML = `
    <span class="ribbon-icon">${PLAN_ICONS[idx % PLAN_ICONS.length]}</span>
    <div class="ribbon-body">
      <p class="ribbon-text">${esc(wish.future_plan_text)}</p>
      <span class="ribbon-author">${esc(wish.display_name)}</span>
    </div>`;
  return item;
}

// S3 — Memory cards (impressions)
function buildMemoryCard(wish) {
  const card = el('div', 'memory-card');
  card.innerHTML = `
    <p class="memory-label">Первое впечатление</p>
    <p class="memory-text">${esc(wish.first_impression)}</p>
    <span class="memory-author">${esc(wish.display_name)}</span>`;
  return card;
}

// S4 — Congrats items (dark)
function buildCongratsItem(wish) {
  const item = el('div', 'congrats-item');
  item.innerHTML = `
    <p class="congrats-text">${esc(wish.congratulation_text)}</p>
    <span class="congrats-author">— ${esc(wish.display_name)}</span>`;
  return item;
}

// S5 — Gift cards
const GIFT_EMOJIS = ['🎁', '🌟', '✨', '💫', '🎀', '🏆', '🌈', '🚀', '💎', '🌺'];
function buildGiftCard(wish, idx) {
  const card = el('div', 'gift-card');
  card.innerHTML = `
    <span class="gift-emoji">${GIFT_EMOJIS[idx % GIFT_EMOJIS.length]}</span>
    <p class="gift-text">${esc(wish.gift_text)}</p>
    <span class="gift-author">${esc(wish.display_name)}</span>`;
  return card;
}

// S6 — Masonry photo item
function buildPhotoItem(wish) {
  const wrap = el('div', 'masonry-item');
  const img  = new Image();
  img.src = wish.photo_url;
  img.alt = `Фото от ${wish.display_name}`;
  img.loading = 'lazy';
  const cap = el('div', 'masonry-caption', esc(wish.display_name));
  wrap.appendChild(img);
  wrap.appendChild(cap);
  return wrap;
}

// S7 — Voice card
function buildVoiceCard(wish) {
  const card = el('div', 'voice-card');
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload  = 'none';
  audio.src      = wish.voice_url;
  card.innerHTML = `
    <div class="voice-header">
      <div class="voice-avatar">${initials(wish.display_name)}</div>
      <div>
        <div class="voice-name">${esc(wish.display_name)}</div>
        <div class="voice-sub">Голосовое поздравление</div>
      </div>
    </div>`;
  card.appendChild(audio);
  return card;
}

/* ── Main fetch & render ─────────────────────────────────────────────────── */
async function loadWishes() {
  let wishes = [];
  try {
    const res = await fetch('/api/wishes');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    wishes = await res.json();
  } catch (e) {
    console.error('Failed to load wishes:', e);
    return;
  }

  if (!wishes.length) return;

  // Observe chapter titles already in DOM
  document.querySelectorAll('.chapter-num, .chapter-title, .hero-badge, .hero-title, .hero-sub, .cta-btn, .finale-heart, .finale-title, .finale-sub, .finale-names').forEach(el => {
    observeReveal(el);
  });

  // S1 — Superpowers
  const g1 = document.getElementById('grid-superpower');
  wishes.forEach((w, i) => {
    if (!w.superpower_text) return;
    const card = buildQuoteCard(w);
    card.classList.add('reveal', 'reveal-d' + Math.min(i % 4 + 1, 5));
    io.observe(card);
    g1.appendChild(card);
  });

  // S2 — Plans
  const g2 = document.getElementById('grid-future');
  let planIdx = 0;
  wishes.forEach((w, i) => {
    if (!w.future_plan_text) return;
    const item = buildRibbonItem(w, planIdx++);
    item.classList.add('reveal', 'reveal-d' + Math.min(i % 3 + 1, 5));
    io.observe(item);
    g2.appendChild(item);
  });

  // S3 — Impressions
  const g3 = document.getElementById('grid-impression');
  wishes.forEach((w, i) => {
    if (!w.first_impression) return;
    const card = buildMemoryCard(w);
    card.classList.add('reveal', 'reveal-d' + Math.min(i % 4 + 1, 5));
    io.observe(card);
    g3.appendChild(card);
  });

  // S4 — Congrats
  const g4 = document.getElementById('grid-congrats');
  wishes.forEach((w, i) => {
    if (!w.congratulation_text) return;
    const item = buildCongratsItem(w);
    item.classList.add('reveal', 'reveal-d' + Math.min(i % 3 + 1, 5));
    io.observe(item);
    g4.appendChild(item);
  });

  // S5 — Gifts
  const g5 = document.getElementById('grid-gift');
  let giftIdx = 0;
  wishes.forEach((w, i) => {
    if (!w.gift_text) return;
    const card = buildGiftCard(w, giftIdx++);
    card.classList.add('reveal', 'reveal-d' + Math.min(i % 4 + 1, 5));
    io.observe(card);
    g5.appendChild(card);
  });

  // S6 — Photos
  const g6    = document.getElementById('grid-photos');
  const empty6 = document.getElementById('photos-empty');
  const photos = wishes.filter(w => w.photo_url);
  if (photos.length === 0) {
    empty6.classList.remove('hidden');
  } else {
    photos.forEach((w, i) => {
      const item = buildPhotoItem(w);
      item.classList.add('reveal', 'reveal-d' + Math.min(i % 4 + 1, 5));
      io.observe(item);
      g6.appendChild(item);
    });
  }

  // S7 — Voices
  const g7     = document.getElementById('grid-voices');
  const empty7  = document.getElementById('voices-empty');
  const voices  = wishes.filter(w => w.voice_url);
  if (voices.length === 0) {
    empty7.classList.remove('hidden');
  } else {
    voices.forEach((w, i) => {
      const card = buildVoiceCard(w);
      card.classList.add('reveal', 'reveal-d' + Math.min(i % 3 + 1, 5));
      io.observe(card);
      g7.appendChild(card);
    });
  }

  // Finale — name tags
  const fnEl = document.getElementById('finale-names');
  const names = [...new Set(wishes.map(w => w.display_name).filter(Boolean))];
  names.forEach(name => {
    const tag = el('span', 'finale-tag', esc(name));
    fnEl.appendChild(tag);
  });
}

document.addEventListener('DOMContentLoaded', loadWishes);
