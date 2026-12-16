import { llm } from "./04-LangChain.js";
import { createTutorApp } from "./tutor-app.js";

const port = Number(process.env.PORT ?? 8084);
createTutorApp(llm).listen(port, "127.0.0.1", () => {
  console.log(`Coding tutor listening at http://127.0.0.1:${port}`);
});
