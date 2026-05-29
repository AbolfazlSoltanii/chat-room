import './bootstrap';
import './echo';

const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;
const config = window.chatConfig ?? { realtime: false };
const PUBLIC_CHAT = '__public__';

const state = {
    username: '',
    target: null,
    lastSeenId: 0,
    allMessages: [],
    unreadCounts: {},
    onlineUsers: [],
    skipUnreadTracking: false,
    pollingTimer: null,
    usersTimer: null,
    echoConnected: false,
};

const $ = (id) => document.getElementById(id);

const api = axios.create({
    headers: {
        'X-CSRF-TOKEN': csrfToken,
        'X-Requested-With': 'XMLHttpRequest',
    },
});

function show(el) {
    el?.classList.remove('hidden');
}

function hide(el) {
    el?.classList.add('hidden');
}

function setLoginError(message) {
    const el = $('loginError');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('hidden', !message);
}

function setConnectionStatus(online) {
    const el = $('connectionStatus');
    if (!el) return;
    el.className = online
        ? 'status-dot status-dot--online'
        : 'status-dot bg-amber-400 ring-2 ring-amber-400/30';
    el.title = online ? 'متصل' : 'در حال اتصال…';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatMessageLabel(sender, isOwn) {
    if (sender === 'سیستم') return 'سیستم';
    return isOwn ? 'شما' : sender;
}

function shouldStoreMessage(msg) {
    if (!msg.is_private || !msg.target) return true;
    return msg.sender === state.username || msg.target === state.username;
}

function privatePartner(msg) {
    if (!msg.is_private || msg.sender === 'سیستم') return null;
    if (msg.sender === state.username) return msg.target ?? null;
    if (msg.target === state.username) return msg.sender;
    return null;
}

function isIncomingPrivate(msg) {
    return Boolean(msg.is_private && msg.sender !== state.username && msg.sender !== 'سیستم');
}

function isIncomingPublic(msg) {
    return Boolean(!msg.is_private && msg.sender !== state.username && msg.sender !== 'سیستم');
}

function trackUnreadForMessage(msg) {
    if (state.skipUnreadTracking) return;

    if (isIncomingPrivate(msg)) {
        const partner = privatePartner(msg);
        if (!partner || partner === state.target) return;
        state.unreadCounts[partner] = (state.unreadCounts[partner] || 0) + 1;
    } else if (isIncomingPublic(msg) && state.target !== null) {
        state.unreadCounts[PUBLIC_CHAT] = (state.unreadCounts[PUBLIC_CHAT] || 0) + 1;
    } else {
        return;
    }

    refreshUnreadBadges();
}

function markConversationRead(key) {
    if (!key || !state.unreadCounts[key]) return;
    delete state.unreadCounts[key];
    refreshUnreadBadges();
}

function formatUnreadBadge(count) {
    if (!count || count < 1) return '';
    const label = count > 9 ? '9+' : String(count);
    return `<span class="user-pill__unread" aria-label="${label} پیام خوانده‌نشده">${label}</span>`;
}

function refreshPublicChatBadge() {
    const btn = $('publicChatBtn');
    if (!btn) return;

    const count = state.unreadCounts[PUBLIC_CHAT] || 0;
    const avatar = btn.querySelector('.user-pill__avatar');
    let dot = btn.querySelector('.user-pill__unread-dot');
    let badge = btn.querySelector('.user-pill__unread');

    btn.classList.toggle('user-pill--has-unread', count > 0);

    if (count > 0) {
        if (!dot && avatar) {
            avatar.insertAdjacentHTML('beforeend', '<span class="user-pill__unread-dot" aria-hidden="true"></span>');
        }
        if (!badge) {
            btn.insertAdjacentHTML('beforeend', formatUnreadBadge(count));
        } else {
            badge.textContent = count > 9 ? '9+' : String(count);
            badge.setAttribute('aria-label', `${count} پیام خوانده‌نشده`);
        }
    } else {
        dot?.remove();
        badge?.remove();
    }
}

function refreshUnreadBadges() {
    refreshPublicChatBadge();

    document.querySelectorAll('[data-chat-user]').forEach((btn) => {
        const user = btn.dataset.chatUser;
        const count = state.unreadCounts[user] || 0;
        const existing = btn.querySelector('.user-pill__unread');

        btn.classList.toggle('user-pill--has-unread', count > 0);

        if (count > 0) {
            if (existing) {
                existing.textContent = count > 9 ? '9+' : String(count);
                existing.setAttribute('aria-label', `${count} پیام خوانده‌نشده`);
            } else {
                btn.insertAdjacentHTML('beforeend', formatUnreadBadge(count));
            }
        } else {
            existing?.remove();
        }
    });
}

function belongsToCurrentChat(msg) {
    if (msg.sender === 'سیستم') {
        return state.target === null;
    }

    if (state.target === null) {
        return !msg.is_private;
    }

    if (!msg.is_private) return false;

    const partner = state.target;
    return (
        (msg.sender === state.username && msg.target === partner) ||
        (msg.sender === partner && msg.target === state.username)
    );
}

function upsertMessage(msg) {
    if (!shouldStoreMessage(msg)) return;

    const existing = state.allMessages.findIndex((m) => m.id === msg.id);
    if (existing >= 0) {
        state.allMessages[existing] = msg;
    } else {
        state.allMessages.push(msg);
        state.allMessages.sort((a, b) => a.id - b.id);
    }
}

function appendMessageRow(msg) {
    const container = $('messages');
    if (!container) return;

    if (container.querySelector(`[data-message-id="${msg.id}"]`)) {
        return;
    }

    const isOwn = msg.sender === state.username;
    const isSystem = msg.sender === 'سیستم';

    let bubbleClass = 'message-bubble--other';
    if (isSystem) {
        bubbleClass = 'message-bubble--system';
    } else if (isOwn) {
        bubbleClass = 'message-bubble--own';
    } else if (msg.is_private) {
        bubbleClass = 'message-bubble--private';
    }

    const row = document.createElement('div');
    row.dataset.messageId = String(msg.id);

    const label = formatMessageLabel(msg.sender, isOwn);
    const privateTag =
        msg.is_private && !isSystem && state.target === null
            ? '<span class="message-bubble__tag">خصوصی</span>'
            : '';

    if (isSystem) {
        row.className = 'message-row message-row--system';
        row.innerHTML = `<div class="message-bubble message-bubble--system">${escapeHtml(msg.body ?? msg.text)}</div>`;
    } else {
        row.className = isOwn ? 'message-row message-row--own' : 'message-row message-row--other';
        row.innerHTML = `
            <div class="message-bubble ${bubbleClass}">
                <div class="message-bubble__header">
                    <span class="message-bubble__name">${escapeHtml(label)}</span>
                    ${privateTag}
                </div>
                <p class="message-bubble__body">${escapeHtml(msg.body ?? msg.text)}</p>
                <span class="message-bubble__time">${escapeHtml(msg.timestamp ?? '')}</span>
            </div>
        `;
    }

    container.appendChild(row);
}

function updateEmptyState() {
    const empty = $('emptyChat');
    const container = $('messages');
    if (!empty || !container) return;

    const hasMessages = container.querySelector('[data-message-id]');
    empty.classList.toggle('hidden', !!hasMessages);
}

function refreshMessageView() {
    const container = $('messages');
    if (!container) return;

    container.querySelectorAll('[data-message-id]').forEach((el) => el.remove());

    const visible = state.allMessages.filter(belongsToCurrentChat);
    visible.forEach(appendMessageRow);

    if (!visible.length) {
        if (state.target === null) {
            appendMessageRow({
                id: 0,
                sender: 'سیستم',
                body: 'به چت روم خوش آمدید.',
                timestamp: '',
                is_private: false,
            });
        }
    } else {
        container.scrollTop = container.scrollHeight;
    }

    updateEmptyState();
}

function ingestMessages(messages) {
    if (!Array.isArray(messages)) return;

    let changed = false;

    messages.forEach((msg) => {
        if (msg.id <= state.lastSeenId && state.allMessages.some((m) => m.id === msg.id)) {
            return;
        }
        const isNew = !state.allMessages.some((m) => m.id === msg.id);
        upsertMessage(msg);
        if (isNew) trackUnreadForMessage(msg);
        state.lastSeenId = Math.max(state.lastSeenId, msg.id);
        changed = true;
    });

    if (!changed) return;

    const container = $('messages');
    if (!container) return;

    messages.forEach((msg) => {
        if (!belongsToCurrentChat(msg)) return;
        appendMessageRow(msg);
    });

    container.scrollTop = container.scrollHeight;
    updateEmptyState();
}

function updateChatHeader() {
    const isPrivate = state.target !== null;

    if (isPrivate) {
        $('currentChat').textContent = state.target;
        $('currentChatHint').textContent = 'گفتگوی خصوصی · فقط شما و این کاربر';
        $('messageInput').placeholder = `پیام به ${state.target}…`;
    } else {
        $('currentChat').textContent = 'چت عمومی';
        $('currentChatHint').textContent = 'پیام‌ها برای همه کاربران آنلاین نمایش داده می‌شود';
        $('messageInput').placeholder = 'پیام خود را بنویسید…';
    }

    $('backToPublicBtn')?.classList.toggle('hidden', !isPrivate);
}

function setActiveConversation(targetUser) {
    $('publicChatBtn')?.classList.toggle('user-pill--active', targetUser === null);
    $('publicChatBtn')?.classList.toggle('user-pill--idle', targetUser !== null);

    document.querySelectorAll('[data-chat-user]').forEach((el) => {
        const user = el.dataset.chatUser;
        const active = user === targetUser;
        el.classList.toggle('user-pill--active', active);
        el.classList.toggle('user-pill--idle', !active);
    });
}

function openPublicChat() {
    state.target = null;
    markConversationRead(PUBLIC_CHAT);
    setActiveConversation(null);
    updateChatHeader();
    refreshMessageView();
    $('messageInput')?.focus();
}

function openPrivateChat(user) {
    if (!user || user === state.username) return;

    state.target = user;
    markConversationRead(user);
    setActiveConversation(user);
    updateChatHeader();
    refreshMessageView();
    $('messageInput')?.focus();
}

async function connect() {
    const username = $('username')?.value?.trim() ?? '';

    if (!username) {
        setLoginError('لطفاً نام کاربری را وارد کنید.');
        return;
    }

    setLoginError('');
    const btn = $('connectBtn');
    btn?.setAttribute('disabled', 'true');

    try {
        const { data } = await api.post('/connect', { username });

        if (!data.success) {
            setLoginError(data.message ?? 'خطا در اتصال');
            return;
        }

        state.username = username;
        hide($('loginPage'));
        show($('chatPage'));

        await loadHistory();
        openPublicChat();
        updateOnlineUsers(data.online_users ?? []);
        subscribeRealtime();
        startFallbackPolling();
        startUsersRefresh();
        setConnectionStatus(true);
    } catch (error) {
        setLoginError(error.response?.data?.message ?? 'خطا در اتصال به سرور');
    } finally {
        btn?.removeAttribute('disabled');
    }
}

async function loadHistory() {
    const { data } = await api.post('/history', { username: state.username });
    state.allMessages = [];
    state.unreadCounts = {};
    state.skipUnreadTracking = true;

    if (data.success && data.history?.length) {
        ingestMessages(data.history);
    }

    state.skipUnreadTracking = false;
}

async function pollMessages() {
    if (!state.username) return;

    try {
        const { data } = await api.post('/get-messages', {
            username: state.username,
            last_seen_id: state.lastSeenId,
        });

        if (data.success) {
            ingestMessages(data.messages);
        }
    } catch {
        setConnectionStatus(false);
    }
}

function startFallbackPolling() {
    stopFallbackPolling();
    const interval = state.echoConnected ? 15000 : 2000;
    state.pollingTimer = setInterval(pollMessages, interval);
}

function stopFallbackPolling() {
    if (state.pollingTimer) {
        clearInterval(state.pollingTimer);
        state.pollingTimer = null;
    }
}

function startUsersRefresh() {
    if (state.usersTimer) clearInterval(state.usersTimer);
    fetchOnlineUsers();
    state.usersTimer = setInterval(fetchOnlineUsers, 12000);
}

function subscribeRealtime() {
    if (!config.realtime || !window.Echo) return;

    try {
        window.Echo.channel('chat')
            .listen('.message.sent', (payload) => {
                ingestMessages([payload]);
            })
            .listen('.users.updated', (payload) => {
                if (payload.users) updateOnlineUsers(payload.users);
            });

        state.echoConnected = true;
        startFallbackPolling();
    } catch {
        state.echoConnected = false;
    }
}

async function sendMessage() {
    const input = $('messageInput');
    const message = input?.value?.trim() ?? '';
    if (!message) return;

    if (message === 'exit') {
        await disconnect();
        return;
    }

    if (state.target && !document.querySelector(`[data-chat-user="${state.target}"]`)) {
        showToast('کاربر مقصد آنلاین نیست');
        return;
    }

    const sendBtn = $('sendBtn');
    sendBtn?.setAttribute('disabled', 'true');

    try {
        const { data } = await api.post('/send-message', {
            username: state.username,
            message,
            target_user: state.target,
        });

        if (data.success) {
            input.value = '';
            if (!state.echoConnected) {
                await pollMessages();
            }
        }
    } catch (error) {
        showToast(error.response?.data?.message ?? 'خطا در ارسال پیام');
    } finally {
        sendBtn?.removeAttribute('disabled');
    }
}

async function disconnect() {
    if (!confirm('آیا از خروج مطمئن هستید؟')) return;

    stopFallbackPolling();
    if (state.usersTimer) clearInterval(state.usersTimer);

    try {
        await api.post('/disconnect', { username: state.username });
    } finally {
        window.location.reload();
    }
}

async function fetchOnlineUsers() {
    if (!state.username) return;

    try {
        const { data } = await api.post('/online-users', { username: state.username });
        if (data.success) updateOnlineUsers(data.users);
    } catch {
        /* ignore */
    }
}

function userInitial(name) {
    return (name?.trim()?.[0] ?? '?').toUpperCase();
}

function updateOnlineUsers(users = []) {
    const container = $('onlineUsers');
    if (!container) return;

    state.onlineUsers = users;
    container.innerHTML = '';

    const others = users.filter((user) => user !== state.username);

    if (!others.length) {
        container.innerHTML =
            '<p class="px-2 py-4 text-center text-xs text-slate-400">هیچ کاربر دیگری آنلاین نیست</p>';
    } else {
        others.forEach((user) => {
            const unread = state.unreadCounts[user] || 0;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.chatUser = user;
            btn.className = [
                'user-pill',
                state.target === user ? 'user-pill--active' : 'user-pill--idle',
                unread > 0 ? 'user-pill--has-unread' : '',
            ]
                .filter(Boolean)
                .join(' ');
            btn.innerHTML = `
                <span class="user-pill__avatar">
                    ${escapeHtml(userInitial(user))}
                    ${unread > 0 ? '<span class="user-pill__unread-dot" aria-hidden="true"></span>' : ''}
                </span>
                <span class="flex-1 truncate">${escapeHtml(user)}</span>
                ${formatUnreadBadge(unread)}
                <span class="status-dot status-dot--online"></span>
            `;
            btn.addEventListener('click', () => openPrivateChat(user));
            container.appendChild(btn);
        });
    }

    const me = document.createElement('div');
    me.className = 'user-pill mt-2 cursor-default border border-teal-100 bg-teal-50 text-teal-800';
    me.innerHTML = `
        <span class="user-pill__avatar">${escapeHtml(userInitial(state.username))}</span>
        <span class="flex-1 truncate font-medium">${escapeHtml(state.username)} (شما)</span>
    `;
    container.appendChild(me);

    setActiveConversation(state.target);
}

async function resetAll() {
    if (!confirm('تمام پیام‌ها و کاربران آنلاین پاک می‌شوند. ادامه می‌دهید؟')) return;

    try {
        await api.delete('/clear-all');
        showToast('اطلاعات با موفقیت پاک شد');
        setTimeout(() => window.location.reload(), 800);
    } catch {
        showToast('خطا در پاک‌سازی اطلاعات');
    }
}

function showToast(message) {
    const toast = $('toast');
    if (!toast) {
        alert(message);
        return;
    }
    toast.textContent = message;
    toast.classList.remove('hidden', 'opacity-0');
    setTimeout(() => toast.classList.add('opacity-0'), 2600);
    setTimeout(() => toast.classList.add('hidden'), 3000);
}

function bindEvents() {
    $('connectBtn')?.addEventListener('click', connect);
    $('sendBtn')?.addEventListener('click', sendMessage);
    $('disconnectBtn')?.addEventListener('click', disconnect);
    $('resetBtn')?.addEventListener('click', resetAll);
    $('publicChatBtn')?.addEventListener('click', openPublicChat);
    $('backToPublicBtn')?.addEventListener('click', openPublicChat);

    $('messageInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    $('username')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') connect();
    });
}

bindEvents();
