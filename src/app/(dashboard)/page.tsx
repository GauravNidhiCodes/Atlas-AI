import { Bot, MessageSquare, Brain, Wrench, Clock } from "lucide-react";
import { analyticsService } from "@/services/analytics.service";
import { getSessionUser } from "@/lib/auth/session";
import { Header } from "@/components/layout/header";
import { StatCard, ActivityChart, ToolUsageBar } from "@/components/analytics/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber, formatDuration } from "@/lib/constants";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const { stats, toolUsage, dailyActivity } =
    await analyticsService.getDashboardStats(user.id);

  const maxToolCount = Math.max(...toolUsage.map((t) => t.count), 1);

  return (
    <>
      <Header
        title="Overview"
        description={`Welcome back, ${user.name.split(" ")[0]}`}
      />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total agents"
            value={stats.agentCount}
            icon={<Bot className="h-4 w-4" />}
            delay={0}
          />
          <StatCard
            label="Conversations"
            value={formatNumber(stats.conversationCount)}
            icon={<MessageSquare className="h-4 w-4" />}
            delay={0.05}
          />
          <StatCard
            label="Memory entries"
            value={formatNumber(stats.memoryCount)}
            icon={<Brain className="h-4 w-4" />}
            delay={0.1}
          />
          <StatCard
            label="Avg response time"
            value={stats.avgLatencyMs > 0 ? formatDuration(stats.avgLatencyMs) : "—"}
            icon={<Clock className="h-4 w-4" />}
            delay={0.15}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 border-border/60">
            <CardHeader>
              <CardTitle>Daily activity</CardTitle>
            </CardHeader>
            <CardContent>
              {stats.conversationCount > 0 ? (
                <ActivityChart data={dailyActivity} />
              ) : (
                <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
                  Activity will appear once you start conversations
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wrench className="h-4 w-4" />
                Tool usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              {toolUsage.length > 0 ? (
                <div className="space-y-3">
                  {toolUsage.map((tool) => (
                    <ToolUsageBar
                      key={tool.name}
                      name={tool.name}
                      count={tool.count}
                      maxCount={maxToolCount}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tool usage stats will appear after agents use tools in conversations.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
