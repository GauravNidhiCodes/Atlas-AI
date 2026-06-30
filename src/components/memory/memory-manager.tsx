"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Brain,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Search,
  Plus,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { parseApiResponse } from "@/lib/api/client";
import { formatRelativeTime } from "@/lib/constants";
import {
  MEMORY_CATEGORIES,
  MEMORY_CATEGORY_LABELS,
  type MemoryCategory,
} from "@/lib/memory/constants";

export interface MemoryRecord {
  id: string;
  content: string;
  category: MemoryCategory;
  importance: number;
  isPinned: boolean;
  accessCount: number;
  source: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string | null;
}

interface MemoryStatsData {
  total: number;
  pinned: number;
  byCategory: Record<MemoryCategory, number>;
}

interface MemoryManagerProps {
  agentId: string;
}

const CATEGORY_VARIANTS: Record<
  MemoryCategory,
  "default" | "info" | "success" | "warning" | "outline" | "error"
> = {
  PREFERENCE: "info",
  PERSONAL: "success",
  PROJECT: "warning",
  TECHNICAL: "default",
  GOAL: "outline",
  MISC: "outline",
};

function ImportanceDots({ value }: { value: number }) {
  const filled = Math.round(value * 5);
  return (
    <div className="flex items-center gap-0.5" title={`Importance: ${Math.round(value * 100)}%`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            i < filled ? "bg-amber-400" : "bg-muted"
          )}
        />
      ))}
    </div>
  );
}

