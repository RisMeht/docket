import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, LayoutAnimation, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { AssignmentRow } from "../../../components/rows";
import { RichText, openLink } from "../../../components/rich-text";
import { Card, Chip, EmptyState, ListCard, Ring, Row, SectionHeader, Skeleton, T } from "../../../components/ui";
import { useStore, isDone } from "../../../lib/store";
import { api } from "../../../lib/api";
import { dayDiff } from "../../../lib/dates";
import { className, gradeColor, isLate, trim } from "../../../lib/work";
import { scoreColor } from "../../../lib/grades";
import { inkOn, radius, soft, type, useTheme } from "../../../lib/theme";
import type { Assignment } from "../../../lib/types";
import { FeedRow, useFeed } from "../../../components/feed";
import { DiscussHub, CourseGroups, useMyGroups } from "../../../components/class-live";

type Section = "work" | "updates" | "discuss" | "groups" | "grades" | "modules" | "pages" | "files" | "people" | "syllabus";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "work", label: "Work" },
  { id: "updates", label: "Updates" },
  { id: "discuss", label: "Discuss" },
  { id: "groups", label: "Groups" },
  { id: "grades", label: "Grades" },
  { id: "modules", label: "Modules" },
  { id: "pages", label: "Pages" },
  { id: "files", label: "Files" },
  { id: "people", label: "People" },
  { id: "syllabus", label: "Syllabus" },
];

type ModuleItem = { moduleItemId: number; title: string; type: string; htmlUrl: string | null; contentId: number | null; completionRequirementType: string | null; completionDone: boolean | null };
type Module = { id: string; name: string; items: ModuleItem[] };
type Page = { id: string; canvasId: string; title: string; htmlUrl: string | null };
type File = { id: string; displayName: string; url: string; contentType: string | null; size: number | null };
type Person = { id: string; name: string; avatarUrl: string | null; role: string | null };
type Group = { id: string; name: string; weight: number | null; items: { id: string; name: string; points: number | null; score: number | null; excused: boolean; omit: boolean }[] };

