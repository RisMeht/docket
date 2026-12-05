import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import Storage from "expo-sqlite/kv-store";
import { api } from "./api";
import type { Course } from "./types";

export interface Message {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  attachments: { name: string; url: string }[];
}

export interface Thread {
  id: string;
  subject: string;
  preview: string | null;
  participants: string[];
  messages: Message[];
  workflowState: "unread" | "read" | "archived" | string;
  contextName: string | null;
  lastMessageAt: string | null;
  course: Pick<Course, "id" | "name" | "color"> | null;
}

export interface Topic {
  id: string;
  title: string;
  message: string | null;
  htmlUrl: string | null;
  authorName: string | null;
  isAnnouncement: boolean;
  postedAt: string | null;
  course: Course;
}

interface InboxData {
  threads: Thread[];
  topics: Topic[];
  loadedAt: number;
}

interface Inbox extends InboxData {
  loading: boolean;
  /** Loads when Inbox is first opened (not at launch), then on pull. */
  load: (force?: boolean) => Promise<void>;
  markRead: (id: string) => void;
  reply: (id: string, body: string, attachmentIds?: string[]) => Promise<void>;
  send: (msg: { courseId: string; personIds: string[]; subject: string; body: string; attachmentIds?: string[] }) => Promise<void>;
  unread: number;
}

const KEY = "docket.inbox.v1";
const Ctx = createContext<Inbox | null>(null);

function cached(): InboxData {
  try {
    const raw = Storage.getItemSync(KEY);
    if (raw) return JSON.parse(raw) as InboxData;
  } catch {}
  return { threads: [], topics: [], loadedAt: 0 };
}

export function InboxProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<InboxData>(cached);
  const [loading, setLoading] = useState(false);
  const ref = useRef(data);

  const save = useCallback((next: InboxData) => {
    ref.current = next;
    setData(next);
    Storage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const load = useCallback(
    async (force = false) => {
      if (!force && Date.now() - ref.current.loadedAt < 5 * 60_000) return;
      setLoading(true);
      try {
        const [i, d] = await Promise.all([api<{ threads: Thread[] }>("/api/inbox"), api<{ topics: Topic[] }>("/api/discussions")]);
        save({ threads: i.threads, topics: d.topics, loadedAt: Date.now() });
      } finally {
        setLoading(false);
      }
    },
    [save],
  );

  const markRead = useCallback(
    (id: string) => {
      const th = ref.current.threads.find((x) => x.id === id);
      if (!th || th.workflowState !== "unread") return;
      save({ ...ref.current, threads: ref.current.threads.map((x) => (x.id === id ? { ...x, workflowState: "read" } : x)) });
      api(`/api/inbox/${id}`, { method: "PATCH", json: {} }).catch(() => {});
    },
    [save],
  );

  const reply = useCallback(
    async (id: string, body: string, attachmentIds: string[] = []) => {
      await api(`/api/inbox/${id}/reply`, { method: "POST", json: { body, attachmentIds } });
      await load(true);
    },
    [load],
  );

  const send = useCallback(
    async (msg: { courseId: string; personIds: string[]; subject: string; body: string; attachmentIds?: string[] }) => {
      await api("/api/inbox", { method: "POST", json: { attachmentIds: [], ...msg } });
      await load(true);
    },
    [load],
  );
  const unread = data.threads.filter((x) => x.workflowState === "unread").length;
  const value = useMemo(() => ({ ...data, loading, load, markRead, reply, send, unread }), [data, loading, load, markRead, reply, send, unread]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useInbox(): Inbox {
  const v = useContext(Ctx);
  if (!v) throw new Error("useInbox outside InboxProvider");
  return v;
}

export function htmlToPlain(s: string): string {
  return s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
}
