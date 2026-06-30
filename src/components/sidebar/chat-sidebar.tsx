"use client";

import { useState } from "react";
import {
  Bot,
  PanelLeftClose,
  PanelLeft,
  Pin,
  PinOff,
  MoreHorizontal,
  Pencil,
  Trash2,
  Download,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/constants";
import type { ChatAgent, ConversationSummary } from "@/lib/chat/types";

interface ChatSidebarProps {
  agent: ChatAgent;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isLoading: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onPinConversation: (id: string, pinned: boolean) => void;
  onDeleteConversation: (id: string) => void;
  onExportConversation: (id: string) => void;
}

export function ChatSidebar({
  agent,
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  isLoading,
  isOpen,
  onToggle,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onPinConversation,
  onDeleteConversation,
  onExportConversation,
}: ChatSidebarProps) {
  const pinned = conversations.filter((c) => c.pinnedAt);
  const unpinned = conversations.filter((c) => !c.pinnedAt);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={onToggle}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(100vw,18rem)] flex-col border-r border-border bg-card transition-transform duration-200 ease-out",
          "lg:static lg:z-auto lg:w-72 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
        aria-label="Conversation history"
      >
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
              style={{ backgroundColor: `${agent.color}20` }}
            >
              <Bot className="h-4 w-4" style={{ color: agent.color }} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{agent.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {agent.model}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 lg:hidden"
            onClick={onToggle}
            aria-label="Close sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-2 p-3">
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={onNewChat}
            aria-label="New chat"
          >
            <span className="text-lg leading-none" aria-hidden>
              +
            </span>
            New Chat
          </Button>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              className="pl-8 h-9"
              aria-label="Search conversations"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {isLoading ? (
            <div className="space-y-2 px-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-muted-foreground">
              {searchQuery ? "No matching conversations" : "No conversations yet"}
            </p>
          ) : (
            <>
              {pinned.length > 0 && (
                <ConversationSection
                  label="Pinned"
                  conversations={pinned}
                  activeConversationId={activeConversationId}
                  onSelect={onSelectConversation}
                  onRename={onRenameConversation}
                  onPin={onPinConversation}
                  onDelete={onDeleteConversation}
                  onExport={onExportConversation}
                />
              )}
              <ConversationSection
                label={pinned.length > 0 ? "Recent" : "History"}
                conversations={unpinned}
                activeConversationId={activeConversationId}
                onSelect={onSelectConversation}
                onRename={onRenameConversation}
                onPin={onPinConversation}
                onDelete={onDeleteConversation}
                onExport={onExportConversation}
              />
            </>
          )}
        </div>
      </aside>

      {!isOpen && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute left-3 top-14 z-10 lg:hidden"
          onClick={onToggle}
          aria-label="Open sidebar"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
      )}
    </>
  );
}

function ConversationSection({
  label,
  conversations,
  activeConversationId,
  onSelect,
  onRename,
  onPin,
  onDelete,
  onExport,
}: {
  label: string;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
  onExport: (id: string) => void;
}) {
  return (
    <div className="mb-3">
      <p className="px-2 py-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <ul className="space-y-0.5" role="listbox" aria-label={`${label} conversations`}>
        {conversations.map((conversation) => (
          <ConversationListItem
            key={conversation.id}
            conversation={conversation}
            isActive={activeConversationId === conversation.id}
            onSelect={() => onSelect(conversation.id)}
            onRename={onRename}
            onPin={onPin}
            onDelete={onDelete}
            onExport={onExport}
          />
        ))}
      </ul>
    </div>
  );
}

function ConversationListItem({
  conversation,
  isActive,
  onSelect,
  onRename,
  onPin,
  onDelete,
  onExport,
}: {
  conversation: ConversationSummary;
  isActive: boolean;
  onSelect: () => void;
  onRename: (id: string, title: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
  onExport: (id: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [title, setTitle] = useState(conversation.title);
  const isPinned = Boolean(conversation.pinnedAt);

  const saveRename = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== conversation.title) {
      onRename(conversation.id, trimmed);
    } else {
      setTitle(conversation.title);
    }
    setIsRenaming(false);
  };

  return (
    <li className="relative">
      {isRenaming ? (
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveRename}
          onKeyDown={(e) => {
            if (e.key === "Enter") saveRename();
            if (e.key === "Escape") {
              setTitle(conversation.title);
              setIsRenaming(false);
            }
          }}
          className="h-9 text-sm"
          autoFocus
          aria-label="Rename conversation"
        />
      ) : (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            role="option"
            aria-selected={isActive}
            onClick={onSelect}
            className={cn(
              "min-w-0 flex-1 rounded-md px-2 py-2 text-left text-sm transition-colors",
              isActive
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-1.5">
              {isPinned && (
                <Pin className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className="line-clamp-1">{conversation.title}</span>
            </span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">
              {formatRelativeTime(new Date(conversation.updatedAt))}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Conversation options"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      )}

      {menuOpen && !isRenaming && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setMenuOpen(false)}
            aria-hidden
          />
          <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-md border border-border bg-popover py-1 shadow-md">
            <MenuButton
              icon={Pencil}
              label="Rename"
              onClick={() => {
                setMenuOpen(false);
                setIsRenaming(true);
              }}
            />
            <MenuButton
              icon={isPinned ? PinOff : Pin}
              label={isPinned ? "Unpin" : "Pin"}
              onClick={() => {
                onPin(conversation.id, !isPinned);
                setMenuOpen(false);
              }}
            />
            <MenuButton
              icon={Download}
              label="Export Markdown"
              onClick={() => {
                onExport(conversation.id);
                setMenuOpen(false);
              }}
            />
            <MenuButton
              icon={Trash2}
              label="Delete"
              destructive
              onClick={() => {
                onDelete(conversation.id);
                setMenuOpen(false);
              }}
            />
          </div>
        </>
      )}
    </li>
  );
}

function MenuButton({
  icon: Icon,
  label,
  onClick,
  destructive,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/50",
        destructive && "text-destructive"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
