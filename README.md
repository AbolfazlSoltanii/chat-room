# 💬 Chat Room - Real-Time Messaging Application

A modern real-time chat room application built with Laravel Reverb, Laravel Echo, and WebSocket technology.  
This project supports public and private messaging, online user presence, and instant real-time communication.

---

## ✨ Features

- ⚡ Real-time messaging with WebSocket
- 👥 Public chat room
- 🔒 Private messaging between users
- 🟢 Online users presence system
- 📡 Laravel Reverb integration
- 🔄 Instant message broadcasting
- 🎨 Clean and responsive UI
- 🚀 Event-driven architecture
- 📱 Responsive design

---

## 🛠️ Tech Stack

### Backend
- Laravel
- Laravel Reverb
- Laravel Broadcasting
- PHP

### Frontend
- JavaScript
- Laravel Echo
- Pusher.js
- Tailwind

---

## ⚙️ Installation

### 1. Clone the repository

```bash
git clone https://github.com/AbolfazlSoltanii/chat-room.git
```

---

### 2. Navigate to project folder

```bash
cd chat-room
```

---

### 3. Install dependencies

```bash
composer install

npm install
```

---

### 4. Create environment file

```bash
cp .env.example .env
```

---

### 5. Generate application key

```bash
php artisan key:generate
```

---

### 6. Configure database

Update your `.env` file:

```env
DB_DATABASE=chat_room
DB_USERNAME=root
DB_PASSWORD=
```

---

### 7. Configure Reverb

```env
BROADCAST_CONNECTION=reverb

REVERB_APP_ID=app-id
REVERB_APP_KEY=app-key
REVERB_APP_SECRET=app-secret
REVERB_HOST="127.0.0.1"
REVERB_PORT=8080
REVERB_SCHEME=http
```

---

### 8. Start the development servers

#### Laravel server

```bash
php artisan serve
```

#### Reverb server

```bash
php artisan reverb:start
```

#### Vite server

```bash
npm run dev
```

---

## 📡 Broadcasting & WebSocket

This project uses:

- Laravel Reverb
- Laravel Echo
- Pusher.js protocol

to provide real-time communication between connected users.

---

## 📂 Project Structure

```bash
app/
├── Events/
├── Broadcast/
├── Http/
├── Models/

resources/
├── js/
├── views/
```

---

## 🔐 Security

- Channel authorization
- Input validation
- CSRF protection
- XSS prevention
