import { Schema } from "mongoose";

const conversationSchema = new Schema({
  _id: { type: String, required: true },
  title: { type: String, required: true },
}, { timestamps: true, bufferCommands: false });

conversationSchema.index({ updatedAt: -1, _id: 1 });

const messageSchema = new Schema({
  conversationId: { type: String, ref: "Conversation", required: true },
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
}, { timestamps: true, bufferCommands: false });

messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export function getModels(connection) {
  return {
    Conversation: connection.models.Conversation ?? connection.model("Conversation", conversationSchema),
    Message: connection.models.Message ?? connection.model("Message", messageSchema),
  };
}
