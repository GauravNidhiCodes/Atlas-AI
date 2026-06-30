import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { agentService } from "@/services/agent.service";
import { ChatPageClient } from "@/components/chat/chat-page-client";
import { MessageListSkeleton } from "@/components/messages/message-skeleton";

interface AgentChatPageProps {
  params: Promise<{ agentId: string }>;
  searchParams: Promise<{ c?: string }>;
}

function ChatLoading() {
  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4 lg:px-6">
        <div className="mx-auto max-w-3xl">
          <MessageListSkeleton />
        </div>
      </div>
    </div>
  );
}

export default async function AgentChatPage({
  params,
  searchParams,
}: AgentChatPageProps) {
  const user = await getSessionUser();
  if (!user) notFound();

  const { agentId } = await params;
  const { c: conversationId } = await searchParams;

  const agent = await agentService.getById(agentId, user.id);

  return (
    <Suspense fallback={<ChatLoading />}>
      <ChatPageClient
        agent={{
          id: agent.id,
          name: agent.name,
          description: agent.description,
          color: agent.color,
          icon: agent.icon,
          model: agent.model,
        }}
        initialConversationId={conversationId}
      />
    </Suspense>
  );
}
