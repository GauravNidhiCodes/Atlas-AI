"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Bot, ArrowRight, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/constants";

interface AgentCardProps {
  agent: {
    id: string;
    name: string;
    description: string;
    color: string;
    icon: string;
    model: string;
    updatedAt: Date;
    _count?: { conversations: number; memories: number };
  };
  delay?: number;
}

export function AgentCard({ agent, delay = 0 }: AgentCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <Link href={`/agents/${agent.id}`}>
        <Card className="border-border/60 hover:border-border transition-all duration-200 group cursor-pointer">
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-md"
                  style={{ backgroundColor: `${agent.color}20` }}
                >
                  <Bot className="h-4 w-4" style={{ color: agent.color }} />
                </div>
                <div>
                  <h3 className="text-sm font-medium group-hover:text-foreground transition-colors">
                    {agent.name}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                    {agent.description || "No description"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Badge variant="outline" className="text-[10px] font-mono">
                {agent.model}
              </Badge>
              {agent._count && (
                <>
                  <span className="text-xs text-muted-foreground">
                    {agent._count.conversations} conversations
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {agent._count.memories} memories
                  </span>
                </>
              )}
              <span className="text-xs text-muted-foreground ml-auto">
                {formatRelativeTime(new Date(agent.updatedAt))}
              </span>
            </div>
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );
}

interface AgentIconPickerProps {
  value: string;
  onChange: (icon: string) => void;
  icons: readonly string[];
}

export function AgentIconPicker({ value, onChange, icons }: AgentIconPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {icons.map((icon) => (
        <button
          key={icon}
          type="button"
          onClick={() => onChange(icon)}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-md border transition-colors",
            value === icon
              ? "border-foreground bg-secondary"
              : "border-border hover:border-muted-foreground"
          )}
        >
          <Bot className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  colors: readonly string[];
}

export function ColorPicker({ value, onChange, colors }: ColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          className={cn(
            "h-7 w-7 rounded-full transition-transform",
            value === color && "ring-2 ring-foreground ring-offset-2 ring-offset-background scale-110"
          )}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}
