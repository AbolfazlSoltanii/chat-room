<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public int $id,
        public string $body,
        public string $sender,
        public ?string $target,
        public string $timestamp,
        public bool $isPrivate,
    ) {}

    public function broadcastOn(): array
    {
        return [new Channel('chat')];
    }

    public function broadcastAs(): string
    {
        return 'message.sent';
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'text' => $this->formatLegacyText(),
            'sender' => $this->sender,
            'target' => $this->target,
            'timestamp' => $this->timestamp,
            'is_private' => $this->isPrivate,
        ];
    }

    private function formatLegacyText(): string
    {
        if ($this->isPrivate && $this->target) {
            return "[{$this->timestamp}] (خصوصی) {$this->sender}: {$this->body}";
        }

        return "[{$this->timestamp}] {$this->sender}: {$this->body}";
    }
}
