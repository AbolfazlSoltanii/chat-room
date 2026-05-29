<?php

use App\Http\Controllers\ChatController;
use Illuminate\Support\Facades\Route;

Route::get('/', [ChatController::class, 'index']);
Route::post('/connect', [ChatController::class, 'connect']);
Route::post('/disconnect', [ChatController::class, 'disconnect']);
Route::post('/send-message', [ChatController::class, 'sendMessage']);
Route::post('/get-messages', [ChatController::class, 'getNewMessages']);
Route::post('/online-users', [ChatController::class, 'getOnlineUsers']);
Route::post('/history', [ChatController::class, 'getHistory']);
Route::delete('/clear-all', [ChatController::class, 'clearAllData']);
