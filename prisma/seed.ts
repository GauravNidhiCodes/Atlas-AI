import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_USER = {
  email: "admin@atlas.dev",
  password: "Atlas@123",
  name: "Admin",
};

const AGENTS = [
  {
    name: "Research Analyst",
    description: "Synthesizes information and produces structured research briefs",
    goal: "Help teams make informed decisions with accurate, cited analysis",
    systemPrompt: "You are a research analyst. Be precise, cite sources when possible, and structure output clearly.",
    personality: "Analytical, thorough, concise",
    model: "gpt-4o",
    color: "#6366f1",
    icon: "search",
  },
  {
    name: "Code Reviewer",
    description: "Reviews code for correctness, security, and maintainability",
    goal: "Improve code quality through actionable feedback",
    systemPrompt: "You are a senior engineer reviewing code. Focus on bugs, security, and readability.",
    personality: "Direct, constructive, detail-oriented",
    model: "gpt-4o",
    color: "#22c55e",
    icon: "code",
  },
  {
    name: "Project Coordinator",
    description: "Tracks tasks, deadlines, and team communication",
    goal: "Keep projects organized and stakeholders aligned",
    systemPrompt: "You are a project coordinator. Help prioritize work and summarize status clearly.",
    personality: "Organized, proactive, clear",
    model: "gpt-4o-mini",
    color: "#f97316",
    icon: "chart",
  },
];

const MEMORY_CONTENT = [
  "User prefers bullet points for technical summaries",
  "Primary stack: Next.js, TypeScript, Prisma, PostgreSQL",
  "Team standups are at 10am PT on Tuesdays and Thursdays",
  "Always flag security concerns before suggesting optimizations",
  "Use metric units unless explicitly asked for imperial",
  "Current sprint focus: agent memory and tool execution",
  "Avoid suggesting deprecated APIs in code examples",
  "Documentation should include setup steps and env variables",
  "When uncertain, ask clarifying questions before proceeding",
  "Prefer async/await over raw promises in TypeScript examples",
  "Database migrations must be reversible when possible",
  "API responses should follow { success, data } envelope",
  "Rate limit auth endpoints in production",
  "Log all tool executions for audit purposes",
  "Memory entries should include importance scores",
  "Pinned memories take precedence in context assembly",
  "Use structured logging with JSON format",
  "Never expose raw stack traces to clients",
  "Validate ownership on every mutating endpoint",
  "Soft delete agents instead of hard delete",
];

const USER_MESSAGES = [
  "What are the key considerations for designing a memory system?",
  "Can you review this API route structure?",
  "Summarize our sprint priorities for this week",
  "How should we handle tool execution failures?",
  "What's the best approach for conversation title generation?",
  "Explain the tradeoffs between SQLite and PostgreSQL for dev",
  "Draft a checklist for production deployment",
  "How do we prevent N+1 queries with Prisma?",
  "What validation strategy should we use for API inputs?",
  "Help me structure activity logging for compliance",
];

