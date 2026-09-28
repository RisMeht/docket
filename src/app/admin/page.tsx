"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { BarChart3, Users, Bell, Megaphone, Power, Trash2, UserPlus, Send, Bug, CheckCircle2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AnalyticsTab } from "@/components/admin/analytics-tab";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  canvasConnected: boolean;
  canvasName: string | null;
  assignmentCount: number;
}

function UsersTab() {
  const { data, mutate } = useSWR<{ users: AdminUser[] }>("/api/admin/users", fetcher);
  const users = data?.users ?? [];
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);

  async function toggleActive(u: AdminUser) {
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    mutate();
    toast.success(`${u.name} ${u.isActive ? "deactivated" : "reactivated"}`);
  }

  async function deleteUser(u: AdminUser) {
    if (!confirm(`Permanently delete ${u.name} (${u.email})? This can't be undone.`)) return;
    await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
    mutate();
    toast.success(`Deleted ${u.name}`);
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create user");
      toast.success(`Created ${form.name}`);
      setForm({ name: "", email: "", password: "" });
      setCreateOpen(false);
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create user");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-foreground-subtle">{users.length} accounts</p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <UserPlus /> Create user
        </Button>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-foreground-subtle">
            <tr>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Email</th>
              <th className="px-4 py-2.5 font-medium">Canvas</th>
              <th className="px-4 py-2.5 font-medium">Assignments</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-border">
                <td className="px-4 py-2.5 font-medium text-foreground">{u.name}</td>
                <td className="px-4 py-2.5 text-foreground-muted">{u.email}</td>
                <td className="px-4 py-2.5 text-foreground-muted">{u.canvasConnected ? u.canvasName ?? "Connected" : "—"}</td>
                <td className="px-4 py-2.5 text-foreground-muted">{u.assignmentCount}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      u.isActive ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
                    )}
                  >
                    {u.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => toggleActive(u)}>
                      <Power /> {u.isActive ? "Deactivate" : "Reactivate"}
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteUser(u)} aria-label="Delete user">
                      <Trash2 className="text-danger" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Create user</DialogTitle>
          </DialogHeader>
          <form onSubmit={createUser} className="flex flex-col gap-4">
            <div>
              <Label className="mb-1.5 block">Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <Label className="mb-1.5 block">Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div>
              <Label className="mb-1.5 block">Password</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
            </div>
            <Button type="submit" disabled={creating} size="lg">
              {creating ? "Creating…" : "Create account"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NotificationsTab() {
  const { data: usersData } = useSWR<{ users: AdminUser[] }>("/api/admin/users", fetcher);
  const { data, mutate } = useSWR<{
    notifications: { id: string; title: string; body: string; createdAt: string; recipient: string; readCount: number; totalCount: number }[];
  }>("/api/admin/notifications", fetcher);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [recipient, setRecipient] = useState("everyone");
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, userId: recipient === "everyone" ? null : recipient }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to send");
      toast.success("Notification sent");
      setTitle("");
      setBody("");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    await fetch(`/api/admin/notifications/${id}`, { method: "DELETE" });
    mutate();
    toast.success("Deleted");
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={send} className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <p className="text-[14px] font-semibold text-foreground">Send a notification</p>
        <div>
          <Label className="mb-1.5 block">To</Label>
          <Select value={recipient} onValueChange={setRecipient}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="everyone">Everyone</SelectItem>
              {usersData?.users.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name} ({u.email})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1.5 block">Title</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
        </div>
        <div>
          <Label className="mb-1.5 block">Message</Label>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={4} maxLength={2000} />
        </div>
        <Button type="submit" disabled={sending}>
          <Send /> {sending ? "Sending…" : "Send"}
        </Button>
      </form>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-foreground-muted">Recently sent</p>
        <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
          {(data?.notifications ?? []).length === 0 && (
            <p className="py-8 text-center text-[13px] text-foreground-subtle">Nothing sent yet.</p>
          )}
          {data?.notifications.map((n) => (
            <div key={n.id} className="rounded-[var(--radius-md)] border border-border bg-surface p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{n.title}</p>
                <Button size="icon" variant="ghost" className="size-6 shrink-0" onClick={() => remove(n.id)} aria-label="Delete notification">
                  <Trash2 className="size-3.5 text-danger" />
                </Button>
              </div>
              <p className="mt-1 text-[12.5px] text-foreground-muted">{n.body}</p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-foreground-subtle">
                <span>{n.recipient}</span>
                <span>{n.readCount}/{n.totalCount} read</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AnnouncementsTab() {
  const { data, mutate } = useSWR<{ announcement: { id: string; title: string; body: string } | null }>(
    "/api/admin/announcement",
    fetcher
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pushing, setPushing] = useState(false);

  async function push(e: React.FormEvent) {
    e.preventDefault();
    setPushing(true);
    try {
      const res = await fetch("/api/admin/announcement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to push");
      toast.success("Announcement pushed — every user will see it next visit");
      setTitle("");
      setBody("");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to push");
    } finally {
      setPushing(false);
    }
  }

  async function takeDown() {
    await fetch("/api/admin/announcement", { method: "DELETE" });
    mutate();
    toast.success("Announcement taken down");
  }

  return (
    <div className="flex flex-col gap-6">
      {data?.announcement && (
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-accent/30 bg-accent-soft p-4">
          <div>
            <p className="text-[13px] font-semibold text-foreground">Currently live: {data.announcement.title}</p>
            <p className="mt-0.5 text-[12.5px] text-foreground-muted">{data.announcement.body}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={takeDown}>Take down</Button>
        </div>
      )}

      <form onSubmit={push} className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <p className="text-[14px] font-semibold text-foreground">Push a popup announcement</p>
        <p className="text-[12.5px] text-foreground-subtle">
          Shows automatically the next time each user opens Docket, once, until dismissed. Replaces any currently live announcement.
        </p>
        <div>
          <Label className="mb-1.5 block">Title</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
        </div>
        <div>
          <Label className="mb-1.5 block">Message</Label>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={4} maxLength={2000} />
        </div>
        <Button type="submit" disabled={pushing}>
          <Megaphone /> {pushing ? "Pushing…" : "Push announcement"}
        </Button>
      </form>
    </div>
  );
}

function SiteSettingsTab() {
  const { data, mutate } = useSWR<{ settings: { maintenanceMode: boolean; maintenanceMessage: string | null } }>(
    "/api/admin/site-settings",
    fetcher
  );
  const [message, setMessage] = useState(data?.settings.maintenanceMessage ?? "");

  async function toggleMaintenance(next: boolean) {
    await fetch("/api/admin/site-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maintenanceMode: next }),
    });
    mutate();
    toast.success(next ? "Maintenance mode is ON — the site is down for everyone but you" : "Maintenance mode is OFF");
  }

  async function saveMessage() {
    await fetch("/api/admin/site-settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maintenanceMessage: message || null }),
    });
    mutate();
    toast.success("Message saved");
  }

  const maintenanceOn = data?.settings.maintenanceMode ?? false;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div>
          <p className="text-[14px] font-semibold text-foreground">Maintenance mode</p>
          <p className="mt-0.5 text-[12.5px] text-foreground-subtle">
            {maintenanceOn ? "The site is currently down for everyone except you." : "The site is live for everyone."}
          </p>
        </div>
        <Switch checked={maintenanceOn} onCheckedChange={toggleMaintenance} />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <Label className="mb-1.5 block">Custom message (shown on the maintenance screen)</Label>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="We'll be right back."
          rows={3}
        />
        <Button size="sm" className="mt-3" onClick={saveMessage}>Save message</Button>
      </div>
    </div>
  );
}

interface BugReport {
  id: string;
  message: string;
  pageUrl: string | null;
  createdAt: string;
  resolvedAt: string | null;
  from: string;
}

function BugReportsTab() {
  const { data, mutate } = useSWR<{ reports: BugReport[] }>("/api/admin/bug-reports", fetcher);
  const reports = data?.reports ?? [];
  const open = reports.filter((r) => !r.resolvedAt);
  const resolved = reports.filter((r) => r.resolvedAt);

  async function toggleResolved(r: BugReport) {
    await fetch(`/api/admin/bug-reports/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolved: !r.resolvedAt }),
    });
    mutate();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/bug-reports/${id}`, { method: "DELETE" });
    mutate();
    toast.success("Deleted");
  }

  function Row({ r }: { r: BugReport }) {
    return (
      <div className="rounded-[var(--radius-md)] border border-border bg-surface p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 flex-1 whitespace-pre-wrap text-[13px] text-foreground">{r.message}</p>
          <div className="flex shrink-0 items-center gap-1">
            <Button size="icon" variant="ghost" className="size-6" onClick={() => toggleResolved(r)} aria-label={r.resolvedAt ? "Reopen" : "Mark resolved"}>
              <CheckCircle2 className={cn("size-3.5", r.resolvedAt ? "text-success" : "text-foreground-subtle")} />
            </Button>
            <Button size="icon" variant="ghost" className="size-6" onClick={() => remove(r.id)} aria-label="Delete">
              <Trash2 className="size-3.5 text-danger" />
            </Button>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-foreground-subtle">
          <span>{r.from}{r.pageUrl && ` · ${r.pageUrl}`}</span>
          <span>{new Date(r.createdAt).toLocaleString()}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-2 text-[13px] font-medium text-foreground-muted">Open ({open.length})</p>
        <div className="flex flex-col gap-2">
          {open.length === 0 && <p className="py-8 text-center text-[13px] text-foreground-subtle">Nothing open.</p>}
          {open.map((r) => <Row key={r.id} r={r} />)}
        </div>
      </div>
      {resolved.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-medium text-foreground-muted">Resolved ({resolved.length})</p>
          <div className="flex flex-col gap-2 opacity-60">
            {resolved.map((r) => <Row key={r.id} r={r} />)}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Admin</h1>
        <p className="mt-1 text-[13px] text-foreground-subtle">Full control over Docket — visible only to you.</p>
      </div>

      <Tabs defaultValue="analytics">
        <TabsList>
          <TabsTrigger value="analytics"><BarChart3 className="mr-1 size-3.5" /> Analytics</TabsTrigger>
          <TabsTrigger value="users"><Users className="mr-1 size-3.5" /> Users</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="mr-1 size-3.5" /> Notifications</TabsTrigger>
          <TabsTrigger value="announcements"><Megaphone className="mr-1 size-3.5" /> Announcements</TabsTrigger>
          <TabsTrigger value="bugs"><Bug className="mr-1 size-3.5" /> Bug Reports</TabsTrigger>
          <TabsTrigger value="site"><Power className="mr-1 size-3.5" /> Site</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="mt-5"><AnalyticsTab /></TabsContent>
        <TabsContent value="users" className="mt-5"><UsersTab /></TabsContent>
        <TabsContent value="notifications" className="mt-5"><NotificationsTab /></TabsContent>
        <TabsContent value="announcements" className="mt-5"><AnnouncementsTab /></TabsContent>
        <TabsContent value="bugs" className="mt-5"><BugReportsTab /></TabsContent>
        <TabsContent value="site" className="mt-5"><SiteSettingsTab /></TabsContent>
      </Tabs>
    </div>
  );
}
