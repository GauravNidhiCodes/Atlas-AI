import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { Sidebar } from "@/components/layout/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const agents = await prisma.agent.findMany({
    where: { userId: user.id, deletedAt: null },
    select: { id: true, name: true, color: true, icon: true },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar agents={agents} />
      <main className="flex-1 flex flex-col overflow-hidden">{children}</main>
    </div>
  );
}
