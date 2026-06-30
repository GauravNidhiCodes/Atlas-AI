import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { KnowledgeManager } from "@/components/knowledge/knowledge-manager";

interface KnowledgePageProps {
  params: Promise<{ agentId: string }>;
}

export default async function KnowledgePage({ params }: KnowledgePageProps) {
  const { agentId } = await params;

  return (
    <>
      <Header
        title="Knowledge Base"
        description="Upload documents for RAG-powered answers with source citations"
      />
      <AgentTabs agentId={agentId} />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="mx-auto max-w-3xl">
          <KnowledgeManager agentId={agentId} />
        </div>
      </div>
    </>
  );
}
