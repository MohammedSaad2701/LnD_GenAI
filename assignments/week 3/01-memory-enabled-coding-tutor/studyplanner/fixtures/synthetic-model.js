export const preferredLanguageQuestion = "Which language do I prefer?";
export const explainClosures = "Explain closures with a small example.";
export const simplifyExample = "Can you simplify the previous example?";
export const closureExample = "A makeCounter function returns an inner function that remembers count.";

export function createSyntheticModel() {
  const calls = [];
  return {
    calls,
    async invoke(messages) {
      calls.push(structuredClone(messages));
      const current = messages.at(-1).content;
      const history = messages.slice(1, -1);
      if (current === "Simulate provider failure") throw new Error("Synthetic provider failure");
      if (current === "Simulate empty response") return { text: "  " };

      if (current === preferredLanguageQuestion) {
        const preference = history.findLast(message =>
          message.role === "user" && message.content.startsWith("My preferred language is "));
        return { text: preference?.content ?? "You have not told me your preferred language." };
      }
      if (current === explainClosures) return { text: closureExample };
      if (current === simplifyExample) {
        const previous = history.findLast(message => message.role === "assistant");
        return { text: previous?.content === closureExample
          ? "The inner function remembers count."
          : "Please share the example you want simplified." };
      }
      return { text: "Got it." };
    },
  };
}