/** A class: hero with the grade, then its sections (the website's class page). */
export default function ClassScreen() {
  const t = useTheme();
  const { id, section: start } = useLocalSearchParams<{ id: string; section?: Section }>();
  const { courses, assignments, refreshing, refresh, me } = useStore();
  const feed = useFeed(id);
  const groups = useMyGroups();
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const c = courses.find((x) => x.id === id);
  const [section, setSection] = useState<Section>(start ?? "work");
  const [data, setData] = useState<Partial<Record<Section, unknown>>>({});
  const [failed, setFailed] = useState<Partial<Record<Section, string>>>({});

  useEffect(() => {
    if (section === "work" || section === "updates" || section === "discuss" || section === "groups" || data[section] !== undefined) return;
    const path: Record<Exclude<Section, "work" | "updates" | "discuss" | "groups">, string> = {
      grades: `/api/courses/${id}/grade-model`,
      modules: `/api/courses/${id}/modules`,
      pages: `/api/courses/${id}/pages`,
      files: `/api/courses/${id}/files`,
      people: `/api/courses/${id}/people`,
      syllabus: `/api/courses/${id}`,
    };
    let live = true;
    api<Record<string, unknown>>(path[section])
      .then((r) => live && setData((d) => ({ ...d, [section]: section === "grades" ? r : section === "syllabus" ? (r.syllabusBody ?? "") : r[section] })))
      .catch((e: Error) => live && setFailed((f) => ({ ...f, [section]: e.message })));
    return () => {
      live = false;
    };
  }, [section, id, data]);

  const work = useMemo(() => assignments.filter((a) => a.courseId === id && !a.hidden), [assignments, id]);
  if (!c) {
    return (
      <Backdrop>
        <View style={{ padding: 24, paddingTop: 120 }}>
          <EmptyState symbol="books.vertical" title="This class isn't in Docket anymore" />
        </View>
      </Backdrop>
    );
  }
  const color = c.color || t.accent;
  const coming = work.filter((a) => !isDone(a) && (!a.dueAt || dayDiff(a.dueAt) >= 0)).sort((x, y) => (x.dueAt ?? "~").localeCompare(y.dueAt ?? "~"));
  const missing = work.filter(isLate);
  const graded = work.filter((a) => a.score != null || a.grade).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
  const pick = (s: Section) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(200, "easeInEaseOut", "opacity"));
    setSection(s);
  };
  const live = section === "work" || section === "updates" || section === "discuss" || section === "groups";
  const loading = !live && data[section] === undefined && !failed[section];
  const inGroup = (groups.data ?? []).some((g) => String(g.course_id) === c.canvasId);
  const unreadUpdates = feed.items.filter((i) => i.unread).length;

  return (
    <Backdrop>
      <Stack.Screen options={{ title: className(c) }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task for this class" onPress={() => router.push({ pathname: "/new-task", params: { courseId: c.id } })} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <Card pad={18} style={{ overflow: "hidden" }}>
          <View pointerEvents="none" style={[styles.glow, { backgroundColor: soft(color, t.dark ? 0.3 : 0.2) }]} />
          <View style={styles.hero}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[styles.badge, { backgroundColor: color }]}>
                <Text style={[type.caption2, { color: inkOn(color), fontWeight: "800" }]}>{c.badgeLabel || c.courseCode || "CLASS"}</Text>
              </View>
              <T v="title2" style={{ fontWeight: "800" }}>
                {className(c)}
              </T>
              {c.name !== className(c) ? (
                <T v="footnote" c="secondary" numberOfLines={2}>
                  {c.name}
                </T>
              ) : null}
            </View>
            <Ring value={(c.currentScore ?? 0) / 100} size={76} stroke={8} color={scoreColor(c.currentScore, t)}>
              <Text style={[type.headline, type.rounded, { color: t.label }]}>{c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : "–")}</Text>
            </Ring>
          </View>
          <View style={[styles.stats, { borderTopColor: t.separator }]}>
            <Mini value={coming.length} label="coming up" />
            <Mini value={missing.length} label="missing" color={missing.length ? t.red : undefined} />
            <Mini value={graded.length} label="graded" />
          </View>
        </Card>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {SECTIONS.filter((s) => s.id !== "groups" || inGroup || section === "groups").map((s) => (
            <Chip key={s.id} label={s.id === "updates" && unreadUpdates ? `Updates ${unreadUpdates}` : s.label} on={section === s.id} color={color} onPress={() => pick(s.id)} />
          ))}
        </ScrollView>

        {loading ? (
          <Card style={{ gap: 12 }}>
            <Skeleton width="80%" />
            <Skeleton width="60%" />
            <Skeleton width="70%" />
          </Card>
        ) : failed[section] ? (
          <EmptyState symbol="exclamationmark.triangle.fill" title="Couldn't load this" body={failed[section]} action="Try again" onAction={() => setFailed((f) => ({ ...f, [section]: undefined }))} />
        ) : section === "work" ? (
          <>
            {missing.length ? (
              <>
                <SectionHeader title="Missing" count={missing.length} />
                <ListCard inset={56}>
                  {missing.map((a) => (
                    <AssignmentRow key={a.id} a={a} showDay hideClass />
                  ))}
                </ListCard>
              </>
            ) : null}
            <SectionHeader title="Coming up" count={coming.length || undefined} />
            {coming.length ? (
              <ListCard inset={56}>
                {coming.slice(0, 30).map((a) => (
                  <AssignmentRow key={a.id} a={a} showDay hideClass />
                ))}
              </ListCard>
            ) : (
              <EmptyState symbol="checkmark.seal.fill" title="Nothing coming up" body="New work from this class shows up here." />
            )}
          </>
        ) : section === "updates" ? (
          feed.items.length ? (
            <View>
              {feed.items.map((item, i) => (
                <FeedRow
                  key={`${item.kind}:${item.id}`}
                  item={item}
                  tz={tz}
                  hideClass
                  first={i === 0}
                  last={i === feed.items.length - 1}
                  onOpen={() => {
                    if (item.unread && item.readKey) feed.markRead(item.readKey);
                    item.go();
                  }}
                />
              ))}
            </View>
          ) : feed.loadedAt === 0 ? (
            <Card style={{ gap: 12 }}>
              <Skeleton width="60%" />
              <Skeleton width="80%" />
            </Card>
          ) : (
            <EmptyState symbol="tray" title="Nothing from your teacher yet" body="Announcements, messages and comments from this class show up here." />
          )
        ) : section === "discuss" ? (
          c.canvasId ? <DiscussHub courseCanvasId={c.canvasId} tz={tz} /> : null
        ) : section === "groups" ? (
          c.canvasId ? <CourseGroups courseCanvasId={c.canvasId} groups={groups} /> : null
        ) : section === "grades" ? (
          <Grades graded={graded} model={data.grades as { weighted: boolean; groups: Group[] }} current={c.currentScore} />
        ) : section === "modules" ? (
          <Modules modules={data.modules as Module[]} canvasMap={new Map(work.map((a) => [String(a.canvasId), a.id]))} />
        ) : section === "pages" ? (
          (data.pages as Page[]).length ? (
            <ListCard inset={58}>
              {(data.pages as Page[]).map((p) => (
                <Row key={p.id} symbol="doc.text.fill" tile="#5AC8FA" title={p.title} onPress={() => router.push({ pathname: "/classes/page", params: { courseId: c.id, pageId: p.canvasId, title: p.title } } as never)} />
              ))}
            </ListCard>
          ) : (
            <EmptyState symbol="doc.text.fill" title="No pages" body="This class doesn't have any Canvas pages yet." />
          )
        ) : section === "files" ? (
          (data.files as File[]).length ? (
            <ListCard inset={58}>
              {(data.files as File[]).map((f) => (
                <Row key={f.id} symbol={/pdf/.test(f.contentType ?? "") ? "doc.text.fill" : /image/.test(f.contentType ?? "") ? "photo" : "doc.fill"} tile="#FF9500" title={f.displayName} subtitle={f.size ? sizeLabel(f.size) : undefined} accessory="external" onPress={() => openLink(f.url)} />
              ))}
            </ListCard>
          ) : (
            <EmptyState symbol="folder" title="No files" body="Files your teacher shares in Canvas show up here." />
          )
        ) : section === "people" ? (
          <People people={data.people as Person[]} />
        ) : (data.syllabus as string) ? (
          <Card>
            <RichText html={data.syllabus as string} />
          </Card>
        ) : (
          <EmptyState symbol="text.alignleft" title="No syllabus" body="Your teacher hasn't posted a syllabus in Canvas." />
        )}
      </ScrollView>
    </Backdrop>
  );
}

