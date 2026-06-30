-- Tool calling & MCP: AgentTool, McpServer, extended Tool model

CREATE TYPE "ToolSource" AS ENUM ('BUILTIN', 'MCP');
CREATE TYPE "McpTransport" AS ENUM ('HTTP', 'SSE');
CREATE TYPE "McpServerStatus" AS ENUM ('DISCONNECTED', 'CONNECTING', 'CONNECTED', 'ERROR');

ALTER TABLE "tools" ADD COLUMN IF NOT EXISTS "icon" TEXT NOT NULL DEFAULT 'wrench';
ALTER TABLE "tools" ADD COLUMN IF NOT EXISTS "source" "ToolSource" NOT NULL DEFAULT 'BUILTIN';
ALTER TABLE "tools" ADD COLUMN IF NOT EXISTS "permissions" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "tools" ADD COLUMN IF NOT EXISTS "mcp_server_id" TEXT;

CREATE TABLE IF NOT EXISTS "agent_tools" (
  "id" TEXT NOT NULL,
  "agent_id" TEXT NOT NULL,
  "tool_id" TEXT NOT NULL,
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "agent_tools_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "mcp_servers" (
  "id" TEXT NOT NULL,
  "agent_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "url" TEXT NOT NULL,
  "transport" "McpTransport" NOT NULL DEFAULT 'HTTP',
  "auth_token" TEXT,
  "headers" JSONB,
  "status" "McpServerStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "discovered_tools" JSONB,
  "last_connected_at" TIMESTAMP(3),
  "last_error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "mcp_servers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "agent_tools_agent_id_tool_id_key" ON "agent_tools"("agent_id", "tool_id");
CREATE INDEX IF NOT EXISTS "agent_tools_agent_id_idx" ON "agent_tools"("agent_id");
CREATE INDEX IF NOT EXISTS "agent_tools_tool_id_idx" ON "agent_tools"("tool_id");
CREATE INDEX IF NOT EXISTS "mcp_servers_agent_id_idx" ON "mcp_servers"("agent_id");
CREATE INDEX IF NOT EXISTS "mcp_servers_user_id_idx" ON "mcp_servers"("user_id");
CREATE INDEX IF NOT EXISTS "mcp_servers_status_idx" ON "mcp_servers"("status");
CREATE INDEX IF NOT EXISTS "tools_source_idx" ON "tools"("source");
CREATE INDEX IF NOT EXISTS "tools_mcp_server_id_idx" ON "tools"("mcp_server_id");

ALTER TABLE "agent_tools" ADD CONSTRAINT "agent_tools_agent_id_fkey"
  FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "agent_tools" ADD CONSTRAINT "agent_tools_tool_id_fkey"
  FOREIGN KEY ("tool_id") REFERENCES "tools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mcp_servers" ADD CONSTRAINT "mcp_servers_agent_id_fkey"
  FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mcp_servers" ADD CONSTRAINT "mcp_servers_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tools" ADD CONSTRAINT "tools_mcp_server_id_fkey"
  FOREIGN KEY ("mcp_server_id") REFERENCES "mcp_servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
