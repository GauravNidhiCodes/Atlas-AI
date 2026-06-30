import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getAgent } from "@/lib/db/queries";

interface AgentLayoutProps {
  children: React.ReactNode;
  params: Promise<{ agentId: string }>;
}

export default async function AgentLayout({
  children,
  params,
}: AgentLayoutProps) {
  const user = await getSessionUser();
  if (!user) notFound();

  const { agentId } = await params;
  await getAgent(agentId, user.id);

  return <>{children}</>;
}
