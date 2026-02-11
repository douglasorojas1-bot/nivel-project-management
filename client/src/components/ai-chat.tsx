import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Send, Bot, User, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
// NEW: Dynamic Data Management
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface Message {
  id: number;
  role: 'user' | 'assistant' | 'system';
  message: string;
  projectId: number | null;
  userId: number | null;
  context: string | null;
  createdAt: Date;
}

interface AIChatProps {
  projectId?: number;
  userId?: number;
}

export function AIChat({ projectId = 1, userId = 1 }: AIChatProps) {
  // NEW: Dynamic Message Management - Replace local state with API calls
  const { data: messages = [], isLoading: messagesLoading, error: messagesError } = useQuery<Message[]>({
    queryKey: ['/api/projects', projectId, 'chat'],
    queryFn: () => fetch(`/api/projects/${projectId}/chat`).then(res => res.json()),
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: false,
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Local UI state only
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // NEW: Mutation for saving messages
  const saveMessageMutation = useMutation({
    mutationFn: async (messageData: { role: 'user' | 'assistant' | 'system'; message: string; context?: string }) => {
      const response = await fetch(`/api/projects/${projectId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...messageData,
          projectId,
          userId,
        }),
      });
      if (!response.ok) throw new Error('Failed to save message');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'chat'] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save message",
        variant: "destructive"
      });
    }
  });

  // NEW: Mutation for clearing chat history
  const clearChatMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/chat`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to clear chat');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'chat'] });
      toast({
        title: "Chat Cleared",
        description: "Chat history has been cleared"
      });
    },
    onError: (error) => {
      toast({
        title: "Error", 
        description: "Failed to clear chat",
        variant: "destructive"
      });
    }
  });

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setIsLoading(true);

    try {
      // Save user message
      await saveMessageMutation.mutateAsync({
        role: 'user',
        message: userMessage,
        context: JSON.stringify({ projectId, timestamp: new Date() })
      });

      // Call AI API for response
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          projectId,
          context: 'general_chat'
        }),
      });

      if (!response.ok) throw new Error('Failed to get AI response');
      
      const aiResponse = await response.json();

      // Save AI response
      await saveMessageMutation.mutateAsync({
        role: 'assistant', 
        message: aiResponse.message || 'Sorry, I encountered an error processing your request.',
        context: JSON.stringify({ projectId, timestamp: new Date(), aiModel: 'claude' })
      });

    } catch (error) {
      console.error('Chat error:', error);
      
      // Save error message
      await saveMessageMutation.mutateAsync({
        role: 'assistant',
        message: 'Sorry, I encountered an error. Please try again.',
        context: JSON.stringify({ projectId, error: true, timestamp: new Date() })
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearChat = () => {
    clearChatMutation.mutate();
  };

  if (messagesLoading) {
    return (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
        <span className="ml-2">Loading chat history...</span>
      </Card>
    );
  }

  return (
    <Card className="w-full h-[600px] flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-lg font-semibold">Insights Assistant</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={handleClearChat}
          disabled={clearChatMutation.isPending || messages.length === 0}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </CardHeader>
      
      <CardContent className="flex-1 p-0">
        <ScrollArea ref={scrollAreaRef} className="h-full p-4">
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Start a conversation with your insights assistant!</p>
                <p className="text-sm mt-2">Ask about your project, tasks, or any construction-related questions.</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    msg.role === 'user' ? 'bg-blue-500' : 'bg-green-500'
                  }`}>
                    {msg.role === 'user' ? (
                      <User className="h-4 w-4 text-white" />
                    ) : (
                      <Bot className="h-4 w-4 text-white" />
                    )}
                  </div>
                  <div className={`flex-1 max-w-[80%] ${
                    msg.role === 'user' ? 'text-right' : 'text-left'
                  }`}>
                    <div className={`inline-block p-3 rounded-lg ${
                      msg.role === 'user' 
                        ? 'bg-blue-500 text-white' 
                        : 'bg-muted text-foreground'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))
            )}
            
            {isLoading && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="inline-block p-3 rounded-lg bg-muted">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <p className="text-sm">Assistant is thinking...</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
      
      <CardFooter className="p-4 pt-0">
        <div className="flex w-full gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask me anything about your project..."
            disabled={isLoading}
            aria-label="Assistant chat message input"
            className="flex-1"
          />
          <Button 
            onClick={handleSend} 
            disabled={isLoading || !input.trim()}
            size="sm"
            aria-label={isLoading ? "Sending message" : "Send message"}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}