function sizeLabel(n: number) {
  return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
}

function Mini({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 1 }}>
      <T v="title3" c={color ?? "label"} style={[type.rounded, { fontWeight: "700" }]}>
        {String(value)}
      </T>
      <T v="caption" c="secondary">
        {label}
      </T>
    </View>
  );
}

function Modules({ modules, canvasMap }: { modules: Module[]; canvasMap: Map<string, string> }) {
  const t = useTheme();
  const [open, setOpen] = useState<string | null>(modules[0]?.id ?? null);
  if (!modules.length) return <EmptyState symbol="list.bullet.rectangle" title="No modules" body="This class doesn't use Canvas modules." />;
  return (
    <View style={{ gap: 10 }}>
      {modules.map((m) => {
        const isOpen = open === m.id;
        const done = m.items.filter((i) => i.completionDone).length;
        const req = m.items.filter((i) => i.completionRequirementType).length;
        return (
          <Card key={m.id} pad={0}>
            <Pressable
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
                setOpen(isOpen ? null : m.id);
              }}
              style={styles.moduleHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
            >
              <T v="headline" style={{ flex: 1 }} numberOfLines={2}>
                {m.name}
              </T>
              {req ? <T v="footnote" c="secondary" style={type.num}>{`${done}/${req}`}</T> : null}
              <Icon name={isOpen ? "chevron.up" : "chevron.down"} size={12} weight="bold" tintColor={t.tertiary} />
            </Pressable>
            {isOpen
              ? m.items.map((i) => {
                  const assignmentId = i.type === "Assignment" || i.type === "Quiz" || i.type === "Discussion" ? canvasMap.get(String(i.contentId)) : undefined;
                  const header = i.type === "SubHeader";
                  return (
                    <Pressable
                      key={i.moduleItemId}
                      disabled={header || (!assignmentId && !i.htmlUrl)}
                      onPress={() => (assignmentId ? router.push({ pathname: "/assignment/[id]", params: { id: assignmentId } }) : i.htmlUrl && openLink(i.htmlUrl))}
                      style={({ pressed }) => [styles.item, { borderTopColor: t.separator }, pressed && { backgroundColor: t.platter }]}
                    >
                      {header ? null : <Icon name={i.completionDone ? "checkmark.circle.fill" : i.type === "Assignment" ? "doc.text.fill" : i.type === "Quiz" ? "questionmark.circle" : i.type === "Page" ? "doc.fill" : i.type === "File" ? "paperclip" : i.type === "Discussion" ? "bubble.left.and.bubble.right.fill" : "link"} size={15} tintColor={i.completionDone ? t.green : t.secondary} />}
                      <T v={header ? "footnote" : "subhead"} c={header ? "secondary" : "label"} style={[{ flex: 1 }, header && { fontWeight: "700", letterSpacing: 0.4 }]} numberOfLines={2}>
                        {header ? i.title.toUpperCase() : i.title}
                      </T>
                      {!header && (assignmentId || i.htmlUrl) ? <Icon name={assignmentId ? "chevron.right" : "arrow.up.right"} size={11} weight="semibold" tintColor={t.tertiary} /> : null}
                    </Pressable>
                  );
                })
              : null}
          </Card>
        );
      })}
    </View>
  );
}

