"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { agentSchema, type CreateAgentInput } from "@/lib/validations";
import { AGENT_COLORS, AGENT_ICONS, AI_MODELS } from "@/lib/constants";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { ColorPicker } from "@/components/agents/agent-card";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export default function NewAgentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateAgentInput>({
    resolver: zodResolver(agentSchema),
    defaultValues: {
      name: "",
      description: "",
      goal: "",
      systemPrompt: "",
      personality: "",
      temperature: 0.7,
      model: "gpt-4o",
      color: "#6366f1",
      icon: "bot",
    },
  });

  const selectedColor = watch("color");

  const onSubmit = async (data: CreateAgentInput) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Failed to create agent");
        return;
      }
      router.push(`/agents/${json.data.agent.id}`);
    } catch {
      setError("Failed to create agent");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header title="New agent" description="Configure your AI agent" />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-6">
          <Card className="border-border/60">
            <CardContent className="p-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" placeholder="Research assistant" {...register("name")} />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  placeholder="Helps with research and analysis tasks"
                  {...register("description")}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="goal">Goal</Label>
                <Textarea
                  id="goal"
                  placeholder="What should this agent accomplish?"
                  rows={2}
                  {...register("goal")}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="systemPrompt">System prompt</Label>
                <Textarea
                  id="systemPrompt"
                  placeholder="You are a helpful research assistant..."
                  rows={4}
                  {...register("systemPrompt")}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="personality">Personality</Label>
                <Input
                  id="personality"
                  placeholder="Precise, analytical, concise"
                  {...register("personality")}
                />
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="model">Model</Label>
                  <Select
                    id="model"
                    options={AI_MODELS.map((m) => ({
                      value: m.id,
                      label: `${m.name}${m.disabled ? " (soon)" : ""}`,
                      disabled: m.disabled ?? false,
                    }))}
                    {...register("model")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="temperature">
                    Temperature ({watch("temperature")})
                  </Label>
                  <input
                    id="temperature"
                    type="range"
                    min={0}
                    max={2}
                    step={0.1}
                    className="w-full mt-2 accent-foreground"
                    {...register("temperature", { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <ColorPicker
                  value={selectedColor}
                  onChange={(color) => setValue("color", color)}
                  colors={AGENT_COLORS}
                />
              </div>
            </CardContent>
          </Card>

          {error && (
            <p className="text-xs text-destructive text-center">{error}</p>
          )}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create agent"}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
