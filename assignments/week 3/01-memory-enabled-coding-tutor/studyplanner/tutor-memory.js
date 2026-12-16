export function createTutorMemory() {
  const conversations = new Map();

  return {
    reply(id, prompt, generate) {
      let thread = conversations.get(id);
      if (!thread) {
        thread = { messages: [], tail: Promise.resolve() };
        conversations.set(id, thread);
      }

      // Serialize turns within this conversation while allowing other IDs to run.
      const turn = thread.tail.then(async () => {
        const active = conversations.get(id) === thread;
        const response = await generate(active ? thread.messages.slice() : []);
        if (conversations.get(id) === thread) {
          thread.messages.push(
            { role: "user", content: prompt },
            { role: "assistant", content: response },
          );
        }
        return response;
      });
      const tail = turn.catch(() => {});
      thread.tail = tail;
      void tail.then(() => {
        if (conversations.get(id) === thread && thread.tail === tail && !thread.messages.length) {
          conversations.delete(id);
        }
      });

      return turn;
    },

    clear(id) {
      conversations.delete(id);
    },
  };
}