function People({ people }: { people: Person[] }) {
  const t = useTheme();
  const teachers = people.filter((p) => p.role === "teacher" || p.role === "ta");
  const students = people.filter((p) => !(p.role === "teacher" || p.role === "ta"));
  if (!people.length) return <EmptyState symbol="person.2.fill" title="No people" body="Canvas didn't share this class's roster." />;
  const row = (p: Person) => (
    <View key={p.id} style={styles.person}>
      {p.avatarUrl && !/avatar-50|default/.test(p.avatarUrl) ? (
        <Image source={{ uri: p.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, { backgroundColor: t.accentSoft, alignItems: "center", justifyContent: "center" }]}>
          <T v="subhead" c="accent" style={{ fontWeight: "700" }}>
            {p.name.slice(0, 1)}
          </T>
        </View>
      )}
      <T v="body" style={{ flex: 1 }} numberOfLines={1}>
        {p.name}
      </T>
      {p.role === "teacher" || p.role === "ta" ? <T v="footnote" c="secondary">{p.role === "ta" ? "TA" : "Teacher"}</T> : null}
    </View>
  );
  return (
    <>
      {teachers.length ? (
        <>
          <SectionHeader title="Teachers" />
          <ListCard inset={64}>{teachers.map(row)}</ListCard>
        </>
      ) : null}
      <SectionHeader title="Classmates" count={students.length} />
      <ListCard inset={64}>{students.slice(0, 200).map(row)}</ListCard>
    </>
  );
}