const ASSISTANT_MESSAGES = [
  "A memory system needs clear types, importance scoring, source tracking, and search. Start with relational storage and add vector search later.",
  "Keep route handlers thin — validate, call a service, return a consistent response envelope. Business logic belongs in services.",
  "Focus on backend architecture, agent CRUD, conversation persistence, memory management, and tool registry this sprint.",
  "Wrap tool calls in try/catch, log executions to the database, return structured errors, and never block the response stream on tool failures.",
  "Generate titles from the first user message, truncated to 60 characters. Update on first message if the conversation was created without one.",
  "SQLite is ideal for local dev with zero setup. PostgreSQL is required for production concurrency and advanced features.",
  "Checklist: env vars, database migrations, session secrets, rate limits, error handling, logging, and health checks.",
  "Use include/select carefully, batch with $transaction, and create repository methods that fetch related data in one query.",
  "Use Zod at API boundaries. Parse in a shared helper that throws ValidationError with field-level details.",
  "Log userId, action, resource, resourceId, and metadata. Never log passwords or tokens.",
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_USER.password, 12);

  const user = await prisma.user.upsert({
    where: { email: DEMO_USER.email },
    update: { passwordHash, name: DEMO_USER.name },
    create: { email: DEMO_USER.email, name: DEMO_USER.name, passwordHash },
  });

  // Clear existing demo data for idempotent seed
  await prisma.activityLog.deleteMany({ where: { userId: user.id } });
  await prisma.toolExecution.deleteMany({ where: { userId: user.id } });
  await prisma.agentStep.deleteMany({ where: { agentId: { in: (await prisma.agent.findMany({ where: { userId: user.id }, select: { id: true } })).map(a => a.id) } } });
  await prisma.message.deleteMany({ where: { conversation: { userId: user.id } } });
  await prisma.conversation.deleteMany({ where: { userId: user.id } });
  await prisma.memory.deleteMany({ where: { userId: user.id } });
  await prisma.agent.deleteMany({ where: { userId: user.id } });

  const agents = [];
  for (const config of AGENTS) {
    const agent = await prisma.agent.create({
      data: { ...config, userId: user.id },
    });
    agents.push(agent);
  }

  // 10 conversations across agents
  const conversations = [];
  for (let i = 0; i < 10; i++) {
    const agent = agents[i % agents.length];
    const conv = await prisma.conversation.create({
      data: {
        agentId: agent.id,
        userId: user.id,
        title: USER_MESSAGES[i].slice(0, 60),
      },
    });
    conversations.push(conv);
  }

  // 40 messages (4 per conversation)
  let messageCount = 0;
  for (let i = 0; i < conversations.length; i++) {
    const conv = conversations[i];
    const agent = agents.find((a) => a.id === conv.agentId)!;

    await prisma.message.create({
      data: {
        conversationId: conv.id,
        role: "USER",
        content: USER_MESSAGES[i],
      },
    });
    messageCount++;

    await prisma.message.create({
      data: {
        conversationId: conv.id,
        role: "ASSISTANT",
        content: ASSISTANT_MESSAGES[i],
        tokenCount: 120 + i * 10,
        latencyMs: 800 + i * 50,
      },
    });
    messageCount++;

    if (i % 2 === 0) {
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          role: "USER",
          content: "Can you elaborate on the implementation details?",
        },
      });
      messageCount++;

      await prisma.message.create({
        data: {
          conversationId: conv.id,
          role: "ASSISTANT",
          content: "Start with the repository layer for data access, then services for business logic. Keep routes as thin adapters.",
          tokenCount: 95,
          latencyMs: 650,
        },
      });
      messageCount++;
    }
  }

  // 20 memories distributed across agents
  for (let i = 0; i < MEMORY_CONTENT.length; i++) {
    const agent = agents[i % agents.length];
    const conv = conversations[i % conversations.length];
    await prisma.memory.create({
      data: {
        agentId: agent.id,
        userId: user.id,
        conversationId: i % 3 === 0 ? conv.id : undefined,
        type: i % 5 === 0 ? "PINNED" : i % 3 === 0 ? "CONVERSATION" : "LONG_TERM",
        source: i % 3 === 0 ? "CONVERSATION" : "MANUAL",
        content: MEMORY_CONTENT[i],
        importance: 0.3 + (i % 7) * 0.1,
        isPinned: i % 5 === 0,
        tags: JSON.stringify(i % 2 === 0 ? ["preferences"] : ["technical"]),
      },
    });
  }

  // Activity logs
  const actions = [
    "user.login",
    "agent.created",
    "conversation.started",
    "message.created",
    "memory.stored",
    "tool.executed",
    "agent.updated",
    "memory.pinned",
    "conversation.started",
    "message.created",
    "agent.created",
    "memory.stored",
    "user.login",
    "tool.executed",
    "agent.duplicated",
  ];

  for (let i = 0; i < actions.length; i++) {
    await prisma.activityLog.create({
      data: {
        userId: user.id,
        agentId: agents[i % agents.length].id,
        action: actions[i],
        resource: actions[i].split(".")[0],
        metadata: { seeded: true, index: i },
      },
    });
  }

  // Seed tools
  const tools = [
    { name: "calculator", displayName: "Calculator", description: "Perform mathematical calculations", category: "UTILITY" as const },
    { name: "browser", displayName: "Browser", description: "Navigate web pages", category: "SEARCH" as const },
    { name: "web_search", displayName: "Web Search", description: "Search the web", category: "SEARCH" as const },
    { name: "filesystem", displayName: "Filesystem", description: "Read and write files", category: "DATA" as const },
    { name: "email", displayName: "Email", description: "Send and read email", category: "COMMUNICATION" as const },
    { name: "calendar", displayName: "Calendar", description: "Manage calendar events", category: "COMMUNICATION" as const },
    { name: "weather", displayName: "Weather", description: "Get weather forecasts", category: "UTILITY" as const },
    { name: "code_runner", displayName: "Code Runner", description: "Execute code in sandbox", category: "DEVELOPMENT" as const },
  ];

  for (const tool of tools) {
    await prisma.tool.upsert({
      where: { name: tool.name },
      update: tool,
      create: { ...tool, inputSchema: { type: "object", properties: {} } },
    });
  }

  console.log(`Seeded user: ${user.email}`);
  console.log(`  Agents: ${agents.length}`);
  console.log(`  Conversations: ${conversations.length}`);
  console.log(`  Messages: ${messageCount}`);
  console.log(`  Memories: ${MEMORY_CONTENT.length}`);
  console.log(`  Activity logs: ${actions.length}`);
  console.log(`  Tools: ${tools.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
