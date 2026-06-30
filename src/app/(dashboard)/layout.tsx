import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { agentRepository } from "@/repositories/agent.repository";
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

  const agents = await agentRepository.listSidebar(user.id);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar agents={agents} />
      <main className="flex-1 flex flex-col overflow-hidden">{children}</main>
    </div>
  );
}
