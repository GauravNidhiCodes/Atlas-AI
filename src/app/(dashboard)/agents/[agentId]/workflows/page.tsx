"use client";

import { use } from "react";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { WorkflowManager } from "@/components/workflows/workflow-manager";

interface WorkflowsPageProps {
  params: Promise<{ agentId: string }>;
}

export default function WorkflowsPage({ params }: WorkflowsPageProps) {
  const { agentId } = use(params);

  return (
    <>
      <Header
        title="Workflows"
        description="Multi-agent collaboration with task decomposition and result aggregation"
      />
      <AgentTabs agentId={agentId} />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <WorkflowManager agentId={agentId} />
      </div>
    </>
  );
}
