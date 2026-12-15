"use client";

import { useCallback, useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import useSWR from "swr";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Download, ExternalLink, FileText, Loader2, Share, X } from "@/components/icons";
import { PdfPages } from "@/components/file-viewer/pdf-pages";
import { fetcher, type CoursePageDTO } from "@/lib/types";
import { CanvasHtml } from "@/components/canvas-html";
import { useMe } from "@/lib/hooks";
import { parseCanvasLink, type DocketTarget } from "@/lib/canvas/links";
import { useLastDefined } from "@/lib/use-last-defined";
import { imageClick } from "@/components/image-viewer";

/**
 * Keeps students in Docket. Any click on a Canvas link (a file, page,
 * assignment, announcement or module item, in teachers' content, the
 * Inbox, class materials or the assistant's replies) opens the matching
 * thing here instead: files in a viewer with a Download button, pages in a
 * reader, assignments in their window. Only what Docket can't show
 * (quizzes, outside tools) still opens Canvas. Buttons that say "Canvas"
 * are deliberate escape hatches and are left alone.
 */

const OPEN_EVENT = "docket:open-target";

export function openDocketTarget(target: DocketTarget) {
  window.dispatchEvent(new CustomEvent<DocketTarget>(OPEN_EVENT, { detail: target }));
}

/** Resolves a Canvas link on the server and opens it in Docket; returns
 * false when Docket can't show it (the caller then opens Canvas). */
export async function openCanvasLinkInDocket(href: string): Promise<boolean> {
  const res = await fetch("/api/canvas/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ href }) }).catch(() => null);
  const target = res?.ok ? ((await res.json()) as DocketTarget) : null;
  if (!target || target.kind === "none") return false;
  openDocketTarget(target);
  return true;
}

export function DocketViewer() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me } = useMe();
  const baseUrl = me?.canvasConnection?.baseUrl ?? null;
  const [file, setFile] = useState<{ fileId: string; name?: string } | null>(null);
  const [page, setPage] = useState<{ courseId: string; pageId: string; title: string } | null>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const t = (e as CustomEvent<DocketTarget>).detail;
      if (t.kind === "file") setFile({ fileId: t.fileId, name: t.name });
      if (t.kind === "page") setPage({ courseId: t.courseId, pageId: t.pageId, title: t.title });
      if (t.kind === "path") router.push(t.path.startsWith("?") ? `${window.location.pathname}${t.path}` : t.path, { scroll: false });
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [router]);

  // One listener for the whole app, so every Canvas link everywhere is
  // covered, including ones inside teachers' HTML.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      // A picture in teachers' HTML (not a link): full screen.
      if (!a && imageClick(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!a || a.hasAttribute("download") || a.dataset.canvasOpen !== undefined) return;
      const label = `${a.textContent ?? ""} ${a.title} ${a.getAttribute("aria-label") ?? ""}`;
      if (/\bcanvas\b/i.test(label)) return;
      const href = a.getAttribute("href") ?? "";
      const link = parseCanvasLink(href, baseUrl, window.location.origin);
      if (!link) return;
      e.preventDefault();
      e.stopPropagation();
      if (link.type === "file") {
        setFile({ fileId: link.fileId, name: a.textContent?.trim() || undefined });
        return;
      }
      const absolute = new URL(href, baseUrl ?? window.location.origin).toString();
      void openCanvasLinkInDocket(absolute).then((ok) => {
        if (!ok) window.open(absolute, "_blank", "noopener,noreferrer");
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [baseUrl]);

  // A page change closes the viewers (e.g. the assistant navigating).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (page) setPage(null);
  }

  return (
    <>
      <FileViewer file={file} onClose={() => setFile(null)} />
      <PageViewer page={page} onClose={() => setPage(null)} />
    </>
  );
}

type FileInfo = { name: string; contentType: string | null; size: number | null; rawUrl: string | null; viewUrl: string | null; downloadUrl: string; fallbackUrl: string };

const OFFICE = /(msword|officedocument|ms-excel|ms-powerpoint|opendocument)/;

