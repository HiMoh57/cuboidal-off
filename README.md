# Cuboidal — The Obsidian Voice Layer for Windows

Cuboidal is an ultra-minimalist, focus-preserving voice operating layer for Windows. It provides universal multilingual dictation and the voice-driven Edit Layer across every native application (Word, Slack, VS Code, WhatsApp, Notion, Browser).

---

## Core Capabilities

1. **Universal Multilingual Dictation**:
   - Real-time speech transcription via Sarvam Saaras:v4 (multilingual Indic + Latin-script casual Hinglish).
   - Real-time filler removal, grammar correction, and auto-list formatting via Groq Qwen.
   - Instant native injection directly into your active cursor via Windows `keybd_event` (`Ctrl+V`).

2. **The Edit Layer**:
   - Highlight any text in any Windows app and trigger your hotkey.
   - Speak your transformation instruction (e.g., *"Make this professional"*, *"Translate to Marathi"*, *"Convert to bullet points"*).
   - In-place replacement overwriting the highlighted text.

3. **The Obsidian Pill Dock**:
   - Ultra-minimalist 36px floating capsule hovering above the Windows taskbar.
   - Non-stealing Windows focus (`focusable: false`, `SW_SHOWNOACTIVATE`).
   - 5 dynamic morphing states with 60 FPS harmonic audio waveform physics.

4. **Personal Dictionary**:
   - User-scoped custom vocabulary synchronized in real time via Supabase.
   - Active terms are injected directly into the LLM polishing prompt with in-memory TTL caching.

5. **Companion Dashboard & Settings**:
   - Real-time history with 1-click copy.
   - Productivity analytics (words spoken, time saved, typing WPM).
   - Interactive custom hotkey recorder (single key or multi-key combinations).
   - Live 60 FPS microphone diagnostic energy meter.

---

## Architecture

```
cuboidal/
├── desktop/           # Electron + React + Tailwind + Vite desktop client
│   ├── electron/      # Main process (multi-window, globalShortcut, tray)
│   └── src/           # React views (App.tsx dock, Dashboard.tsx, AuthView.tsx)
├── engine/            # FastAPI core Python backend
│   ├── auth/          # Supabase JWT verification & TTL caching
│   ├── db/            # Supabase logging & custom vocabulary caching
│   ├── llm/           # Groq Qwen speech polishing & transformations
│   ├── native/        # Win32 ctypes keybd_event & selection capture
│   ├── security/      # Sliding-window rate limiter & payload guards
│   └── speech/        # Sarvam AI Saaras:v4 & Mayura:v1 models
├── assets/            # Design assets & banners
├── Dockerfile         # Multi-stage production container for Railway / Cloud
├── railway.json       # Railway deployment manifest
└── run_dev.py         # Unified one-command dev launcher
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Python 3.10+
- Node.js 18+
- Windows 10 or 11

### 2. Environment Setup
Copy the example environment file and add your API keys:
```bash
cp engine/.env.example engine/.env
```
Fill in:
- `SARVAM_API_KEY`
- `GROQ_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `POSTHOG_KEY`
- `SENTRY_DSN`

### 3. Install Dependencies
```bash
# Install Python backend dependencies
cd engine
pip install -r requirements.txt

# Install Desktop client dependencies
cd ../desktop
npm install
```

### 4. Launch Development Environment
From the root `cuboidal` directory:
```bash
python run_dev.py
```

This launches the FastAPI engine on `http://127.0.0.1:8420`, the Vite dev server on `http://localhost:5173`, and the Electron multi-window shell.

---

## License

Proprietary © Cuboidal. All rights reserved.
