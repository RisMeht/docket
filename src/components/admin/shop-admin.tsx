"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Kpi } from "@/components/admin/ui";
import { ArtWearerProvider } from "@/components/rewards/item-art";
import { PieceArt, kindLabel } from "@/components/rewards/item-card";
import { DEFAULT_AVATAR } from "@/lib/rewards/avatar";
import { BADGES } from "@/lib/rewards/engine";
import {
  PRICE_TIERS,
  RARITIES,
  RARITY,
  SHOP,
  forSale,
  type Rarity,
  type ShopItem,
} from "@/lib/rewards/catalog";
import { allCollections, collectionOf } from "@/lib/rewards/shop";
import {
  applyShopConfig,
  catalogValue,
  customToItem,
  EMPTY_SHOP_CONFIG,
  normalizeShopConfig,
  type CustomCollection,
  type CustomItem,
  type CustomKind,
  type ItemOverride,
  type ShopConfig,
} from "@/lib/rewards/shop-config";

/*
 * Admin > Growth > Shop. Everything about the Shop that changes without a
 * deploy: each piece's price, rarity, sale window, collection and whether
 * it's shown; new pieces made from colors (banners, name colors, avatar
 * backdrops) with a live preview; and collections with a window. Edits stay
 * a draft on this page until Save, and new pieces and collections stay
 * hidden from students until they're published.
 */

type Data = {
  config: ShopConfig;
  owners: Record<string, number>;
  students: number;
};
const KINDS: { id: CustomKind; label: string }[] = [
  { id: "banner", label: "Banner" },
  { id: "namestyle", label: "Name color" },
  { id: "backdrop", label: "Avatar backdrop" },
];
const KIND_NAMES: Record<string, string> = { frame: "Frames", effect: "Check-off effects", flame: "Streak flames", glow: "Glows", sound: "Sounds", theme: "Themes", banner: "Banners", namestyle: "Name colors", pet: "Companions", avatar: "Character", freeze: "Streak freezes" };
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28) || "piece";
const field = "admin-input h-10 w-full rounded-[10px] px-3 text-[14px]";
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const pill = (on: boolean) =>
  cn(
    "rounded-full px-3 py-1 text-[12px] font-semibold",
    on
      ? "bg-foreground text-background"
      : "bg-overlay-hover text-foreground-muted",
  );

export function ShopAdminSection() {
  const { data, mutate } = useSWR<Data>("/api/admin/shop", fetcher, {
    revalidateOnFocus: false,
  });
  const [draft, setDraft] = useState<ShopConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const saved = data?.config ?? EMPTY_SHOP_CONFIG;
  const cfg = draft ?? saved;
  // Preview the draft here (drafts included) so every piece shows as it will.
  applyShopConfig(cfg, { admin: true });
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);
  const edit = (fn: (c: ShopConfig) => ShopConfig) =>
    setDraft(normalizeShopConfig(fn(structuredClone(cfg))));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/shop", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: cfg }),
      });
      if (!res.ok)
        throw new Error(
          (await res.json().catch(() => null))?.error ?? "Couldn't save",
        );
      const { config } = (await res.json()) as { config: ShopConfig };
      await mutate({ ...data!, config }, { revalidate: false });
      setDraft(null);
      toast.success("Shop saved. Students see it within a minute.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  if (!data)
    return <div className="h-64 lg-skeleton rounded-[20px] bg-overlay-hover" />;
  const selling = SHOP.filter(
    (i) => forSale(i) && !i.hidden && !i.draft && i.price > 0,
  ).length;
  const top = Object.entries(data.owners)
    .sort((a, b) => b[1] - a[1])
    .find(([id]) => SHOP.some((i) => i.id === id && i.price > 0));
  const topItem = top && SHOP.find((i) => i.id === top[0]);

  return (
    <ArtWearerProvider value={WEARER}>
      <div className="flex flex-col gap-4 pb-20">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi
            label="Pieces for sale"
            value={selling}
            sub={`${Object.keys(cfg.overrides).length} changed from the catalog`}
            tone="var(--accent)"
          />
          <Kpi
            label="Made here"
            value={cfg.items.length}
            sub={`${cfg.items.filter((i) => i.draft).length} still drafts`}
            tone="#8b5cf6"
          />
          <Kpi
            label="Your collections"
            value={cfg.collections.length}
            sub={`${cfg.collections.filter((c) => !c.draft).length} live`}
            tone="#ea580c"
          />
          <Kpi
            label="Most owned"
            value={topItem?.name ?? "None yet"}
            sub={
              top
                ? `${top[1]} of ${data.students} students`
                : "Nobody has bought anything yet"
            }
            tone="var(--success)"
          />
        </div>
        <Pieces cfg={cfg} owners={data.owners} edit={edit} />
        <div className="grid gap-4 xl:grid-cols-2">
          <NewPieces cfg={cfg} edit={edit} />
          <Collections cfg={cfg} edit={edit} />
        </div>
        {dirty && (
          <div className="glass fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-[560px] items-center gap-3 rounded-[18px] px-4 py-3">
            <p className="min-w-0 flex-1 text-[14px] font-medium">
              Unsaved Shop changes
            </p>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving" : "Save changes"}
            </button>
          </div>
        )}
      </div>
    </ArtWearerProvider>
  );
}

