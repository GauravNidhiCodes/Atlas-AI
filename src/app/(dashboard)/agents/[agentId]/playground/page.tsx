"use client";

import { use, useState, useCallback } from "react";
import { Play, RotateCcw } from "lucide-react";
import { Header } from "@/components/layout/header";
import { AgentTabs } from "@/components/layout/agent-tabs";
import {
  PlaygroundMetricsPanel,
  StepOutputPanel,
} from "@/components/playground/playground-metrics";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AgentLoopStep } from "@/lib/ai/agent-loop";

interface PlaygroundPageProps {
  params: Promise<{ agentId: string }>;
}

export default function PlaygroundPage({ params }: PlaygroundPageProps) {
  const { agentId } = use(params);
  const [prompt, setPrompt] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [response, setResponse] = useState("");
  const [steps, setSteps] = useState<AgentLoopStep[]>([]);
  const [metrics, setMetrics] = useState<{
    latencyMs: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    toolCalls: number;
    memoryRetrieved: number;
    executionTimeMs: number;
  } | null>(null);

  const handleRun = useCallback(async () => {
    if (!prompt.trim()) return;
    setIsRunning(true);
    setResponse("");
    setSteps([]);
    setMetrics(null);

    const start = Date.now();

    try {
      const res = await fetch(`/api/agents/${agentId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: prompt }),
      });

      if (!res.ok || !res.body) throw new Error("Failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullResponse = "";
      const collectedSteps: AgentLoopStep[] = [];
      let toolCalls = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "step_start" || event.type === "step_complete") {
              const existing = collectedSteps.findIndex(
                (s) => s.id === event.step.id
              );
              if (existing >= 0) {
                collectedSteps[existing] = event.step;
              } else {
                collectedSteps.push(event.step);
              }
              setSteps([...collectedSteps]);
            } else if (event.type === "tool_execute") {
              toolCalls++;
            } else if (event.type === "response_chunk") {
              fullResponse += event.chunk;
              setResponse(fullResponse);
            } else if (event.type === "complete" && event.result) {
              setMetrics({
                latencyMs: event.result.totalDurationMs,
                promptTokens: event.result.usage.promptTokens,
                completionTokens: event.result.usage.completionTokens,
                totalTokens: event.result.usage.totalTokens,
                toolCalls,
                memoryRetrieved: 0,
                executionTimeMs: Date.now() - start,
              });
            }
          } catch {
            // skip
          }
        }
      }

      if (!metrics) {
        setMetrics({
          latencyMs: Date.now() - start,
          promptTokens: Math.ceil(prompt.length / 4),
          completionTokens: Math.ceil(fullResponse.length / 4),
          totalTokens: Math.ceil((prompt.length + fullResponse.length) / 4),
          toolCalls,
          memoryRetrieved: 0,
          executionTimeMs: Date.now() - start,
        });
      }
    } catch {
      setResponse("Test run failed. Check your configuration.");
    } finally {
      setIsRunning(false);
    }
  }, [agentId, prompt, metrics]);

  const handleReset = () => {
    setPrompt("");
    setResponse("");
    setSteps([]);
    setMetrics(null);
  };

  return (
    <>
      <Header title="Playground" description="Test prompts and inspect execution" />
      <AgentTabs agentId={agentId} />

      <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-6">
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Test prompt</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
              <Button size="sm" onClick={handleRun} disabled={isRunning || !prompt.trim()}>
                <Play className="h-3.5 w-3.5" />
                {isRunning ? "Running..." : "Run test"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Enter a test prompt to evaluate agent behavior..."
              rows={4}
              className="font-mono text-sm"
            />
          </CardContent>
        </Card>

        {metrics && <PlaygroundMetricsPanel {...metrics} />}

        {steps.length > 0 && <StepOutputPanel steps={steps} />}

        {response && (
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-sm">Response</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{response}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
