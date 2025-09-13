import { type User, type InsertUser, type Chat, type InsertChat, type Message, type InsertMessage, type AiModel, type InsertAiModel } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  createChat(chat: InsertChat): Promise<Chat>;
  getChats(): Promise<Chat[]>;
  getChat(id: string): Promise<Chat | undefined>;
  
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByChatId(chatId: string): Promise<Message[]>;
  
  getAiModels(): Promise<AiModel[]>;
  updateAiModelStatus(id: string, isEnabled: boolean): Promise<AiModel | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private chats: Map<string, Chat>;
  private messages: Map<string, Message>;
  private aiModels: Map<string, AiModel>;

  constructor() {
    this.users = new Map();
    this.chats = new Map();
    this.messages = new Map();
    this.aiModels = new Map();
    
    // Initialize AI models
    this.initializeAiModels();
  }

  private initializeAiModels() {
    const models: AiModel[] = [
      {
        id: randomUUID(),
        name: "gemini",
        displayName: "Gemini 2.5 Pro",
        isEnabled: true,
        color: "bg-blue-600",
        icon: "G"
      },
      {
        id: randomUUID(),
        name: "perplexity",
        displayName: "Perplexity Pro",
        isEnabled: true,
        color: "bg-purple-600",
        icon: "P"
      },
      {
        id: randomUUID(),
        name: "deepseek",
        displayName: "DeepSeek R1",
        isEnabled: true,
        color: "bg-teal-600",
        icon: "D"
      }
    ];

    models.forEach(model => this.aiModels.set(model.id, model));
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createChat(insertChat: InsertChat): Promise<Chat> {
    const id = randomUUID();
    const chat: Chat = { 
      ...insertChat, 
      id,
      createdAt: new Date()
    };
    this.chats.set(id, chat);
    return chat;
  }

  async getChats(): Promise<Chat[]> {
    return Array.from(this.chats.values()).sort((a, b) => 
      new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime()
    );
  }

  async getChat(id: string): Promise<Chat | undefined> {
    return this.chats.get(id);
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = { 
      ...insertMessage, 
      id,
      timestamp: new Date()
    };
    this.messages.set(id, message);
    return message;
  }

  async getMessagesByChatId(chatId: string): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => message.chatId === chatId)
      .sort((a, b) => new Date(a.timestamp!).getTime() - new Date(b.timestamp!).getTime());
  }

  async getAiModels(): Promise<AiModel[]> {
    return Array.from(this.aiModels.values());
  }

  async updateAiModelStatus(id: string, isEnabled: boolean): Promise<AiModel | undefined> {
    const model = this.aiModels.get(id);
    if (model) {
      const updatedModel = { ...model, isEnabled };
      this.aiModels.set(id, updatedModel);
      return updatedModel;
    }
    return undefined;
  }
}

export const storage = new MemStorage();
