"use client";

import { motion } from "framer-motion";
import { Pin, Search, Brain, FileText, Clock } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatRelativeTime } from "@/lib/constants";

interface MemoryItem {
  id: string;
  content: string;
  type: string;
  isPinned: boolean;
  tags: string[];
  createdAt: Date;
}

interface MemoryCardProps {
  memory: MemoryItem;
  delay?: number;
}

export function MemoryCard({ memory, delay = 0 }: MemoryCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.2 }}
    >
      <Card className="border-border/60 hover:border-border transition-colors">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-relaxed flex-1">{memory.content}</p>
            {memory.isPinned && (
              <Pin className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
            )}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <Badge variant="outline" className="text-[10px]">
              {memory.type.replace("_", " ").toLowerCase()}
            </Badge>
            {memory.tags.map((tag) => (
              <Badge key={tag} variant="default" className="text-[10px]">
                {tag}
              </Badge>
            ))}
            <span className="text-xs text-muted-foreground ml-auto">
              {formatRelativeTime(new Date(memory.createdAt))}
            </span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

interface MemorySearchProps {
  value: string;
  onChange: (value: string) => void;
}

export function MemorySearch({ value, onChange }: MemorySearchProps) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search memories..."
        className="pl-9"
      />
    </div>
  );
}

interface MemoryStatsProps {
  total: number;
  pinned: number;
  longTerm: number;
  knowledge: number;
}

export function MemoryStats({ total, pinned, longTerm, knowledge }: MemoryStatsProps) {
  const stats = [
    { label: "Total", value: total, icon: Brain },
    { label: "Pinned", value: pinned, icon: Pin },
    { label: "Long-term", value: longTerm, icon: Clock },
    { label: "Knowledge", value: knowledge, icon: FileText },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat) => (
        <Card key={stat.label} className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <stat.icon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{stat.label}</span>
            </div>
            <p className="text-xl font-semibold mt-1">{stat.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

interface KnowledgeGraphPlaceholderProps {
  className?: string;
}

export function KnowledgeGraphPlaceholder({ className }: KnowledgeGraphPlaceholderProps) {
  const nodes = [
    { x: 50, y: 30, label: "Core context" },
    { x: 20, y: 60, label: "Preferences" },
    { x: 80, y: 55, label: "Projects" },
    { x: 35, y: 80, label: "Contacts" },
    { x: 65, y: 75, label: "Documents" },
  ];

  return (
    <Card className={cn("border-border/60", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Knowledge graph</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative h-48 rounded-md border border-dashed border-border bg-muted/20">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
            {nodes.map((node, i) =>
              nodes.slice(i + 1).map((other, j) => (
                <line
                  key={`${i}-${j}`}
                  x1={node.x}
                  y1={node.y}
                  x2={other.x}
                  y2={other.y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={0.5}
                />
              ))
            )}
            {nodes.map((node, i) => (
              <g key={i}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={3}
                  fill="currentColor"
                  fillOpacity={0.3}
                />
                <text
                  x={node.x}
                  y={node.y + 8}
                  textAnchor="middle"
                  fontSize={3}
                  fill="currentColor"
                  fillOpacity={0.5}
                >
                  {node.label}
                </text>
              </g>
            ))}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-xs text-muted-foreground">
              Connect knowledge files to build the graph
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface MemoryTimelineProps {
  items: Array<{ id: string; content: string; createdAt: Date; type: string }>;
}

export function MemoryTimeline({ items }: MemoryTimelineProps) {
  return (
    <div className="relative pl-6">
      <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />
      <div className="space-y-4">
        {items.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="relative"
          >
            <div className="absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-border bg-background" />
            <div>
              <p className="text-xs text-muted-foreground">
                {formatRelativeTime(new Date(item.createdAt))}
              </p>
              <p className="text-sm mt-0.5">{item.content}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
