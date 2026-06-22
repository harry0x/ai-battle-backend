import { ChatGoogle } from "@langchain/google";
import { ChatMistralAI } from "@langchain/mistralai";
import { ChatCohere } from "@langchain/cohere";
import env from "../config/env.js";

export const geminiModel = new ChatGoogle({
  //always use google low model
  model: "gemini-flash-lite-latest", // use low model here for local testing
  apiKey: env.GOOGLE_API_KEY,
});

export const mistralAIModel = new ChatMistralAI({
  model: "mistral-large-2407", // updated model name
  apiKey: env.MISTRAL_API_KEY,
});

export const cohereModel = new ChatCohere({
  model: "command-a-03-2025", // updated model name
  apiKey: env.COHERE_API_KEY,
});
