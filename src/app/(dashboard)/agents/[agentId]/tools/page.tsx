"use client";

import { use } from "react";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { ToolsManager } from "@/components/tools/tools-manager";

interface ToolsPageProps {
  params: Promise<{ agentId: string }>;
}

export default function ToolsPage({ params }: ToolsPageProps) {
  const { agentId } = use(params);

  return (
    <>
      <Header title="Tools" description="Built-in tools and MCP server integrations" />
      <AgentTabs agentId={agentId} />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <ToolsManager agentId={agentId} />
      </div>
    </>
  );
}
