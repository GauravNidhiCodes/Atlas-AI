import { prisma } from "@/lib/db/prisma";
import { notFound } from "next/navigation";

export async function getAgent(agentId: string, userId: string) {
  const agent = await prisma.agent.findFirst({
    where: { id: agentId, userId, deletedAt: null },
  });
  if (!agent) notFound();
  return agent;
}
