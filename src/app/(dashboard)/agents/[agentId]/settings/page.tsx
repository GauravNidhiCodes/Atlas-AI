"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parseApiResponse } from "@/lib/api/client";
import { Loader2, Wrench, ExternalLink } from "lucide-react";

interface AgentSettingsPageProps {
  params: Promise<{ agentId: string }>;
}

interface AgentDetail {
  id: string;
  name: string;
  description: string;
  model: string;
  temperature: number;
  systemPrompt: string;
}

export default function AgentSettingsPage({ params }: AgentSettingsPageProps) {
  const { agentId } = use(params);
  const [agent, setAgent] = useState<AgentDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/agents/${agentId}`)
      .then((r) => parseApiResponse<{ agent: AgentDetail }>(r))
      .then((d) => setAgent(d.agent))
      .finally(() => setLoading(false));
  }, [agentId]);

  return (
    <>
      <Header title="Settings" description="Agent configuration and integrations" />
      <AgentTabs agentId={agentId} />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6 max-w-2xl">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : agent ? (
          <>
            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="text-sm">Agent profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Name</span>
                  <p className="font-medium">{agent.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Model</span>
                  <p className="font-medium">{agent.model}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Temperature</span>
                  <p className="font-medium">{agent.temperature}</p>
                </div>
                {agent.description && (
                  <div>
                    <span className="text-muted-foreground">Description</span>
                    <p>{agent.description}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Wrench className="h-4 w-4" />
                  Tools & MCP
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Configure which tools this agent can use and connect MCP servers for extended capabilities.
                </p>
                <Link
                  href={`/agents/${agentId}/tools`}
                  className="inline-flex items-center justify-center gap-2 h-8 rounded-md px-3 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Manage tools
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Agent not found</p>
        )}
      </div>
    </>
  );
}