/** A small, contained preview of a piece (art that fills its stage stays inside). */
function Thumb({ item }: { item: ShopItem }) {
  return (
    <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-overlay-hover [&_svg]:max-h-full">
      <PieceArt item={item} avatar={DEFAULT_AVATAR} />
    </span>
  );
}
const WEARER = { name: "Maya Chen", avatar: null, streak: 12 };

/* --------------------------------------------------------------- pieces */

function Pieces({
  cfg,
  owners,
  edit,
}: {
  cfg: ShopConfig;
  owners: Record<string, number>;
  edit: (fn: (c: ShopConfig) => ShopConfig) => void;
}) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [limit, setLimit] = useState(40);
  const kinds = useMemo(
    () => [...new Set(SHOP.filter(forSale).map((i) => i.kind))],
    [],
  );
  const cols = allCollections();
  const list = SHOP.filter(
    (i) =>
      forSale(i) &&
      !i.id.startsWith("cx-") &&
      (kind === "all" || i.kind === kind) &&
      (!onlyChanged || cfg.overrides[i.id]) &&
      (!q || `${i.name} ${i.id}`.toLowerCase().includes(q.toLowerCase())),
  );
  const set = (id: string, patch: ItemOverride) =>
    edit((c) => {
      const next = { ...c.overrides[id], ...patch };
      const item = SHOP.find((i) => i.id === id)!;
      // Dropping an override that matches the catalog keeps the list honest.
      for (const k of Object.keys(next) as (keyof ItemOverride)[]) {
        const own = catalogValue(item, k);
        if (
          next[k] === own ||
          ((next[k] === null || next[k] === false) && own === undefined)
        )
          delete next[k];
      }
      if (Object.keys(next).length) c.overrides[id] = next;
      else delete c.overrides[id];
      return c;
    });

  return (
    <Card
      title="Pieces"
      sub="Price, rarity, when it's sold and where it lives. Earned pieces keep their price of zero."
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a piece"
          className={cn(field, "max-w-[240px]")}
        />
        <button
          type="button"
          className={pill(kind === "all")}
          onClick={() => setKind("all")}
        >
          All
        </button>
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            className={pill(kind === k)}
            onClick={() => setKind(k)}
          >
            {KIND_NAMES[k] ?? k}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-[13px] text-foreground-muted">
          <input
            type="checkbox"
            checked={onlyChanged}
            onChange={(e) => setOnlyChanged(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />{" "}
          Changed only
        </label>
      </div>
      {list.length === 0 ? (
        <Empty>No pieces match.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-[0.06em] text-foreground-subtle">
              <tr>
                <th className="py-2 pr-3 font-semibold">Piece</th>
                <th className="px-2 font-semibold">Rarity</th>
                <th className="px-2 font-semibold">Price</th>
                <th className="px-2 font-semibold">Unlock</th>
                <th className="px-2 font-semibold">On sale</th>
                <th className="px-2 font-semibold">Collection</th>
                <th className="px-2 text-right font-semibold">Owners</th>
                <th className="pl-2 text-right font-semibold">Shown</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map((i) => {
                const o = cfg.overrides[i.id];
                const earned = i.price === 0;
                return (
                  <tr
                    key={i.id}
                    className={cn(
                      "border-t border-separator",
                      o &&
                        "bg-[color-mix(in_oklab,var(--accent)_6%,transparent)]",
                    )}
                  >
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-3">
                        <Thumb item={i} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{i.name}</p>
                          <p className="truncate text-[12px] text-foreground-subtle">
                            {kindLabel(i)}
                            {o ? " · changed" : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-2">
                      <select
                        value={i.rarity ?? "common"}
                        onChange={(e) =>
                          set(i.id, { rarity: e.target.value as Rarity })
                        }
                        className={cn(field, "w-[118px]")}
                      >
                        {RARITIES.map((r) => (
                          <option key={r} value={r}>
                            {RARITY[r].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2">
                      {earned ? (
                        <Chip tone="good">Earned</Chip>
                      ) : (
                        <select
                          value={i.price}
                          onChange={(e) =>
                            set(i.id, { price: Number(e.target.value) })
                          }
                          className={cn(field, "w-[92px] tabular-nums")}
                        >
                          {PRICE_TIERS.map((p) => (
                            <option key={p} value={p}>
                              {p.toLocaleString()}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-2">
                      {catalogValue(i, "price") === 0 ? (
                        <span className="text-[12px] text-foreground-muted">Catalog</span>
                      ) : (
                        <UnlockSelect value={o?.badge ?? null} onChange={(badge) => set(i.id, { badge: badge ?? undefined })} />
                      )}
                    </td>
                    <td className="px-2">
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          aria-label={`${i.name} goes on sale`}
                          value={i.starts ?? ""}
                          onChange={(e) =>
                            set(i.id, { starts: e.target.value || null })
                          }
                          className={cn(field, "w-[140px] px-2")}
                        />
                        <input
                          type="date"
                          aria-label={`${i.name} leaves the Shop`}
                          value={i.ends ?? ""}
                          onChange={(e) =>
                            set(i.id, { ends: e.target.value || null })
                          }
                          className={cn(field, "w-[140px] px-2")}
                        />
                      </div>
                    </td>
                    <td className="px-2">
                      <select
                        value={i.collection ?? ""}
                        onChange={(e) =>
                          set(i.id, { collection: e.target.value || null })
                        }
                        className={cn(field, "w-[160px]")}
                      >
                        <option value="">
                          {collectionOf(i)
                            ? (cols.find((c) => c.id === collectionOf(i))
                                ?.name ?? "Default")
                            : "None"}
                        </option>
                        {cols
                          .filter((c) => c.kind === "core" && !c.custom)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="px-2 text-right tabular-nums">
                      {owners[i.id] ?? 0}
                    </td>
                    <td className="pl-2 text-right">
                      <input
                        type="checkbox"
                        aria-label={`Show ${i.name} in the Shop`}
                        checked={!i.hidden}
                        onChange={(e) =>
                          set(i.id, { hidden: !e.target.checked })
                        }
                        className="size-4 accent-[var(--accent)]"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + 40)}
          className="mt-3 w-full rounded-[12px] bg-overlay-hover py-2 text-[13px] font-semibold"
        >
          Show {Math.min(40, list.length - limit)} more of {list.length - limit}
        </button>
      )}
      <p className="mt-3 text-[12px] text-foreground-subtle">
        Dates are Pacific days. A piece someone already owns stays theirs,
        whatever you change here.
      </p>
    </Card>
  );
}

/** Sold for gems, or earned with one of the awards. */
function UnlockSelect({ value, onChange }: { value: string | null; onChange: (badge: string | null) => void }) {
  return (
    <select aria-label="How it unlocks" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={cn(field, "w-[170px]")}>
      <option value="">Sold for gems</option>
      <optgroup label="Earned with an award">
        {BADGES.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </optgroup>
    </select>
  );
}

/** Shrinks a picture to WebP in the browser, uploads it, and gives back its URL. */
async function uploadPicture(file: File, wide: boolean): Promise<string> {
  const bmp = await createImageBitmap(file);
  const w = wide ? 1200 : 600;
  const h = wide ? Math.round((bmp.height / bmp.width) * w) : 600;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = Math.min(h, wide ? 600 : 600);
  const ctx = canvas.getContext("2d")!;
  // Cover-crop to the canvas.
  const scale = Math.max(canvas.width / bmp.width, canvas.height / bmp.height);
  ctx.drawImage(bmp, (canvas.width - bmp.width * scale) / 2, (canvas.height - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale);
  const dataUrl = canvas.toDataURL("image/webp", 0.86);
  const res = await fetch("/api/admin/shop/asset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl, name: file.name }) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.url) throw new Error(json?.error ?? "Couldn't upload that");
  return json.url as string;
}

function PictureField({ value, wide, onChange }: { value: string | null; wide: boolean; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-[12px] bg-overlay-hover p-2">
      {value ? (
        <span className={cn("shrink-0 rounded-[8px] bg-cover bg-center", wide ? "h-10 w-20" : "size-10")} style={{ backgroundImage: `url("${value}")` }} />
      ) : (
        <span className={cn("grid shrink-0 place-items-center rounded-[8px] border border-dashed border-separator text-[11px] text-foreground-subtle", wide ? "h-10 w-20" : "size-10")}>None</span>
      )}
      <p className="min-w-0 flex-1 text-[12px] text-foreground-muted">{value ? "Picture drawn instead of the colors." : `Optional picture. ${wide ? "Wide works best." : "Square works best."} Shrunk to WebP before upload.`}</p>
      <label className={cn(pill(false), "cursor-pointer", busy && "opacity-60")}>
        {busy ? "Uploading" : value ? "Replace" : "Upload"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setBusy(true);
            try {
              onChange(await uploadPicture(f, wide));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Couldn't upload that");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {value && <button type="button" onClick={() => onChange(null)} className="text-[12px] font-semibold text-danger">Remove</button>}
    </div>
  );
}

/* ----------------------------------------------------------- new pieces */

const BLANK_ITEM = (): CustomItem => ({
  id: "",
  kind: "banner",
  name: "",
  desc: "",
  price: 300,
  rarity: "rare",
  colors: ["#5b7cf0", "#ec4899"],
  draft: true,
  starts: null,
  ends: null,
});

function NewPieces({
  cfg,
  edit,
}: {
  cfg: ShopConfig;
  edit: (fn: (c: ShopConfig) => ShopConfig) => void;
}) {
  const [form, setForm] = useState<CustomItem | null>(null);
  const editing = form && cfg.items.some((i) => i.id === form.id);
  const preview =
    form && customToItem({ ...form, id: form.id || "cx-preview" });
  const put = () => {
    if (!form || !form.name.trim()) return toast.error("Give it a name");
    const id =
      form.id || `cx-${slug(form.name)}-${Date.now().toString(36).slice(-4)}`;
    edit((c) => ({
      ...c,
      items: [...c.items.filter((i) => i.id !== id), { ...form, id }],
    }));
    setForm(null);
  };
  // A preview needs its colors registered, which applying a config does.
  if (preview && form && !form.id)
    applyShopConfig(
      { ...cfg, items: [...cfg.items, { ...form, id: "cx-preview" }] },
      { admin: true },
    );

  return (
    <Card
      title="Made here"
      sub="Banners, name colors and avatar backdrops, from colors or an uploaded picture, sold or earned with an award. New pieces are drafts until you publish them."
      action={
        !form && (
          <button
            type="button"
            onClick={() => setForm(BLANK_ITEM())}
            className="rounded-full bg-accent px-3 py-1.5 text-[12px] font-semibold text-white"
          >
            New piece
          </button>
        )
      }
    >
      {form && preview ? (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                disabled={!!editing}
                className={pill(form.kind === k.id)}
                onClick={() => setForm({ ...form, kind: k.id })}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-[132px_1fr]">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[18px] bg-overlay-hover">
              <PieceArt
                key={JSON.stringify(form)}
                item={preview}
                avatar={DEFAULT_AVATAR}
                size="lg"
              />
            </div>
            <div className="flex flex-col gap-2">
              <input
                value={form.name}
                maxLength={40}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Name, like Northern Lights"
                className={field}
              />
              <input
                value={form.desc}
                maxLength={90}
                onChange={(e) => setForm({ ...form, desc: e.target.value })}
                placeholder="One line about it"
                className={field}
              />
              <div className="flex items-center gap-2">
                {form.colors.map((c, n) => (
                  <input
                    key={n}
                    type="color"
                    aria-label={`Color ${n + 1}`}
                    value={c}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        colors: form.colors.map((x, k) =>
                          k === n ? e.target.value : x,
                        ),
                      })
                    }
                    className="h-9 w-11 cursor-pointer rounded-[8px] border border-separator bg-transparent"
                  />
                ))}
                {form.colors.length < 4 && form.kind !== "backdrop" && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, colors: [...form.colors, "#f59e0b"] })
                    }
                    className={pill(false)}
                  >
                    Add color
                  </button>
                )}
                {form.colors.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, colors: form.colors.slice(0, -1) })
                    }
                    className={pill(false)}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          {form.kind !== "namestyle" && (
            <PictureField value={form.image ?? null} wide={form.kind === "banner"} onChange={(image) => setForm({ ...form, image })} />
          )}
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-foreground-muted">Unlock</span>
            <UnlockSelect value={form.badge ?? null} onChange={(badge) => setForm({ ...form, badge })} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              aria-label="Rarity"
              value={form.rarity}
              onChange={(e) =>
                setForm({ ...form, rarity: e.target.value as Rarity })
              }
              className={field}
            >
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {RARITY[r].label}
                </option>
              ))}
            </select>
            <select
              aria-label="Price"
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: Number(e.target.value) })
              }
              className={field}
            >
              {PRICE_TIERS.map((p) => (
                <option key={p} value={p}>
                  {p.toLocaleString()} gems
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Goes on sale"
              value={form.starts ?? ""}
              onChange={(e) =>
                setForm({ ...form, starts: e.target.value || null })
              }
              className={field}
            />
            <input
              type="date"
              aria-label="Leaves the Shop"
              value={form.ends ?? ""}
              onChange={(e) =>
                setForm({ ...form, ends: e.target.value || null })
              }
              className={field}
            />
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={!form.draft}
              onChange={(e) => setForm({ ...form, draft: !e.target.checked })}
              className="size-4 accent-[var(--accent)]"
            />{" "}
            Published, so students can see and buy it
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={put}
              className="rounded-full bg-foreground px-4 py-1.5 text-[13px] font-semibold text-background"
            >
              {editing ? "Update piece" : "Add piece"}
            </button>
          </div>
        </div>
      ) : cfg.items.length === 0 ? (
        <Empty>Nothing made here yet.</Empty>
      ) : (
        <ul className="flex flex-col">
          {cfg.items.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 border-t border-separator py-2 first:border-0"
            >
              <Thumb item={customToItem(c)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{c.name}</p>
                <p className="text-[12px] text-foreground-subtle">
                  {KINDS.find((k) => k.id === c.kind)?.label} ·{" "}
                  {RARITY[c.rarity].label} · {c.price.toLocaleString()} gems
                </p>
              </div>
              <Chip tone={c.draft ? "warn" : "good"}>
                {c.draft ? "Draft" : "Live"}
              </Chip>
              <button
                type="button"
                onClick={() => setForm(c)}
                className="rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold"
              >
                Edit
              </button>
              {/* A live piece may be owned, so it stops selling rather than vanishing. */}
              {c.draft ? (
                <button
                  type="button"
                  onClick={() =>
                    confirm(`Delete the draft ${c.name}?`) &&
                    edit((x) => ({
                      ...x,
                      items: x.items.filter((i) => i.id !== c.id),
                    }))
                  }
                  className="rounded-full px-2 py-1 text-[12px] font-semibold text-danger"
                >
                  Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    edit((x) => ({
                      ...x,
                      items: x.items.map((i) =>
                        i.id === c.id ? { ...i, ends: today() } : i,
                      ),
                    }))
                  }
                  className="rounded-full px-2 py-1 text-[12px] font-semibold text-danger"
                >
                  Stop selling
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------- collections */

const BLANK_COL = (): CustomCollection => ({
  id: "",
  name: "",
  tagline: "",
  kind: "limited",
  color: "#5b7cf0",
  color2: "#ec4899",
  starts: null,
  ends: null,
  items: [],
  draft: true,
});

function Collections({
  cfg,
  edit,
}: {
  cfg: ShopConfig;
  edit: (fn: (c: ShopConfig) => ShopConfig) => void;
}) {
  const [form, setForm] = useState<CustomCollection | null>(null);
  const [q, setQ] = useState("");
  const editing = form && cfg.collections.some((c) => c.id === form.id);
  const matches = q
    ? SHOP.filter(
        (i) =>
          forSale(i) &&
          i.price > 0 &&
          !form?.items.includes(i.id) &&
          i.name.toLowerCase().includes(q.toLowerCase()),
      ).slice(0, 8)
    : [];
  const put = () => {
    if (!form || !form.name.trim()) return toast.error("Give it a name");
    if (form.kind !== "core" && (!form.starts || !form.ends))
      return toast.error(
        "A limited or seasonal collection needs a start and an end",
      );
    const id =
      form.id || `cc-${slug(form.name)}-${Date.now().toString(36).slice(-4)}`;
    edit((c) => ({
      ...c,
      collections: [
        ...c.collections.filter((x) => x.id !== id),
        { ...form, id },
      ],
    }));
    setForm(null);
  };

  return (
    <Card
      title="Collections"
      sub="Group pieces into a line or a drop. A limited or seasonal one sells its pieces only in its window."
      action={
        !form && (
          <button
            type="button"
            onClick={() => setForm(BLANK_COL())}
            className="rounded-full bg-accent px-3 py-1.5 text-[12px] font-semibold text-white"
          >
            New collection
          </button>
        )
      }
    >
      {form ? (
        <div className="flex flex-col gap-3">
          <div
            className="relative overflow-hidden rounded-[18px] p-4 text-white"
            style={{
              background: `linear-gradient(135deg, ${form.color}, ${form.color2})`,
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] opacity-80">
              {form.kind === "core"
                ? "Always here"
                : form.kind === "seasonal"
                  ? "Seasonal"
                  : "Limited"}
            </p>
            <p className="text-[20px] font-bold">
              {form.name || "Collection name"}
            </p>
            <p className="text-[13px] opacity-85">
              {form.tagline || "One line about it"}
            </p>
            <p className="mt-2 text-[12px] font-semibold">
              {form.items.length} {form.items.length === 1 ? "piece" : "pieces"}
            </p>
          </div>
          <div className="flex gap-2">
            {(["limited", "seasonal", "core"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={pill(form.kind === k)}
                onClick={() => setForm({ ...form, kind: k })}
              >
                {k === "core" ? "Always here" : k[0].toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
          <input
            value={form.name}
            maxLength={40}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Name, like Spring Break"
            className={field}
          />
          <input
            value={form.tagline}
            maxLength={90}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            placeholder="One line about it"
            className={field}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input
              type="color"
              aria-label="First color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              className="h-10 w-full cursor-pointer rounded-[10px] border border-separator bg-transparent"
            />
            <input
              type="color"
              aria-label="Second color"
              value={form.color2}
              onChange={(e) => setForm({ ...form, color2: e.target.value })}
              className="h-10 w-full cursor-pointer rounded-[10px] border border-separator bg-transparent"
            />
            <input
              type="date"
              aria-label="Starts"
              value={form.starts ?? ""}
              onChange={(e) =>
                setForm({ ...form, starts: e.target.value || null })
              }
              className={field}
            />
            <input
              type="date"
              aria-label="Ends"
              value={form.ends ?? ""}
              onChange={(e) =>
                setForm({ ...form, ends: e.target.value || null })
              }
              className={field}
            />
          </div>
          <div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Add pieces by name"
              className={field}
            />
            {matches.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {matches.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, items: [...form.items, i.id] })
                    }
                    className={pill(false)}
                  >
                    + {i.name}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {form.items.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      items: form.items.filter((x) => x !== id),
                    })
                  }
                  className={pill(true)}
                  title="Take out"
                >
                  {SHOP.find((i) => i.id === id)?.name ?? id} ×
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={!form.draft}
              onChange={(e) => setForm({ ...form, draft: !e.target.checked })}
              className="size-4 accent-[var(--accent)]"
            />{" "}
            Published, so it shows in the Shop
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={put}
              className="rounded-full bg-foreground px-4 py-1.5 text-[13px] font-semibold text-background"
            >
              {editing ? "Update collection" : "Add collection"}
            </button>
          </div>
        </div>
      ) : cfg.collections.length === 0 ? (
        <Empty>
          No collections of your own yet. The catalog&apos;s lines, drops and the
          season run on their own.
        </Empty>
      ) : (
        <ul className="flex flex-col">
          {cfg.collections.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 border-t border-separator py-2 first:border-0"
            >
              <span
                className="size-10 shrink-0 rounded-[10px]"
                style={{
                  background: `linear-gradient(135deg, ${c.color}, ${c.color2})`,
                }}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{c.name}</p>
                <p className="text-[12px] text-foreground-subtle">
                  {c.items.length} {c.items.length === 1 ? "piece" : "pieces"}
                  {c.starts ? ` · ${c.starts} to ${c.ends}` : ""}
                </p>
              </div>
              <Chip tone={c.draft ? "warn" : "good"}>
                {c.draft ? "Draft" : "Live"}
              </Chip>
              <button
                type="button"
                onClick={() => setForm(c)}
                className="rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() =>
                  confirm(
                    `Remove ${c.name}? Its pieces go back to where they were.`,
                  ) &&
                  edit((x) => ({
                    ...x,
                    collections: x.collections.filter((y) => y.id !== c.id),
                  }))
                }
                className="rounded-full px-2 py-1 text-[12px] font-semibold text-danger"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
