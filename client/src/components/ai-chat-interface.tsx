import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageSquare, Send, Loader2, Bot, User, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ProjectData {
  project: {
    id: number;
    name: string;
    description: string;
    location: string;
    totalBudget: number;
    startDate: string;
    endDate: string;
  };
  tasks: Array<{
    id: number;
    name: string;
    progressPercent: number;
    estimatedCost: number;
    actualCost: number;
    startDate: string;
    endDate: string;
    status: string;
  }>;
}

interface AiChatInterfaceProps {
  projectData: ProjectData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AiChatInterface({ projectData, open, onOpenChange }: AiChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: `Hello! I'm your AI project assistant. I can help you analyze your ${projectData?.project?.name || 'project'} data, answer questions about budget, schedule, risks, and provide insights. What would you like to know?`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const chatMutation = useMutation({
    mutationFn: async (question: string) => {
      console.log('🚀 Chat mutation starting...');
      try {
        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            question,
            projectData,
            conversationHistory: messages.slice(-5), // Last 5 messages for context
          }),
        });
        
        console.log('🌐 Raw fetch response:', response);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('📦 Parsed JSON data:', data);
        return data;
      } catch (error) {
        console.error('❌ Chat mutation error:', error);
        throw error;
      }
    },
    onSuccess: (data) => {
      console.log('💬 Chat success - Raw data:', data);
      console.log('💬 Chat success - Response field:', data.response);
      console.log('💬 Chat success - Data keys:', Object.keys(data || {}));
      
      const responseContent = data?.response || data?.analysis || data?.content || `[Response received but no content field found. Keys: ${Object.keys(data || {}).join(', ')}]`;
      console.log('💬 Final response content:', responseContent);
      
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
      };
      
      console.log('💬 Adding assistant message:', assistantMessage);
      setMessages(prev => {
        const updated = [...prev, assistantMessage];
        console.log('💬 Updated messages array:', updated);
        return updated;
      });
    },
    onError: (error: Error) => {
      console.error('Chat error details:', error);
      
      // Extract meaningful error message
      let errorMessage = "I'm having trouble processing your request.";
      
      if (error?.message?.includes('timeout')) {
        errorMessage = "Your question is taking longer than expected to process. Try asking a simpler or more specific question.";
      } else if (error?.message?.includes('AI analysis timed out')) {
        errorMessage = "The AI analysis timed out. Please try asking a more specific question.";
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Chat Error",
        description: errorMessage,
        variant: "destructive",
      });
      
      // Add error message to chat
      const errorChatMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `I apologize, but I encountered an issue: ${errorMessage}

Try asking:
• "What's the project budget status?"
• "How is the schedule performance?"
• "What are the main risks?"`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorChatMessage]);
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || chatMutation.isPending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    chatMutation.mutate(input.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl h-[600px] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-600" />
            AI Project Assistant
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="flex-1 flex flex-col space-y-4 p-4">
          <div ref={scrollAreaRef} className="flex-1 overflow-y-auto pr-4">
            <div className="space-y-4">
              {messages.map((message) => {
                console.log('🎨 Rendering message:', message.id, message.content?.substring(0, 50));
                return (
                <div
                  key={message.id}
                  className={`flex items-start gap-3 ${
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                      <Bot className="h-4 w-4 text-blue-600" />
                    </div>
                  )}
                  
                  <div
                    className={`max-w-[80%] rounded-lg p-3 ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white ml-auto'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content || '[Empty message]'}</p>
                    <p className="text-xs opacity-70 mt-1">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                  
                  {message.role === 'user' && (
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                      <User className="h-4 w-4 text-white" />
                    </div>
                  )}
                </div>
              );
              })}
              
              {chatMutation.isPending && (
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <Bot className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3 flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Thinking...</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your project data, budget, schedule, risks..."
              className="flex-1"
              disabled={chatMutation.isPending}
            />
            <Button 
              type="submit" 
              size="icon"
              disabled={!input.trim() || chatMutation.isPending}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}