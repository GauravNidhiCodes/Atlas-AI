export function conversationToMarkdown(
  title: string,
  messages: Array<{ role: string; content: string; createdAt: string }>,
  agentName: string
): string {
  const lines = [
    `# ${title}`,
    "",
    `> Exported from Atlas · Agent: ${agentName}`,
    `> ${new Date().toISOString()}`,
    "",
    "---",
    "",
  ];

  for (const message of messages) {
    const label =
      message.role === "USER"
        ? "You"
        : message.role === "ASSISTANT"
          ? agentName
          : message.role;
    lines.push(`## ${label}`, "", message.content, "", "---", "");
  }

  return lines.join("\n").trim() + "\n";
}

export function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
