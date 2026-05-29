<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Events\UserConnected;
use App\Events\UserDisconnected;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;

class ChatController extends Controller
{
    private string $historyFile;

    private string $onlineUsersKey = 'chat_online_users';

    private string $messagesKey = 'chat_global_messages';

    private string $lastMessageIdKey = 'chat_last_message_id';

    public function __construct()
    {
        $this->historyFile = storage_path('app/chat_history.txt');

        if (! File::exists($this->historyFile)) {
            File::put($this->historyFile, '');
        }
    }

    public function index()
    {
        return view('chat');
    }

    public function connect(Request $request): JsonResponse
    {
        $username = trim((string) $request->input('username'));

        if ($username === '') {
            return $this->error('نام کاربری نمی‌تواند خالی باشد');
        }

        if (strlen($username) > 20) {
            return $this->error('نام کاربری نباید بیشتر از ۲۰ کاراکتر باشد');
        }

        if (! preg_match('/^[\p{L}\p{N}_\-\s]+$/u', $username)) {
            return $this->error('نام کاربری فقط می‌تواند شامل حروف، اعداد، فاصله، _ و - باشد');
        }

        $onlineUsers = Cache::get($this->onlineUsersKey, []);
        $isReconnect = in_array($username, $onlineUsers, true);

        if (! $isReconnect) {
            $onlineUsers[] = $username;
            $this->pushSystemMessage("$username به چت متصل شد");
            $this->broadcastUsers($username, $onlineUsers, 'connected');
        }

        Cache::put($this->onlineUsersKey, $onlineUsers, now()->addHours(24));

        return response()->json([
            'success' => true,
            'reconnected' => $isReconnect,
            'message' => $isReconnect
                ? "دوباره وارد شدید، {$username}"
                : "خوش آمدید {$username}",
            'online_users' => $onlineUsers,
            'username' => $username,
        ]);
    }

    public function disconnect(Request $request): JsonResponse
    {
        $username = (string) $request->input('username');
        $onlineUsers = $this->removeOnlineUser($username);

        $this->pushSystemMessage("$username از چت خارج شد");
        $this->broadcastUsers($username, $onlineUsers, 'disconnected');

        return response()->json([
            'success' => true,
            'online_users' => $onlineUsers,
        ]);
    }

    public function sendMessage(Request $request): JsonResponse
    {
        $username = (string) $request->input('username');
        $message = trim((string) $request->input('message'));
        $targetUser = $request->input('target_user');

        if ($message === '') {
            return $this->error('پیام نمی‌تواند خالی باشد');
        }

        if (strlen($message) > 500) {
            return $this->error('پیام نباید بیشتر از ۵۰۰ کاراکتر باشد');
        }

        if ($message === 'exit') {
            return $this->disconnect($request);
        }

        $onlineUsers = Cache::get($this->onlineUsersKey, []);
        if (! in_array($username, $onlineUsers, true)) {
            return $this->error('ابتدا به چت متصل شوید', 403);
        }

        $timestamp = now()->format('H:i');
        $messageId = $this->getNextMessageId();
        $isPrivate = $this->isPrivateTarget($targetUser);

        if ($isPrivate && ! in_array($targetUser, $onlineUsers, true)) {
            return $this->error('کاربر مقصد آنلاین نیست');
        }

        $stored = $this->storeMessage(
            $messageId,
            $message,
            $isPrivate ? $targetUser : null,
            $username,
            $timestamp,
            $isPrivate,
        );

        broadcast(new MessageSent(
            $stored['id'],
            $stored['body'],
            $stored['sender'],
            $stored['target'],
            $stored['timestamp'],
            $stored['is_private'],
        ));

        return response()->json([
            'success' => true,
            'message_id' => $messageId,
        ]);
    }

    public function getNewMessages(Request $request): JsonResponse
    {
        $username = (string) $request->input('username');
        $lastSeenId = (int) $request->input('last_seen_id', 0);
        $allMessages = $this->allMessages();

        $newMessages = [];
        foreach ($allMessages as $msg) {
            if ($msg['id'] <= $lastSeenId) {
                continue;
            }
            if ($this->messageVisibleTo($msg, $username)) {
                $newMessages[] = $msg;
            }
        }

        $lastId = 0;
        if ($allMessages !== []) {
            $lastId = (int) end($allMessages)['id'];
        }

        return response()->json([
            'success' => true,
            'messages' => $newMessages,
            'last_id' => $lastId,
        ]);
    }

