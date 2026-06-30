"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

interface AgentTabsProps {
  agentId: string;
}

const tabs = [
  { name: "Chat", href: (id: string) => `/agents/${id}` },
  { name: "Knowledge", href: (id: string) => `/agents/${id}/knowledge` },
  { name: "Memory", href: (id: string) => `/agents/${id}/memory` },
  { name: "Tools", href: (id: string) => `/agents/${id}/tools` },
  { name: "Workflows", href: (id: string) => `/agents/${id}/workflows` },
  { name: "Settings", href: (id: string) => `/agents/${id}/settings` },
  { name: "Playground", href: (id: string) => `/agents/${id}/playground` },
];

export function AgentTabs({ agentId }: AgentTabsProps) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 border-b border-border px-4 lg:px-6">
      {tabs.map((tab) => {
        const href = tab.href(agentId);
        const isActive =
          tab.name === "Chat"
            ? pathname === href
            : pathname.startsWith(href);

        return (
          <Link
            key={tab.name}
            href={href}
            className={cn(
              "relative px-3 py-2.5 text-sm transition-colors duration-150",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.name}
            {isActive && (
              <span className="absolute inset-x-3 -bottom-px h-px bg-foreground" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
