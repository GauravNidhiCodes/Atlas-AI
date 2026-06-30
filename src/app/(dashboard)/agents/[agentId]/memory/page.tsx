"use client";

import { use } from "react";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { MemoryManager } from "@/components/memory/memory-manager";

interface MemoryPageProps {
  params: Promise<{ agentId: string }>;
}

export default function MemoryPage({ params }: MemoryPageProps) {
  const { agentId } = use(params);

  return (
    <>
      <Header
        title="Memory"
        description="Long-term facts learned about you across conversations"
      />
      <AgentTabs agentId={agentId} />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <MemoryManager agentId={agentId} />
      </div>
    </>
  );
}
