# LangGraph Comparison Battle - Backend

A high-performance backend comparison engine built with **Node.js**, **Express**, and **LangGraphJS** to evaluate, stream, and benchmark different LLM models (Gemini, Mistral, Cohere).

## 🌟 Features

- **Multi-Model Support**: Seamlessly integrated with Google Gemini, Mistral AI, and Cohere.
- **LangGraph Orchestration**: Uses stateful graphs to manage complex AI workflows and interactions.
- **Real-Time Streaming**: Server-Sent Events (SSE) support for unauthenticated AI streaming and real-time model comparisons.
- **Authentication System**: Secure JWT-based authentication with Perplexity-style login/register flow, rate limiting, and password hashing (bcrypt).
- **Guest Mode Support**: Unauthenticated access capabilities for guest users.
- **Modular Architecture**: Clean separation of concerns with dedicated config, controllers, routes, and services.

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB (Mongoose)
- **AI Orchestration**: LangChain & LangGraphJS
- **Language**: TypeScript
- **Security**: Helmet, Express Rate Limit, CORS, JSON Web Tokens
- **Tooling**: tsx (for development), Zod (validation)

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB Instance

### Installation

1. Clone the repository and navigate to the backend directory:
   ```bash
   cd langraph-comparison/Backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   # Add your API keys (Gemini, Mistral, Cohere), MongoDB URI, and JWT Secret to the .env file
   ```

### Running the Project

- **Development Mode**:
  ```bash
  npm run dev
  ```

## 📁 Project Structure

```text
src/
├── config/        # Environment and Database configuration
├── controllers/   # Request handlers and business logic mapping
├── middleware/    # Auth, error handling, and rate limiting middlewares
├── models/        # Mongoose database schemas
├── routes/        # Express API routes
├── services/      # External API, AI Logic (LangGraph), Auth Logic
└── utils/         # Helper functions
server.ts          # Application entry point
app.ts             # Express Application setup
```

## 📄 License

This project is licensed under the ISC License.
