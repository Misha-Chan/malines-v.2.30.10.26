(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const params = new URLSearchParams(location.search);
  const device = $('#device');
  const toastEl = $('#toast');
  const convList = $('#convList');
  const messagesEl = $('#messages');
  const msgInput = $('#msgInput');
  const composer = $('#composer');
  const chatAvatar = $('#chatAvatar');
  const chatInitials = $('#chatInitials');
  const chatPresence = $('#chatPresence');
  const chatName = $('#chatName');
  const chatMeta = $('#chatMeta');

  /* ================= URL preview params ================= */
  if (params.get('plain') === '1') body.classList.add('plain');
  if (params.get('instant') === '1') body.classList.add('instant');

  /* ================= Toast ================= */
  let toastTimer = 0;
  function toast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
  }

  /* ================= Device fitting (desktop) ================= */
  const OUTER_W = 862;
  const OUTER_H = 408;

  function immersive() {
    return body.classList.contains('plain') || body.classList.contains('full') || !!document.fullscreenElement;
  }

  function fit() {
    if (immersive()) {
      device.style.transform = '';
      return;
    }
    const margin = 44;
    const s = Math.min((window.innerWidth - margin) / OUTER_W, (window.innerHeight - margin) / OUTER_H, 1);
    device.style.transform = `scale(${Math.max(0.3, s)})`;
  }

  fit();
  window.addEventListener('resize', fit);

  /* ================= Fullscreen ================= */
  const fullBtn = $('#fullBtn');

  function updateFullBtn() {
    const on = body.classList.contains('full') || !!document.fullscreenElement;
    fullBtn.setAttribute('aria-pressed', String(on));
    fullBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    fullBtn.title = on ? 'Exit fullscreen' : 'Fullscreen';
  }

  async function toggleFull() {
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (_) { /* noop */ }
      return;
    }
    if (body.classList.contains('full')) {
      body.classList.remove('full');
      updateFullBtn();
      fit();
      toast('Windowed');
      return;
    }
    try {
      if (!document.documentElement.requestFullscreen) throw new Error('unsupported');
      await document.documentElement.requestFullscreen();
    } catch (_) {
      body.classList.add('full');
      updateFullBtn();
      fit();
      toast('Fullscreen');
    }
  }

  fullBtn.addEventListener('click', toggleFull);

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      body.classList.add('full');
      toast('Fullscreen · press Esc to exit');
    } else {
      body.classList.remove('full');
    }
    updateFullBtn();
    fit();
  });

  /* ================= Chat data ================= */
  const CHATS = {
    council: {
      name: 'World Council',
      meta: '12 players · Public channel',
      avatar: 'WC',
      av: 'av-council',
      online: true,
      group: true,
      preview: 'King Faisal II: The oil corridor must stay open.',
      time: '21:40',
      unread: 2,
      placeholder: 'Message the World Council...',
      messages: [
        { from: 'in', sender: 'King Faisal II · Iraq', text: 'The oil corridor must stay open to every member.', time: '21:24' },
        { from: 'in', sender: 'Mohammad Reza · Iran', text: 'Iran agrees. A closed Gulf hurts us all.', time: '21:26' },
        { from: 'out', text: 'Then let us sign a transit pact at the next council.', time: '21:31' },
        { from: 'in', sender: 'Gamal Nasser · Egypt', text: 'Egypt will bring the draft to the table.', time: '21:40' },
      ],
    },
    egypt: {
      name: 'Gamal Nasser',
      meta: 'Egypt · Player · Online',
      avatar: 'GN',
      av: 'av-egypt',
      online: true,
      group: false,
      preview: 'Agreed in principle. Send the terms to Riyadh.',
      time: '21:39',
      unread: 0,
      placeholder: 'Write to Gamal Nasser...',
      messages: [
        { from: 'in', text: 'The canal is open to Saudi shipping, as agreed.', time: '21:34' },
        { from: 'out', text: 'Good. We will keep the Suez route clear of Korolt patrols.', time: '21:35' },
        { from: 'in', text: 'About the railway to Aqaba — Egypt can contribute 1.2M if the tariff is shared.', time: '21:37' },
        { from: 'out', text: 'Agreed in principle. Send the terms to Riyadh.', time: '21:39' },
      ],
    },
    iran: {
      name: 'Mohammad Reza',
      meta: 'Iran · Player · Online',
      avatar: 'MR',
      av: 'av-iran',
      online: true,
      group: false,
      preview: "Kuwait's neutrality is useful to both of us.",
      time: '21:22',
      unread: 0,
      placeholder: 'Write to Mohammad Reza...',
      messages: [
        { from: 'in', text: 'Our fleet is watching the Gulf, not threatening it.', time: '21:14' },
        { from: 'out', text: 'We have no quarrel with Iran — only with Korolt patrols.', time: '21:17' },
        { from: 'in', text: "Kuwait's neutrality is useful to both of us.", time: '21:22' },
        { from: 'out', text: 'Then we understand each other.', time: '21:23' },
      ],
    },
    iraq: {
      name: 'Faisal II',
      meta: 'Iraq · Player · Away',
      avatar: 'FII',
      av: 'av-iraq',
      online: false,
      group: false,
      preview: 'Let us discuss the pipeline before the council meets.',
      time: '20:58',
      unread: 3,
      placeholder: 'Write to Faisal II...',
      messages: [
        { from: 'in', text: 'Baghdad is willing to reopen the pipeline talks.', time: '20:52' },
        { from: 'out', text: 'After the border incident, trust must be rebuilt first.', time: '20:55' },
        { from: 'in', text: 'Let us discuss the pipeline before the council meets.', time: '20:58' },
      ],
    },
  };

  const store = window.Malines ? window.Malines.store : null;
  const savedChat = store && store.chat ? store.chat : null;
  if (savedChat && savedChat.sent && typeof savedChat.sent === 'object' && !Array.isArray(savedChat.sent)) {
    Object.keys(CHATS).forEach((id) => {
      const list = savedChat.sent[id];
      if (!Array.isArray(list)) return;
      list.forEach((m) => {
        if (!m || typeof m.text !== 'string' || !m.text.trim()) return;
        const msg = { from: 'out', text: m.text, time: m.time || '21:41' };
        if (m.sender) msg.sender = m.sender;
        if (m.kind) msg.kind = m.kind;
        CHATS[id].messages.push(msg);
        CHATS[id].preview = m.text;
        CHATS[id].time = msg.time;
      });
    });
  }

  function recordSent(id, msg) {
    if (!store || !window.Malines) return;
    if (!store.chat || typeof store.chat !== 'object') store.chat = { active: id, sent: {} };
    if (!store.chat.sent || typeof store.chat.sent !== 'object' || Array.isArray(store.chat.sent)) store.chat.sent = {};
    if (!Array.isArray(store.chat.sent[id])) store.chat.sent[id] = [];
    store.chat.sent[id].push({ from: 'out', text: msg.text, time: msg.time, sender: msg.sender, kind: msg.kind });
    store.chat.active = id;
    window.Malines.saveStore();
  }

  function saveActiveChat(id) {
    if (!store || !window.Malines) return;
    if (!store.chat || typeof store.chat !== 'object') store.chat = { active: id, sent: {} };
    if (!store.chat.sent || typeof store.chat.sent !== 'object' || Array.isArray(store.chat.sent)) store.chat.sent = {};
    store.chat.active = id;
    window.Malines.saveStore();
  }

  let activeChat = 'egypt';

  /* ================= Rendering ================= */
  function renderMessages(chat) {
    messagesEl.textContent = '';

    const sep = document.createElement('div');
    sep.className = 'day-sep';
    const sepText = document.createElement('span');
    sepText.textContent = 'Today · 14 March 1958';
    sep.appendChild(sepText);
    messagesEl.appendChild(sep);

    chat.messages.forEach((m) => {
      const row = document.createElement('div');
      row.className = `msg ${m.from === 'out' ? 'out' : 'in'}`;

      const wrap = document.createElement('div');
      wrap.className = 'msg-wrap';

      if (chat.group && m.from === 'in' && m.sender) {
        const sender = document.createElement('div');
        sender.className = 'msg-sender';
        sender.textContent = m.sender;
        wrap.appendChild(sender);
      }

      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = m.text;

      const time = document.createElement('span');
      time.className = 'msg-time';
      time.textContent = m.time;
      bubble.appendChild(time);

      wrap.appendChild(bubble);
      row.appendChild(wrap);
      messagesEl.appendChild(row);
    });

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderChatHeader(chat) {
    chatAvatar.className = `avatar ${chat.av}`;
    chatInitials.textContent = chat.avatar;
    chatPresence.className = `presence ${chat.online ? 'online' : 'offline'}`;
    chatName.textContent = chat.name;
    chatMeta.textContent = chat.meta;
    msgInput.placeholder = chat.placeholder;
  }

  function updateConversationRow(id, chat) {
    const item = convList.querySelector(`.conv-item[data-chat="${CSS.escape(id)}"]`);
    if (!item) return;
    const preview = item.querySelector('.conv-preview');
    const time = item.querySelector('.conv-time');
    const unread = item.querySelector('.unread');
    if (preview) preview.textContent = chat.preview;
    if (time) time.textContent = chat.time;
    if (unread) {
      const count = chat.unread || 0;
      unread.textContent = count > 0 ? String(count) : '';
      unread.classList.toggle('hidden', count <= 0);
    }
  }

  function setActiveChat(id, opts = {}) {
    const chat = CHATS[id];
    if (!chat) return;
    activeChat = id;

    $$('.conv-item', convList).forEach((item) => {
      const on = item.dataset.chat === id;
      item.classList.toggle('is-active', on);
      item.setAttribute('aria-pressed', String(on));
    });

    chat.unread = 0;
    updateConversationRow(id, chat);
    renderChatHeader(chat);
    renderMessages(chat);
    saveActiveChat(id);

    if (!opts.keepDraft) {
      msgInput.value = '';
    } else {
      msgInput.value = opts.keepDraft;
    }
  }

  /* ================= Sidebar interaction ================= */
  convList.addEventListener('click', (e) => {
    const item = e.target.closest('.conv-item');
    if (!item) return;
    const id = item.dataset.chat;
    if (id && id !== activeChat) setActiveChat(id);
  });

  /* ================= Sending ================= */
  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = msgInput.value.trim();
    if (!text) return;
    const chat = CHATS[activeChat];
    if (!chat) return;

    const outMsg = { from: 'out', text, time: '21:41' };
    chat.messages.push(outMsg);
    chat.preview = text;
    chat.time = '21:41';
    recordSent(activeChat, outMsg);
    updateConversationRow(activeChat, chat);
    renderMessages(chat);
    msgInput.value = '';
  });

  /* ================= Trade offer button ================= */
  $('#offerBtn').addEventListener('click', () => {
    const chat = CHATS[activeChat];
    if (!chat) return;
    if (chat.group) {
      toast('Open a player conversation to send a trade offer');
      return;
    }
    const sendOffer = (text) => {
      const body = `Trade offer — ${text}`;
      const outMsg = { from: 'out', text: body, time: '21:41', kind: 'trade' };
      chat.messages.push(outMsg);
      chat.preview = body;
      chat.time = '21:41';
      recordSent(activeChat, outMsg);
      updateConversationRow(activeChat, chat);
      renderMessages(chat);
      toast(`Trade offer sent to ${chat.name}`);
    };
    if (window.Malines && window.Malines.tradeOffer) {
      window.Malines.tradeOffer(chat.name, sendOffer);
    } else {
      sendOffer('Oil shipment — 1.2M / quarter');
    }
  });

  /* ================= Preview params ================= */
  const initialChat = params.get('chat');
  if (initialChat && CHATS[initialChat]) {
    setActiveChat(initialChat);
  } else if (savedChat && savedChat.active && CHATS[savedChat.active]) {
    setActiveChat(savedChat.active);
  } else {
    setActiveChat('egypt');
  }

  if (params.get('draft')) {
    msgInput.value = params.get('draft');
  }

  if (params.get('toast')) toast(params.get('toast'));

  // Mark unread badges from data for non-default chats on load
  Object.keys(CHATS).forEach((id) => {
    if (id !== activeChat) updateConversationRow(id, CHATS[id]);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fit);
  }
})();
