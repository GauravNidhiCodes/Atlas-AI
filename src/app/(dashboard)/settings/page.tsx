"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function SettingsPage() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  };

  return (
    <>
      <Header title="Settings" description="Manage your account and preferences" />
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="max-w-2xl space-y-6">
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Your account information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="settings-name">Name</Label>
                <Input id="settings-name" placeholder="Your name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="settings-email">Email</Label>
                <Input id="settings-email" type="email" placeholder="you@company.com" />
              </div>
              <Button size="sm">Save changes</Button>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle>API keys</CardTitle>
              <CardDescription>
                Configure provider API keys for your agents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="openai-key">OpenAI API key</Label>
                <Input
                  id="openai-key"
                  type="password"
                  placeholder="sk-..."
                />
                <p className="text-xs text-muted-foreground">
                  Set OPENAI_API_KEY in your environment for server-side usage.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Customize the interface</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Theme</p>
                  <p className="text-xs text-muted-foreground">Dark mode is enabled</p>
                </div>
                <Button variant="outline" size="sm" disabled>
                  Dark
                </Button>
              </div>
            </CardContent>
          </Card>

          <Separator />

          <Card className="border-border/60 border-destructive/20">
            <CardHeader>
              <CardTitle>Session</CardTitle>
              <CardDescription>Sign out of your account</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
