<h1 align="center">⚔️ VersusAI: Backend</h1>

<p align="center">
  <strong>An AI "battle" engine: two LLMs answer the same prompt, a third LLM judges them, and everything streams live to the client.</strong><br/>
  Built with Express, LangChain and LangGraph.
</p>

<p align="center">
  <a href="https://versus-ai-chi.vercel.app/"><img src="https://img.shields.io/badge/Live%20Demo-versus--ai--chi.vercel.app-black?style=for-the-badge&logo=vercel" alt="Live demo" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/LangChain-1C3C3C?logo=langchain&logoColor=white" alt="LangChain" />
  <img src="https://img.shields.io/badge/LangGraph-1C3C3C" alt="LangGraph" />
  <img src="https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white" alt="MongoDB" />
</p>

---

🌐 **Frontend:** [ai-battle-front](https://github.com/harry0x/ai-battle-front)

## 🧠 How the battle works

A small **LangGraph** state graph runs for every prompt:

```
        START
          │
          ▼
   ┌─────────────┐   runs both models in parallel
   │  solution   │   • Solution 1: Mistral (mistral-large)
   └─────────────┘   • Solution 2: Cohere (command-a)
          │
          ▼
   ┌─────────────┐   Gemini reads both answers and returns
   │    judge    │   structured output (Zod schema):
   └─────────────┘   score /10 + reasoning for each solution
          │
          ▼
         END
```

The result is streamed to the client with **Server-Sent Events**:

| Event | Meaning |
|---|---|
| `user_message` | Your saved message |
| `mistral_chunk` | Next piece of Solution 1 |
| `cohere_chunk` | Next piece of Solution 2 |
| `judge_result` | Scores and reasoning |
| `done` | Final saved assistant message |
| `error` | Something went wrong |

## ✨ Features

- **3 AI providers**: Mistral and Cohere compete, Google Gemini judges
- **Structured judging** with Zod, so scores are always valid numbers (0 to 10)
- **Live streaming** (SSE) for both logged-in users and guests
- **Chat history** saved in MongoDB (chats, messages, scores)
- **Auth**: register, login, logout, `me`, with **access + refresh tokens** (refresh token stored per session)
- **Security**: Helmet, CORS allow-list, bcrypt, Zod request validation and API rate limiting
- Clean layers: routes → controllers → services, with a central error handler

## 📡 API Endpoints

Base URL: `/api`

| Method | Endpoint | Auth | What it does |
|---|---|---|---|
| `POST` | `/auth/register` | – | Create an account |
| `POST` | `/auth/login` | – | Login |
| `POST` | `/auth/refresh` | Refresh token | Get a new access token |
| `POST` | `/auth/logout` | User | Logout |
| `GET` | `/auth/me` | User | Current user |
| `POST` | `/chats/guest/stream` | – | Guest battle (streamed, not saved) |
| `GET` | `/chats` | User | List chats |
| `POST` | `/chats` | User | Create a chat |
| `GET` | `/chats/:chatId` | User | Get a chat |
| `PATCH` | `/chats/:chatId` | User | Rename a chat |
| `DELETE` | `/chats/:chatId` | User | Delete a chat |
| `GET` | `/chats/:chatId/messages` | User | Chat messages |
| `POST` | `/chats/:chatId/messages` | User | Send a prompt and stream the battle |
| `GET` | `/health` | – | Health check |

## 🛠 Tech Stack

| Part | Used |
|---|---|
| Runtime | Node.js + TypeScript (`tsx`) |
| Framework | Express 5 |
| AI | LangChain, LangGraph, `@langchain/mistralai`, `@langchain/cohere`, `@langchain/google` |
| Database | MongoDB + Mongoose (User, Session, Chat, Message) |
| Auth | JWT (access + refresh), bcrypt, cookies |
| Validation | Zod |
| Security | Helmet, express-rate-limit, CORS |

## 📁 Project Structure

```
server.ts                 # Starts the server
src/
├── app.ts                # Express app, middlewares, routes
├── config/               # Env (Zod-validated), DB, config
├── routes/               # auth, chat
├── controllers/          # Request handlers + SSE streaming
├── services/
│   ├── graph.ai.service.ts   # LangGraph: solution → judge
│   ├── models.service.ts     # Mistral, Cohere, Gemini clients
│   ├── chat.service.ts
│   ├── auth.service.ts
│   └── token.service.ts
├── middleware/           # auth, validation, rate limit, errors
├── models/               # Mongoose models
└── utils/                # API response + async helpers
```

## 🚀 Run Locally

**Requirements:** Node.js 18+, MongoDB and API keys for Google (Gemini), Mistral and Cohere.

```bash
git clone https://github.com/harry0x/ai-battle-backend.git
cd ai-battle-backend
npm install
cp .env.example .env      # fill in the values below
npm run dev               # http://localhost:5001
```

### Environment variables

| Variable | What it is |
|---|---|
| `PORT`, `NODE_ENV` | Server settings (default port `5001`) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Token secrets |
| `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY` | Token lifetimes |
| `BCRYPT_ROUNDS` | Password hashing cost |
| `CLIENT_ORIGIN` | Frontend URL for CORS |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS` | Rate limit settings (default 100 requests / 15 min) |
| `GOOGLE_API_KEY`, `MISTRAL_API_KEY`, `COHERE_API_KEY` | AI provider keys |

## 👤 Author

**Hari Krishan** ([@harry0x](https://github.com/harry0x)), Full-Stack Developer

## 📄 License

ISC
