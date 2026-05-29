<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>چت روم</title>
    @vite(['resources/css/app.css', 'resources/js/chat.js'])
    <script>
        window.chatConfig = {
            realtime: @json(config('broadcasting.default') === 'reverb' && filled(env('VITE_REVERB_APP_KEY'))),
        };
    </script>
</head>
<body class="chat-shell">
    <div id="toast" class="fixed bottom-6 left-1/2 z-50 hidden -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2 text-sm text-white opacity-0 shadow-lg transition-opacity" role="status"></div>

    <div class="chat-card">
        {{-- ورود --}}
        <section id="loginPage" class="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12 sm:px-12">
            <div class="text-center">
                <div class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-2xl text-teal-700">💬</div>
                <h1 class="text-2xl font-bold text-slate-800">چت روم</h1>
                <p class="mt-2 text-sm text-slate-500">برای شروع، یک نام کاربری انتخاب کنید</p>
            </div>

            <div class="w-full max-w-sm space-y-3">
                <input
                    type="text"
                    id="username"
                    class="chat-input text-center"
                    placeholder="نام کاربری (حداکثر ۲۰ کاراکتر)"
                    maxlength="20"
                    autocomplete="username"
                >
                <button type="button" id="connectBtn" class="chat-btn-primary w-full">ورود به چت</button>
                <p id="loginError" class="hidden text-center text-sm text-rose-600" role="alert"></p>
            </div>
        </section>

        {{-- چت --}}
        <section id="chatPage" class="hidden flex min-h-0 flex-1 flex-col">
            <header class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
                <div class="flex items-center gap-3">
                    <span id="connectionStatus" class="status-dot bg-amber-400 ring-2 ring-amber-400/30" title="وضعیت اتصال"></span>
                    <div>
                        <h2 class="text-base font-bold text-slate-800">چت روم</h2>
                        <p class="text-xs text-slate-500">پیام‌رسانی لحظه‌ای</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" id="resetBtn" class="chat-btn-ghost hidden sm:inline-flex">پاک‌سازی</button>
                    <button type="button" id="disconnectBtn" class="chat-btn-danger">خروج</button>
                </div>
            </header>

            <div class="flex min-h-0 flex-1 flex-col sm:flex-row">
                <aside class="order-2 flex w-full shrink-0 flex-col border-t border-slate-200 bg-slate-50 sm:order-1 sm:w-64 sm:border-t-0 sm:border-l">
                    <div class="border-b border-slate-200 px-4 py-3">
                        <h3 class="text-sm font-semibold text-slate-700">گفتگوها</h3>
                    </div>
                    <div id="conversationList" class="space-y-1 border-b border-slate-200 p-2">
                        <button type="button" id="publicChatBtn" class="user-pill user-pill--active">
                            <span class="user-pill__avatar text-base">#</span>
                            <span class="flex-1 truncate font-medium">چت عمومی</span>
                        </button>
                    </div>
                    <div class="border-b border-slate-200 px-4 py-2">
                        <h3 class="text-xs font-semibold text-slate-500">کاربران آنلاین</h3>
                    </div>
                    <div id="onlineUsers" class="flex-1 space-y-1 overflow-y-auto p-2 messages-scroll"></div>
                </aside>

                <main class="order-1 flex min-h-0 min-w-0 flex-1 flex-col sm:order-2">
                    <div class="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
                        <button
                            type="button"
                            id="backToPublicBtn"
                            class="chat-btn-ghost hidden shrink-0 !px-2.5 !py-2"
                            title="بازگشت به چت عمومی"
                            aria-label="بازگشت به چت عمومی"
                        >
                            →
                        </button>
                        <div class="min-w-0 flex-1">
                            <p id="currentChat" class="truncate text-sm font-semibold text-teal-800">چت عمومی</p>
                            <p id="currentChatHint" class="mt-0.5 truncate text-xs text-slate-500">پیام‌ها برای همه کاربران آنلاین نمایش داده می‌شود</p>
                        </div>
                    </div>

                    <div id="messages" class="messages-scroll relative flex-1 space-y-3 overflow-y-auto bg-[var(--color-chat-surface)] p-4">
                        <p id="emptyChat" class="hidden absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-slate-400">
                            هنوز پیامی رد و بدل نشده. اولین پیام را بفرستید.
                        </p>
                    </div>

                    <footer class="shrink-0 border-t border-slate-200 bg-white p-3 sm:p-4">
                        <div class="flex gap-2">
                            <input
                                type="text"
                                id="messageInput"
                                class="chat-input flex-1"
                                placeholder="پیام خود را بنویسید…"
                                maxlength="500"
                                autocomplete="off"
                            >
                            <button type="button" id="sendBtn" class="chat-btn-primary shrink-0 px-5">ارسال</button>
                        </div>
                    </footer>
                </main>
            </div>
        </section>
    </div>
</body>
</html>