    public function getOnlineUsers(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'users' => Cache::get($this->onlineUsersKey, []),
        ]);
    }

    public function getHistory(Request $request): JsonResponse
    {
        $username = (string) $request->input('username');
        $allMessages = $this->allMessages();
        $visible = array_values(array_filter(
            $allMessages,
            fn (array $msg) => $this->messageVisibleTo($msg, $username),
        ));

        return response()->json([
            'success' => true,
            'history' => array_slice($visible, -50),
        ]);
    }

    public function clearAllData(): JsonResponse
    {
        File::put($this->historyFile, '');
        Cache::forget($this->onlineUsersKey);
        Cache::forget($this->messagesKey);
        Cache::forget($this->lastMessageIdKey);

        $file = storage_path('app/messages_cache.json');
        if (file_exists($file)) {
            unlink($file);
        }

        return response()->json([
            'success' => true,
            'message' => 'تمام داده‌ها با موفقیت پاک شدند',
        ]);
    }

    private function error(string $message, int $status = 400): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $message,
        ], $status);
    }

    private function isPrivateTarget(mixed $targetUser): bool
    {
        return is_string($targetUser)
            && $targetUser !== ''
            && $targetUser !== 'all'
            && $targetUser !== 'null';
    }

    private function messageVisibleTo(array $msg, string $username): bool
    {
        if (! empty($msg['is_private']) && ! empty($msg['target'])) {
            return $msg['sender'] === $username || $msg['target'] === $username;
        }

        return true;
    }

    private function allMessages(): array
    {
        $messages = Cache::get($this->messagesKey, []);

        if ($messages === []) {
            $messages = $this->loadMessagesFromFile();
            if ($messages !== []) {
                Cache::put($this->messagesKey, $messages, now()->addHours(24));
            }
        }

        return $messages;
    }

    private function removeOnlineUser(string $username): array
    {
        $onlineUsers = Cache::get($this->onlineUsersKey, []);
        $onlineUsers = array_values(array_diff($onlineUsers, [$username]));
        Cache::put($this->onlineUsersKey, $onlineUsers, now()->addHours(24));

        return $onlineUsers;
    }

    private function broadcastUsers(string $username, array $onlineUsers, string $action): void
    {
        $event = $action === 'connected'
            ? new UserConnected($username, $onlineUsers)
            : new UserDisconnected($username, $onlineUsers);

        broadcast($event);
    }

    private function pushSystemMessage(string $body): void
    {
        $timestamp = now()->format('H:i');
        $messageId = $this->getNextMessageId();
        $stored = $this->storeMessage($messageId, $body, null, 'سیستم', $timestamp, false);

        broadcast(new MessageSent(
            $stored['id'],
            $stored['body'],
            $stored['sender'],
            $stored['target'],
            $stored['timestamp'],
            false,
        ));
    }

    private function getNextMessageId(): int
    {
        $lastId = (int) Cache::get($this->lastMessageIdKey, 0);
        $newId = $lastId + 1;
        Cache::put($this->lastMessageIdKey, $newId, now()->addHours(24));

        return $newId;
    }

    private function storeMessage(
        int $id,
        string $body,
        ?string $target,
        string $sender,
        string $timestamp,
        bool $isPrivate,
    ): array {
        $newMessage = [
            'id' => $id,
            'body' => $body,
            'text' => $isPrivate && $target
                ? "[{$timestamp}] (خصوصی) {$sender}: {$body}"
                : "[{$timestamp}] {$sender}: {$body}",
            'target' => $target,
            'sender' => $sender,
            'timestamp' => $timestamp,
            'is_private' => $isPrivate,
            'time' => now()->timestamp,
        ];

        $messages = $this->allMessages();
        $messages[] = $newMessage;

        if (count($messages) > 500) {
            $messages = array_slice($messages, -500);
        }

        Cache::put($this->messagesKey, $messages, now()->addHours(24));
        $this->persistMessage($newMessage);
        $this->saveToHistory($newMessage['text']);

        return $newMessage;
    }

    private function persistMessage(array $message): void
    {
        try {
            $file = storage_path('app/messages_cache.json');
            $existing = [];
            if (file_exists($file)) {
                $existing = json_decode((string) file_get_contents($file), true) ?: [];
            }
            $existing[] = $message;
            if (count($existing) > 500) {
                $existing = array_slice($existing, -500);
            }
            file_put_contents($file, json_encode($existing, JSON_UNESCAPED_UNICODE));
        } catch (\Exception) {
            // ignore persistence errors
        }
    }

    private function loadMessagesFromFile(): array
    {
        $file = storage_path('app/messages_cache.json');
        if (! file_exists($file)) {
            return [];
        }

        return json_decode((string) file_get_contents($file), true) ?: [];
    }

    private function saveToHistory(string $message): void
    {
        try {
            $timestamp = now()->format('Y-m-d H:i:s');
            File::append($this->historyFile, "[{$timestamp}] {$message}\n");
        } catch (\Exception) {
            // ignore
        }
    }
}
