"use client";

import { use, useState, useEffect, useMemo, useCallback } from "react";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import {
  MemoryCard,
  MemorySearch,
  MemoryStats,
  KnowledgeGraphPlaceholder,
  MemoryTimeline,
} from "@/components/memory/memory-components";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parseApiResponse } from "@/lib/api/client";

interface MemoryPageProps {
  params: Promise<{ agentId: string }>;
}

interface MemoryItem {
  id: string;
  content: string;
  type: string;
  isPinned: boolean;
  tags: string[];
  createdAt: string;
}

interface MemoryResponse {
  memories: MemoryItem[];
  stats: { total: number; pinned: number; longTerm: number; knowledge: number };
}

export default function MemoryPage({ params }: MemoryPageProps) {
  const { agentId } = use(params);
  const [search, setSearch] = useState("");
  const [newMemory, setNewMemory] = useState("");
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [stats, setStats] = useState({ total: 0, pinned: 0, longTerm: 0, knowledge: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchMemories = useCallback(async (searchQuery?: string) => {
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("search", searchQuery);
      const res = await fetch(`/api/agents/${agentId}/memory?${params}`);
      const data = await parseApiResponse<MemoryResponse>(res);
      setMemories(
        data.memories.map((m) => ({
          ...m,
          createdAt: m.createdAt,
        }))
      );
      setStats(data.stats);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load memories");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  useEffect(() => {
    const timer = setTimeout(() => fetchMemories(search || undefined), 300);
    return () => clearTimeout(timer);
  }, [search, fetchMemories]);

  const filtered = useMemo(() => memories, [memories]);
  const pinned = filtered.filter((m) => m.isPinned);
  const recent = filtered.filter((m) => !m.isPinned);

  const handleSave = async () => {
    if (!newMemory.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/agents/${agentId}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMemory, type: "LONG_TERM", source: "MANUAL" }),
      });
      await parseApiResponse(res);
      setNewMemory("");
      await fetchMemories(search || undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save memory");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Header title="Memory" description="Agent memory and knowledge" />
      <AgentTabs agentId={agentId} />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
        <MemoryStats {...stats} />

        {error && (
          <p className="text-xs text-destructive text-center">{error}</p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <MemorySearch value={search} onChange={setSearch} />

            {loading ? (
              <p className="text-sm text-muted-foreground text-center py-8">Loading memories...</p>
            ) : (
              <>
                {pinned.length > 0 && (
                  <section>
                    <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                      Pinned
                    </h2>
                    <div className="space-y-2">
                      {pinned.map((m, i) => (
                        <MemoryCard
                          key={m.id}
                          memory={{ ...m, createdAt: new Date(m.createdAt) }}
                          delay={i * 0.05}
                        />
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                    Recent memories
                  </h2>
                  <div className="space-y-2">
                    {recent.length > 0 ? (
                      recent.map((m, i) => (
                        <MemoryCard
                          key={m.id}
                          memory={{ ...m, createdAt: new Date(m.createdAt) }}
                          delay={i * 0.05}
                        />
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground py-8 text-center">
                        {search ? "No memories match your search" : "No memories yet"}
                      </p>
                    )}
                  </div>
                </section>
              </>
            )}

            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="text-sm">Add memory</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={newMemory}
                  onChange={(e) => setNewMemory(e.target.value)}
                  placeholder="Add a fact or preference for the agent to remember..."
                  rows={3}
                />
                <Button size="sm" disabled={!newMemory.trim() || saving} onClick={handleSave}>
                  {saving ? "Saving..." : "Save memory"}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <KnowledgeGraphPlaceholder />

            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="text-sm">Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                {memories.length > 0 ? (
                  <MemoryTimeline
                    items={memories.slice(0, 8).map((m) => ({
                      id: m.id,
                      content: m.content,
                      createdAt: new Date(m.createdAt),
                      type: m.type,
                    }))}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No timeline entries yet</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
