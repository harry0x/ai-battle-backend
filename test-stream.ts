import { mistralAIModel, cohereModel, geminiModel } from "./src/services/models.service.js";
import { compiledGraph as graph } from "./src/services/graph.ai.service.js";

async function run() {
  const stream = await graph.streamEvents({ problem: "hello" }, { version: "v2" });
  for await (const event of stream) {
    if (event.event === "on_chat_model_stream") {
      const chunk = event.data.chunk;
      console.log(event.name, chunk?.content);
    }
  }
}

run();
