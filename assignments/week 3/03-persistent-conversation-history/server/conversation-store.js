import { getModels } from "./models.js";

export function createConversationStore(connection) {
  const { Conversation, Message } = getModels(connection);

  return {
    initialize() {
      return Promise.all([Conversation.init(), Message.init()]);
    },

    readMessages(id) {
      return Message.find({ conversationId: id })
        .sort({ createdAt: 1, _id: 1 })
        .select({ _id: 0, role: 1, content: 1 })
        .lean();
    },

    exists(id) {
      return Conversation.exists({ _id: id });
    },

    async list() {
      const records = await Conversation.find()
        .sort({ updatedAt: -1, _id: 1 })
        .select({ title: 1, updatedAt: 1 })
        .lean();
      return records.map(({ _id: id, title, updatedAt }) => ({ id, title, updatedAt }));
    },

    async saveTurn(id, prompt, response) {
      const title = Array.from(prompt).slice(0, 100).join("");
      await connection.transaction(async session => {
        const { updatedAt } = await Conversation.findOneAndUpdate(
          { _id: id },
          { $setOnInsert: { title } },
          { upsert: true, new: true, session },
        ).select("updatedAt").lean();

        // Both messages share a timestamp. Their generated ObjectIds order the turn.
        await Message.insertMany([
          { conversationId: id, role: "user", content: prompt, createdAt: updatedAt, updatedAt },
          { conversationId: id, role: "assistant", content: response, createdAt: updatedAt, updatedAt },
        ], { session });
      });
    },
  };
}
