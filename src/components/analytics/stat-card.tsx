"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils/cn";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string | number;
  change?: string;
  trend?: "up" | "down" | "neutral";
  icon?: React.ReactNode;
  delay?: number;
}

export function StatCard({ label, value, change, trend, icon, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <Card className="border-border/60">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-2xl font-semibold tracking-tight mt-1">{value}</p>
              {change && (
                <p
                  className={cn(
                    "text-xs mt-1",
                    trend === "up" && "text-emerald-400",
                    trend === "down" && "text-red-400",
                    trend === "neutral" && "text-muted-foreground"
                  )}
                >
                  {change}
                </p>
              )}
            </div>
            {icon && (
              <div className="text-muted-foreground">{icon}</div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

interface ActivityBarProps {
  data: Array<{ day: string; count: number }>;
}

export function ActivityChart({ data }: ActivityBarProps) {
  const max = Math.max(...data.map((d) => d.count), 1);

  return (
    <div className="flex items-end gap-1.5 h-32">
      {data.map((item, i) => (
        <div key={item.day} className="flex-1 flex flex-col items-center gap-1.5">
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: `${(item.count / max) * 100}%` }}
            transition={{ delay: i * 0.05, duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
            className="w-full rounded-sm bg-foreground/10 min-h-[2px]"
            style={{
              backgroundColor: item.count > 0 ? "rgba(250,250,250,0.15)" : undefined,
            }}
          />
          <span className="text-[10px] text-muted-foreground">{item.day}</span>
        </div>
      ))}
    </div>
  );
}

interface ToolUsageItemProps {
  name: string;
  count: number;
  maxCount: number;
}

export function ToolUsageBar({ name, count, maxCount }: ToolUsageItemProps) {
  const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-muted-foreground">{name}</span>
        <span>{count}</span>
      </div>
      <div className="h-1 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
          className="h-full rounded-full bg-foreground/30"
        />
      </div>
    </div>
  );
}
