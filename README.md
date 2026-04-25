# LangGraph Comparison Battle 🚀

A high-performance comparison engine built with **Node.js**, **Express**, and **LangGraphJS** to evaluate and benchmark different LLM models (Gemini, Mistral, Cohere).

## 🌟 Features

- **Multi-Model Support**: Integrated with Google Gemini, Mistral AI, and Cohere.
- **LangGraph Orchestration**: Uses stateful graphs to manage complex AI workflows.
- **Real-time Evaluation**: Benchmarks model performance across various tasks.
- **Modular Architecture**: Clean separation of concerns with dedicated config and service layers.

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **AI Orchestration**: LangGraphJS
- **Language**: TypeScript
- **Tooling**: tsx (for development)

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd langraph-comparison
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   # Add your API keys to the .env file
   ```

### Running the Project

- **Development Mode**:
  ```bash
  npm run dev
  ```

## 📁 Project Structure

```text
├── src
│   ├── config        # Configuration settings
│   ├── services      # External API & AI Logic
│   └── app.ts        # Express Application setup
├── server.ts         # Entry point
└── .env.example      # Environment template
```

## 📄 License

This project is licensed under the ISC License.