function formatSize(n: number | null) {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function FileViewer({ file: current, onClose }: { file: { fileId: string; name?: string } | null; onClose: () => void }) {
  const file = useLastDefined(current);
  const { data, error } = useSWR<FileInfo>(current ? `/api/files/${current.fileId}?mode=info` : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const info = current && data ? data : null;
  const type = info?.contentType ?? "";
  const raw = info?.rawUrl;
  const name = info?.name ?? file?.name ?? "File";
  const [pdfFailed, setPdfFailed] = useState<string | null>(null);
  const failed = pdfFailed === current?.fileId;
  const onPdfFail = useCallback(() => setPdfFailed(current?.fileId ?? null), [current?.fileId]);
  const downloadHref = current ? `/api/files/${current.fileId}` : "#";

  // Previews come from Docket (?mode=raw, served inline), never Canvas's
  // links, which always force a download. PDFs are drawn by PDF.js so they
  // scroll and zoom on phones. Office files use Microsoft's viewer. Nothing
  // downloads until the Download button is pressed.
  let body: React.ReactNode;
  if (error) body = <NoPreview text="Couldn't load this file." href={downloadHref} />;
  else if (!info) body = <Loader2 className="m-auto size-6 animate-spin text-foreground-subtle" />;
  else if (raw && type === "application/pdf" && !failed) body = <PdfPages url={raw} onFail={onPdfFail} />;
  else if (raw && type.startsWith("image/")) body = <ZoomImage src={raw} alt={name} />;
  else if (raw && type.startsWith("video/")) body = <video src={raw} controls playsInline className="m-auto max-h-full max-w-full" />;
  else if (raw && type.startsWith("audio/")) body = <audio src={raw} controls className="m-auto w-full max-w-md px-4" />;
  else if (raw && type.startsWith("text/")) body = <iframe src={raw} title={name} className="size-full bg-white" />;
  else if (info.viewUrl && OFFICE.test(type)) body = <iframe src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(info.viewUrl)}`} title={name} className="size-full bg-white" />;
  else body = <NoPreview text={failed ? "This PDF couldn't be shown here." : "This kind of file can't be previewed here, but you can open or download it."} href={downloadHref} />;

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <DialogPrimitive.Root open={!!current} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[120] bg-black/50 data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
        {/* Solid and un-blurred on purpose: PDFs, video and iframes render
            blank or frozen inside a backdrop-filter on phones. */}
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-0 z-[121] flex flex-col overflow-hidden bg-background outline-none data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out sm:inset-5 sm:mx-auto sm:max-w-5xl sm:rounded-[28px] sm:shadow-2xl"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-4">
            <DialogPrimitive.Close aria-label="Close" className="flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-[color,background-color,border-color,box-shadow,scale] hover:bg-overlay-hover active:scale-95">
              <X className="size-5" />
            </DialogPrimitive.Close>
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate text-[16px] font-semibold text-foreground">{name}</DialogPrimitive.Title>
              {info?.size ? <p className="text-[12px] text-foreground-subtle">{formatSize(info.size)}</p> : null}
            </div>
            {canShare && info && (
              <button
                onClick={() => void navigator.share({ title: name, url: new URL(downloadHref, window.location.origin).toString() }).catch(() => {})}
                aria-label="Share"
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,border-color,box-shadow,scale] hover:bg-overlay-hover active:scale-95"
              >
                <Share className="size-5" />
              </button>
            )}
            {current && (
              <a href={downloadHref} target="_blank" rel="noopener noreferrer" onClick={() => toast.success("Opening download")} className="glass-tint flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground">
                <Download className="size-4" /> <span className="max-[380px]:hidden">Download</span>
              </a>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">{body}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** An image you can pinch, scroll around in, and double-tap to zoom. */
function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <div className="min-h-0 flex-1 overflow-auto overscroll-contain bg-overlay-hover/60 [touch-action:pan-x_pan-y_pinch-zoom]">
      <div className={zoomed ? "flex min-h-full w-[250%] items-center justify-center p-2" : "flex min-h-full items-center justify-center p-2"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onDoubleClick={() => setZoomed((z) => !z)} className={zoomed ? "w-full object-contain" : "max-h-[calc(100dvh-8rem)] max-w-full object-contain"} />
      </div>
    </div>
  );
}

function NoPreview({ text, href }: { text: string; href: string }) {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-3 px-6 text-center">
      <FileText className="size-9 text-foreground-subtle" />
      <p className="text-[14px] leading-snug text-foreground-muted">{text}</p>
      <a href={href} target="_blank" rel="noopener noreferrer" className="glass-tint flex h-11 items-center gap-2 rounded-full px-6 text-[14px] font-semibold text-accent-foreground">
        <Download className="size-4" /> Open file
      </a>
    </div>
  );
}

function PageViewer({ page: current, onClose }: { page: { courseId: string; pageId: string; title: string } | null; onClose: () => void }) {
  const page = useLastDefined(current);
  const { data } = useSWR<{ page: CoursePageDTO }>(current ? `/api/courses/${current.courseId}/pages/${current.pageId}` : null, fetcher);
  const body = current ? data?.page.body : undefined;
  return (
    <Dialog open={!!current} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b border-border px-6 pb-4 pt-6">
          <DialogTitle className="pr-8 text-[20px]">{data?.page.title ?? page?.title}</DialogTitle>
          {data?.page.htmlUrl && (
            <a href={data.page.htmlUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-foreground-subtle hover:text-accent">
              Open in Canvas <ExternalLink className="size-3" />
            </a>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {body ? (
            <CanvasHtml className="canvas-content max-w-[68ch] text-[15px] leading-[1.75] text-foreground" html={body} />
          ) : (
            <p className="py-10 text-center text-[13px] text-foreground-subtle">{data ? "This page is empty." : "Loading…"}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
