import Link from "next/link";
import { Plus } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { Header } from "@/components/layout/header";
import { AgentCard } from "@/components/agents/agent-card";
import { Button } from "@/components/ui/button";

export default async function AgentsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const agents = await prisma.agent.findMany({
    where: { userId: user.id, deletedAt: null },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { conversations: true, memories: true } },
    },
  });

  return (
    <>
      <Header
        title="Agents"
        description="Manage your AI agents"
        actions={
          <Link href="/agents/new">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              New agent
            </Button>
          </Link>
        }
      />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        {agents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              No agents yet. Create your first agent to get started.
            </p>
            <Link href="/agents/new">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Create agent
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {agents.map((agent, i) => (
              <AgentCard key={agent.id} agent={agent} delay={i * 0.05} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