export function MemoryManager({ agentId }: MemoryManagerProps) {
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [stats, setStats] = useState<MemoryStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState<MemoryCategory>("MISC");
  const [editImportance, setEditImportance] = useState(0.5);
  const [showAdd, setShowAdd] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("MISC");
  const [newImportance, setNewImportance] = useState(0.5);
  const [saving, setSaving] = useState(false);

  const fetchMemories = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "all") params.set("category", categoryFilter);

      const res = await fetch(`/api/agents/${agentId}/memory?${params}`);
      const data = await parseApiResponse<{
        memories: MemoryRecord[];
        stats: MemoryStatsData;
      }>(res);
      setMemories(data.memories);
      setStats(data.stats);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load memories");
    } finally {
      setLoading(false);
    }
  }, [agentId, search, categoryFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchMemories, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchMemories, search]);

  const handleCreate = async () => {
    if (!newContent.trim()) return;
    setSaving(true);
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/memory`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: newContent.trim(),
            category: newCategory,
            importance: newImportance,
            source: "MANUAL",
          }),
        })
      );
      setNewContent("");
      setShowAdd(false);
      await fetchMemories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create memory");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (memoryId: string) => {
    if (!editContent.trim()) return;
    setSaving(true);
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/memory/${memoryId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: editContent.trim(),
            category: editCategory,
            importance: editImportance,
          }),
        })
      );
      setEditingId(null);
      await fetchMemories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update memory");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (memory: MemoryRecord) => {
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/memory/${memory.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPinned: !memory.isPinned }),
        })
      );
      await fetchMemories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to pin memory");
    }
  };

  const handleDelete = async (memoryId: string) => {
    if (!confirm("Delete this memory permanently?")) return;
    try {
      await parseApiResponse(
        await fetch(`/api/agents/${agentId}/memory/${memoryId}`, {
          method: "DELETE",
        })
      );
      await fetchMemories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete memory");
    }
  };

  const startEdit = (memory: MemoryRecord) => {
    setEditingId(memory.id);
    setEditContent(memory.content);
    setEditCategory(memory.category);
    setEditImportance(memory.importance);
  };

  const pinned = memories.filter((m) => m.isPinned);
  const unpinned = memories.filter((m) => !m.isPinned);

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Brain className="h-4 w-4" />
                Total
              </div>
              <p className="text-xl font-semibold mt-1">{stats.total}</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Pin className="h-4 w-4" />
                Pinned
              </div>
              <p className="text-xl font-semibold mt-1">{stats.pinned}</p>
            </CardContent>
          </Card>
          {(["PREFERENCE", "TECHNICAL", "PROJECT"] as MemoryCategory[]).map((cat) => (
            <Card key={cat} className="border-border/60">
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">
                  {MEMORY_CATEGORY_LABELS[cat]}
                </div>
                <p className="text-xl font-semibold mt-1">{stats.byCategory[cat] ?? 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {error && (
        <p className="text-xs text-destructive text-center">{error}</p>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search memories..."
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-44"
          options={[
            { value: "all", label: "All categories" },
            ...MEMORY_CATEGORIES.map((cat) => ({
              value: cat,
              label: MEMORY_CATEGORY_LABELS[cat],
            })),
          ]}
        />
        <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4 mr-1" />
          Add memory
        </Button>
      </div>

      {showAdd && (
        <Card className="border-border/60">
          <CardContent className="p-4 space-y-3">
            <Textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Add a fact or preference for the agent to remember..."
              rows={3}
            />
            <div className="flex flex-wrap gap-3 items-center">
              <Select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                className="w-40"
                options={MEMORY_CATEGORIES.map((cat) => ({
                  value: cat,
                  label: MEMORY_CATEGORY_LABELS[cat],
                }))}
              />
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Importance</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={newImportance}
                  onChange={(e) => setNewImportance(parseFloat(e.target.value))}
                  className="w-24"
                />
              </div>
              <Button size="sm" disabled={!newContent.trim() || saving} onClick={handleCreate}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : memories.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-12">
          {search ? "No memories match your search" : "No memories yet — they will be learned from conversations"}
        </p>
      ) : (
        <div className="space-y-6">
          {pinned.length > 0 && (
            <section>
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                Pinned
              </h2>
              <div className="space-y-2">
                {pinned.map((m) => (
                  <MemoryRow
                    key={m.id}
                    memory={m}
                    editing={editingId === m.id}
                    editContent={editContent}
                    editCategory={editCategory}
                    editImportance={editImportance}
                    saving={saving}
                    onEditContent={setEditContent}
                    onEditCategory={setEditCategory}
                    onEditImportance={setEditImportance}
                    onStartEdit={() => startEdit(m)}
                    onCancelEdit={() => setEditingId(null)}
                    onSaveEdit={() => handleUpdate(m.id)}
                    onTogglePin={() => handleTogglePin(m)}
                    onDelete={() => handleDelete(m.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {unpinned.length > 0 && (
            <section>
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                All memories
              </h2>
              <div className="space-y-2">
                {unpinned.map((m) => (
                  <MemoryRow
                    key={m.id}
                    memory={m}
                    editing={editingId === m.id}
                    editContent={editContent}
                    editCategory={editCategory}
                    editImportance={editImportance}
                    saving={saving}
                    onEditContent={setEditContent}
                    onEditCategory={setEditCategory}
                    onEditImportance={setEditImportance}
                    onStartEdit={() => startEdit(m)}
                    onCancelEdit={() => setEditingId(null)}
                    onSaveEdit={() => handleUpdate(m.id)}
                    onTogglePin={() => handleTogglePin(m)}
                    onDelete={() => handleDelete(m.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

interface MemoryRowProps {
  memory: MemoryRecord;
  editing: boolean;
  editContent: string;
  editCategory: MemoryCategory;
  editImportance: number;
  saving: boolean;
  onEditContent: (v: string) => void;
  onEditCategory: (v: MemoryCategory) => void;
  onEditImportance: (v: number) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}

function MemoryRow({
  memory,
  editing,
  editContent,
  editCategory,
  editImportance,
  saving,
  onEditContent,
  onEditCategory,
  onEditImportance,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onTogglePin,
  onDelete,
}: MemoryRowProps) {
  if (editing) {
    return (
      <Card className="border-border/60">
        <CardContent className="p-4 space-y-3">
          <Textarea value={editContent} onChange={(e) => onEditContent(e.target.value)} rows={3} />
          <div className="flex flex-wrap gap-3 items-center">
            <Select
              value={editCategory}
              onChange={(e) => onEditCategory(e.target.value as MemoryCategory)}
              className="w-40"
              options={MEMORY_CATEGORIES.map((cat) => ({
                value: cat,
                label: MEMORY_CATEGORY_LABELS[cat],
              }))}
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={editImportance}
              onChange={(e) => onEditImportance(parseFloat(e.target.value))}
              className="w-24"
            />
            <Button size="sm" disabled={saving} onClick={onSaveEdit}>
              Save
            </Button>
            <Button size="sm" variant="outline" onClick={onCancelEdit}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/60 hover:border-border transition-colors group">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm leading-relaxed flex-1">{memory.content}</p>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onTogglePin}>
              {memory.isPinned ? (
                <PinOff className="h-3.5 w-3.5" />
              ) : (
                <Pin className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onStartEdit}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <Badge variant={CATEGORY_VARIANTS[memory.category]} className="text-[10px]">
            {MEMORY_CATEGORY_LABELS[memory.category]}
          </Badge>
          <ImportanceDots value={memory.importance} />
          {memory.isPinned && <Pin className="h-3 w-3 text-amber-400" />}
          <span className="text-xs text-muted-foreground ml-auto">
            {memory.lastAccessedAt
              ? `Used ${formatRelativeTime(new Date(memory.lastAccessedAt))}`
              : `Created ${formatRelativeTime(new Date(memory.createdAt))}`}
          </span>
          {memory.accessCount > 0 && (
            <span className="text-xs text-muted-foreground">
              · {memory.accessCount}× retrieved
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function MemoryContextBanner({
  count,
}: {
  count: number;
}) {
  if (count === 0) return null;

  return (
    <div
      className="border-b border-border/60 bg-indigo-500/5 px-4 py-2 text-xs text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <Brain className="inline h-3.5 w-3.5 mr-1.5 -mt-0.5" />
      Using {count} relevant memor{count === 1 ? "y" : "ies"} from past conversations
    </div>
  );
}
