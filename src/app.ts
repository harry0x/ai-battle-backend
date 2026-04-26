import express from "express";
import userGraph from "./services/graph.ai.service.js";

const app = express();

app.get("/", (req, res) => {
  res.send("Hello World");
});

app.post("/graph", async (req, res) => {
  await userGraph("write a factorial note in javascript");
});

export default app;