/** Grades, with the website's what-if: type a score for anything ungraded and see where you'd land. */
function Grades({ graded, model, current }: { graded: Assignment[]; model: { weighted: boolean; groups: Group[] }; current: number | null }) {
  const t = useTheme();
  const [whatIf, setWhatIf] = useState<Record<string, string>>({});
  const projected = useMemo(() => {
    if (!model?.groups?.length) return null;
    let wSum = 0;
    let acc = 0;
    let pts = 0;
    let got = 0;
    for (const g of model.groups) {
      let gp = 0;
      let gs = 0;
      for (const i of g.items) {
        if (i.excused || i.omit || !i.points) continue;
        const w = whatIf[i.id];
        const s = w !== undefined && w !== "" ? Number(w) : i.score;
        if (s == null || Number.isNaN(s)) continue;
        gp += i.points;
        gs += s;
      }
      pts += gp;
      got += gs;
      if (gp > 0 && g.weight) {
        wSum += g.weight;
        acc += (gs / gp) * g.weight;
      }
    }
    if (model.weighted) return wSum ? (acc / wSum) * 100 : null;
    return pts ? (got / pts) * 100 : null;
  }, [model, whatIf]);
  const changed = Object.values(whatIf).some((v) => v !== "");
  if (!model) return <ActivityIndicator />;
  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Ring value={(projected ?? current ?? 0) / 100} size={64} stroke={7} color={scoreColor(projected ?? current, t)}>
            <Text style={[type.subhead, type.rounded, { color: t.label, fontWeight: "700" }]}>{projected != null ? `${Math.round(projected * 10) / 10}%` : "–"}</Text>
          </Ring>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="caption2" c="secondary" style={{ fontWeight: "700", letterSpacing: 0.5 }}>
              {changed ? "WITH YOUR WHAT-IF SCORES" : "CURRENT GRADE"}
            </T>
            <T v="footnote" c="secondary">
              {model.weighted ? "Weighted by category, like Canvas." : "Total points, like Canvas."} Type a score below to see what it would do.
            </T>
          </View>
        </View>
        {changed ? (
          <Pressable onPress={() => setWhatIf({})} hitSlop={8} style={{ marginTop: 10, alignSelf: "flex-start" }}>
            <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
              Reset what-if scores
            </T>
          </Pressable>
        ) : null}
      </Card>
      {model.groups.map((g) => (
        <View key={g.id}>
          <SectionHeader title={g.name} count={g.weight ? undefined : g.items.length} />
          {g.weight ? <T v="footnote" c="secondary" style={{ marginTop: -6, marginBottom: 8, marginHorizontal: 4 }}>{`${g.weight}% of your grade`}</T> : null}
          <ListCard inset={16}>
            {g.items.map((i) => (
              <View key={i.id} style={styles.gradeItem}>
                <T v="subhead" style={{ flex: 1 }} numberOfLines={2}>
                  {i.name}
                </T>
                {i.excused ? (
                  <T v="footnote" c="secondary">
                    Excused
                  </T>
                ) : i.score != null ? (
                  <T v="subhead" c={i.points ? gradeColor(i.score / i.points, t) : "label"} style={[type.num, { fontWeight: "700" }]}>{`${trim(i.score)}/${trim(i.points ?? 0)}`}</T>
                ) : (
                  <View style={styles.whatIf}>
                    <TextInput
                      value={whatIf[i.id] ?? ""}
                      onChangeText={(v) => setWhatIf((w) => ({ ...w, [i.id]: v.replace(/[^0-9.]/g, "") }))}
                      placeholder="–"
                      placeholderTextColor={t.tertiary}
                      keyboardType="decimal-pad"
                      style={[type.subhead, styles.whatIfInput, { color: t.accent, backgroundColor: t.accentSoft }]}
                      accessibilityLabel={`What-if score for ${i.name}`}
                    />
                    <T v="subhead" c="secondary">{`/${trim(i.points ?? 0)}`}</T>
                  </View>
                )}
              </View>
            ))}
          </ListCard>
        </View>
      ))}
      {!model.groups.length && graded.length === 0 ? <EmptyState symbol="chart.bar.fill" title="No grades yet" /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  glow: { position: "absolute", top: -110, right: -90, width: 280, height: 280, borderRadius: 140 },
  hero: { flexDirection: "row", alignItems: "center", gap: 14 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  stats: { flexDirection: "row", marginTop: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  tabs: { gap: 8, paddingVertical: 14, paddingRight: 16 },
  moduleHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, minHeight: 56 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 48 },
  person: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  gradeItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 50 },
  whatIf: { flexDirection: "row", alignItems: "center", gap: 2 },
  whatIfInput: { minWidth: 48, textAlign: "center", borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 6, fontWeight: "700" },
});
