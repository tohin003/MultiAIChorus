import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Copy, ThumbsUp, ThumbsDown, Settings, Plus, Send, Image, Upload, Mic, MoreHorizontal, Edit, HelpCircle, Zap } from "lucide-react";

interface AiModel {
  id: string;
  name: string;
  displayName: string;
  isEnabled: boolean;
  color: string;
  icon: string;
}

interface Message {
  id: string;
  chatId: string;
  content: string;
  role: "user" | "assistant";
  modelName: string | null;
  timestamp: Date;
}

interface Chat {
  id: string;
  title: string;
  userId: string | null;
  createdAt: Date;
}

export default function Home() {
  const [inputMessage, setInputMessage] = useState("");
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch AI models
  const { data: models = [], isLoading: modelsLoading } = useQuery<AiModel[]>({
    queryKey: ["/api/models"],
  });

  // Fetch chats
  const { data: chats = [] } = useQuery<Chat[]>({
    queryKey: ["/api/chats"],
  });

  // Fetch messages for current chat
  const { data: messages = [], isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ["/api/chats", currentChatId, "messages"],
    enabled: !!currentChatId,
  });

  // Create new chat mutation
  const createChatMutation = useMutation({
    mutationFn: async (title: string) => {
      const response = await apiRequest("POST", "/api/chats", {
        title,
        userId: null,
      });
      return response.json();
    },
    onSuccess: (newChat) => {
      queryClient.invalidateQueries({ queryKey: ["/api/chats"] });
      setCurrentChatId(newChat.id);
    },
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ chatId, content }: { chatId: string; content: string }) => {
      const response = await apiRequest("POST", `/api/chats/${chatId}/messages`, {
        content,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chats", currentChatId, "messages"] });
      setInputMessage("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "52px";
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send message",
        variant: "destructive",
      });
    },
  });

  // Toggle model mutation
  const toggleModelMutation = useMutation({
    mutationFn: async ({ modelId, isEnabled }: { modelId: string; isEnabled: boolean }) => {
      const response = await apiRequest("PATCH", `/api/models/${modelId}`, {
        isEnabled,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/models"] });
    },
  });

  // Auto-resize textarea
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputMessage(e.target.value);
    const textarea = e.target;
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 128) + "px";
  };

  // Handle send message
  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    if (!currentChatId) {
      // Create new chat first
      const chatTitle = inputMessage.slice(0, 50) + (inputMessage.length > 50 ? "..." : "");
      createChatMutation.mutate(chatTitle);
      return;
    }

    sendMessageMutation.mutate({
      chatId: currentChatId,
      content: inputMessage.trim(),
    });
  };

  // Handle Enter key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Create new chat
  const handleNewChat = () => {
    setCurrentChatId(null);
    setInputMessage("");
  };

  // Copy to clipboard
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Response copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  // Group messages by user/assistant pairs
  const groupedMessages = messages.reduce((groups, message) => {
    if (message.role === "user") {
      groups.push({ user: message, assistants: [] });
    } else if (groups.length > 0) {
      groups[groups.length - 1].assistants.push(message);
    }
    return groups;
  }, [] as Array<{ user: Message; assistants: Message[] }>);

  // Get enabled models
  const enabledModels = models.filter(model => model.isEnabled);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <div className="w-80 bg-card border-r border-border flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-border">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-sm">AF</span>
            </div>
            <h1 className="text-xl font-semibold text-foreground">AI Fiesta</h1>
          </div>
          
          <Button
            onClick={handleNewChat}
            className="w-full bg-secondary hover:bg-secondary/80 text-secondary-foreground"
            data-testid="button-new-chat"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Chat
          </Button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Projects</h3>
              <div className="w-5 h-5 bg-muted rounded-full flex items-center justify-center">
                <HelpCircle className="w-3 h-3 text-muted-foreground" />
              </div>
            </div>
            
            {chats.length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm text-muted-foreground mb-2">Recent Chats</h4>
                <div className="space-y-1">
                  {chats.slice(0, 5).map((chat) => (
                    <button
                      key={chat.id}
                      onClick={() => setCurrentChatId(chat.id)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        currentChatId === chat.id
                          ? "bg-accent/50 border-l-2 border-primary"
                          : "hover:bg-accent/30"
                      }`}
                      data-testid={`button-chat-${chat.id}`}
                    >
                      <p className="text-sm text-accent-foreground font-medium truncate">
                        {chat.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Section */}
        <div className="p-4 border-t border-border">
          <div className="bg-secondary rounded-lg p-4 mb-4">
            <h4 className="text-sm font-medium text-secondary-foreground mb-1">Free Plan</h4>
            <p className="text-xs text-muted-foreground mb-3">1 / 3 messages used</p>
            
            <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" data-testid="button-upgrade">
              <Zap className="w-4 h-4 mr-2" />
              Upgrade Plan
            </Button>
          </div>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:text-foreground hover:bg-accent"
            data-testid="button-settings"
          >
            <Settings className="w-5 h-5 mr-3" />
            <span className="text-sm">Settings</span>
            <div className="ml-auto w-5 h-5 bg-muted rounded flex items-center justify-center">
              <span className="text-xs text-muted-foreground">⌘</span>
            </div>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-background">
        {/* AI Models Header */}
        <div className="border-b border-border bg-card">
          <div className="flex items-center justify-between p-4">
            <div className="grid grid-cols-3 gap-6 flex-1">
              {models.map((model) => (
                <div key={model.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 ${model.color} rounded-lg flex items-center justify-center`}>
                      <span className="text-white font-bold text-sm">{model.icon}</span>
                    </div>
                    <span className="font-medium text-foreground">{model.displayName}</span>
                  </div>
                  <Switch
                    checked={model.isEnabled}
                    onCheckedChange={(checked) =>
                      toggleModelMutation.mutate({ modelId: model.id, isEnabled: checked })
                    }
                    data-testid={`switch-${model.name}`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-hidden">
          <div className="h-full grid grid-cols-3 gap-px bg-border">
            {enabledModels.map((model, index) => (
              <div key={model.id} className="bg-background flex flex-col h-full">
                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                  {groupedMessages.map((group, groupIndex) => (
                    <div key={groupIndex} className="mb-8">
                      {/* User Question */}
                      <div className="flex items-start space-x-3 mb-6">
                        <div className="w-6 h-6 bg-muted rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                          <span className="text-xs text-muted-foreground">?</span>
                        </div>
                        <div className="flex-1">
                          <p className="text-foreground" data-testid={`text-question-${groupIndex}`}>
                            {group.user.content}
                          </p>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-foreground p-1 mt-1"
                            data-testid={`button-edit-${groupIndex}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      {/* AI Response */}
                      {(() => {
                        const response = group.assistants.find(msg => msg.modelName === model.name);
                        if (!response) return null;

                        return (
                          <div className="flex items-start space-x-3 mb-6">
                            <div className={`w-6 h-6 ${model.color} rounded-full flex items-center justify-center flex-shrink-0 mt-1`}>
                              <span className="text-white text-xs font-bold">{model.icon}</span>
                            </div>
                            <div className="flex-1">
                              <div className="prose prose-invert max-w-none">
                                <p className="text-foreground" data-testid={`text-response-${model.name}-${groupIndex}`}>
                                  {response.content}
                                </p>
                              </div>

                              {/* Action Buttons */}
                              <div className="flex items-center space-x-2 mt-4">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => copyToClipboard(response.content)}
                                  className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                                  title="Copy"
                                  data-testid={`button-copy-${model.name}-${groupIndex}`}
                                >
                                  <Copy className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                                  title="Good response"
                                  data-testid={`button-thumbs-up-${model.name}-${groupIndex}`}
                                >
                                  <ThumbsUp className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                                  title="Poor response"
                                  data-testid={`button-thumbs-down-${model.name}-${groupIndex}`}
                                >
                                  <ThumbsDown className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="px-3 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
                                  data-testid={`button-feedback-${model.name}-${groupIndex}`}
                                >
                                  Share feedback
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ))}

                  {sendMessageMutation.isPending && (
                    <div className="flex items-center space-x-2 text-muted-foreground">
                      <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full"></div>
                      <span>Generating response...</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Global Input Area */}
        <div className="border-t border-border bg-card p-6">
          <div className="max-w-4xl mx-auto">
            <div className="relative">
              <div className="flex items-end space-x-4">
                <div className="flex-1 relative">
                  <Textarea
                    ref={textareaRef}
                    placeholder="Ask me anything..."
                    value={inputMessage}
                    onChange={handleTextareaChange}
                    onKeyDown={handleKeyDown}
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 pr-32 text-foreground placeholder-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring min-h-[52px] max-h-32 auto-resize"
                    rows={1}
                    disabled={sendMessageMutation.isPending}
                    data-testid="textarea-message"
                  />
                  
                  {/* Input Actions */}
                  <div className="absolute right-2 bottom-2 flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                      title="Generate Image"
                      data-testid="button-generate-image"
                    >
                      <Image className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                      title="Upload Image"
                      data-testid="button-upload-image"
                    >
                      <Upload className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                      title="Voice Input"
                      data-testid="button-voice-input"
                    >
                      <Mic className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent"
                      title="More Options"
                      data-testid="button-more-options"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                
                <Button
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim() || sendMessageMutation.isPending}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground p-3 rounded-xl"
                  data-testid="button-send"
                >
                  <Send className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
