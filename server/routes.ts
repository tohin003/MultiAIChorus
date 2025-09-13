import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertMessageSchema, insertChatSchema } from "@shared/schema";
import { generateGeminiResponse } from "./services/gemini";
import { generatePerplexityResponse } from "./services/perplexity";
import { generateDeepSeekResponse } from "./services/deepseek";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get AI models
  app.get("/api/models", async (req, res) => {
    try {
      const models = await storage.getAiModels();
      res.json(models);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch AI models" });
    }
  });

  // Toggle AI model
  app.patch("/api/models/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { isEnabled } = req.body;
      
      const updatedModel = await storage.updateAiModelStatus(id, isEnabled);
      if (!updatedModel) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      res.json(updatedModel);
    } catch (error) {
      res.status(500).json({ error: "Failed to update model status" });
    }
  });

  // Create new chat
  app.post("/api/chats", async (req, res) => {
    try {
      const validatedData = insertChatSchema.parse(req.body);
      const chat = await storage.createChat(validatedData);
      res.json(chat);
    } catch (error) {
      res.status(400).json({ error: "Invalid chat data" });
    }
  });

  // Get all chats
  app.get("/api/chats", async (req, res) => {
    try {
      const chats = await storage.getChats();
      res.json(chats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch chats" });
    }
  });

  // Get messages for a chat
  app.get("/api/chats/:id/messages", async (req, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getMessagesByChatId(id);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // Send message to AI models
  app.post("/api/chats/:id/messages", async (req, res) => {
    try {
      const { id: chatId } = req.params;
      const { content } = req.body;
      
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: "Message content is required" });
      }

      // Save user message
      const userMessage = await storage.createMessage({
        chatId,
        content,
        role: "user",
        modelName: null
      });

      // Get enabled models
      const models = await storage.getAiModels();
      const enabledModels = models.filter(model => model.isEnabled);

      // Generate responses from enabled AI models
      const responses = await Promise.allSettled([
        ...enabledModels.map(async (model) => {
          let response: string;
          
          try {
            switch (model.name) {
              case "gemini":
                response = await generateGeminiResponse(content);
                break;
              case "perplexity":
                response = await generatePerplexityResponse(content);
                break;
              case "deepseek":
                response = await generateDeepSeekResponse(content);
                break;
              default:
                throw new Error(`Unknown model: ${model.name}`);
            }

            // Save AI response
            return await storage.createMessage({
              chatId,
              content: response,
              role: "assistant",
              modelName: model.name
            });
          } catch (error) {
            // Save error message
            const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
            return await storage.createMessage({
              chatId,
              content: `Error: ${errorMessage}`,
              role: "assistant",
              modelName: model.name
            });
          }
        })
      ]);

      // Get all messages for this chat
      const allMessages = await storage.getMessagesByChatId(chatId);
      
      res.json({
        userMessage,
        aiResponses: responses.map((result, index) => ({
          model: enabledModels[index].name,
          status: result.status,
          message: result.status === 'fulfilled' ? result.value : null,
          error: result.status === 'rejected' ? result.reason.message : null
        })),
        allMessages
      });
    } catch (error) {
      console.error("Error processing message:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
