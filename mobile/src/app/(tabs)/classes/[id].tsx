import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, LayoutAnimation, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CourseCover } from "../../../components/course-cover";
import { useSettledDone } from "../../../components/check-circle";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { AssignmentRow } from "../../../components/rows";
import { RichText, openLink } from "../../../components/rich-text";
import { Card, Chip, EmptyState, Glass, ListCard, Ring, Row, SectionHeader, Skeleton, T } from "../../../components/ui";
import { useStore, isDone } from "../../../lib/store";
import { api } from "../../../lib/api";
import { dayDiff } from "../../../lib/dates";
import { className, gradeColor, isLate, trim } from "../../../lib/work";
import { scoreColor } from "../../../lib/grades";
import { radius, type, useTheme } from "../../../lib/theme";
import type { Assignment } from "../../../lib/types";

type Section = "work" | "grades" | "modules" | "pages" | "files" | "people" | "syllabus";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "work", label: "Work" },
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
  const { courses, assignments, refreshing, refresh } = useStore();
  const c = courses.find((x) => x.id === id);
  const [section, setSection] = useState<Section>(start ?? "work");
  const [data, setData] = useState<Partial<Record<Section, unknown>>>({});
  const [failed, setFailed] = useState<Partial<Record<Section, string>>>({});

  useEffect(() => {
    if (section === "work" || data[section] !== undefined) return;
    const path: Record<Exclude<Section, "work">, string> = {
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
  // Checked rows stay put while their strike draws, then slide to Completed.
  const settled = useSettledDone(work.filter(isDone).map((a) => a.id));
  const doneCount = work.filter(isDone).length;
  const byDue = (x: Assignment, y: Assignment) => (x.dueAt ?? "~").localeCompare(y.dueAt ?? "~");
  const late = work.filter((a) => !settled.has(a.id) && isLate(a)).sort(byDue);
  const open = work.filter((a) => !settled.has(a.id) && !isLate(a) && (!a.dueAt || dayDiff(a.dueAt) >= 0 || isDone(a))).sort(byDue).slice(0, 40);
  const finished = work.filter((a) => settled.has(a.id)).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? "")).slice(0, 40);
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
  const graded = work.filter((a) => a.score != null || a.grade).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
  const pick = (s: Section) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(200, "easeInEaseOut", "opacity"));
    setSection(s);
  };
  const loading = section !== "work" && data[section] === undefined && !failed[section];
  const grade = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : null);

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task for this class" onPress={() => router.push({ pathname: "/new-task", params: { courseId: c.id } })} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={styles.cover} accessible accessibilityLabel={`${className(c)}. ${doneCount} of ${work.length} done${grade ? `. Grade ${grade}` : ""}`}>
          <CourseCover seed={c.id} color={color} />
          <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 1 1">
            <Defs>
              <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.25" stopColor="#000" stopOpacity={0} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.5} />
              </LinearGradient>
            </Defs>
            <Rect width="1" height="1" fill="url(#shade)" />
          </Svg>
          <View style={styles.coverTop}>
            <View style={styles.coverChip}>
              <Text style={[type.footnote, { color: "#fff", fontWeight: "700" }]} numberOfLines={1}>{c.badgeLabel || c.courseCode || "Class"}</Text>
            </View>
            {grade ? (
              <View style={styles.coverChip}>
                <Text style={[type.headline, type.rounded, { color: "#fff" }]}>{grade}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.coverText}>
            <Text style={[type.largeTitle, styles.coverTitle]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">{className(c)}</Text>
            {c.name !== className(c) ? <Text style={[type.subhead, styles.coverSub]} numberOfLines={2}>{c.name}</Text> : null}
            <View style={styles.progress}>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${work.length ? Math.round((doneCount / work.length) * 100) : 0}%` }]} />
              </View>
              <Text style={[type.subhead, type.rounded, styles.coverSub]}>{`${doneCount}/${work.length} done`}</Text>
            </View>
          </View>
        </View>

        <Glass kind="chrome" r={26} style={styles.tabsBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {SECTIONS.map((x) => (
              <Chip key={x.id} label={x.label} on={section === x.id} color={color} onPress={() => pick(x.id)} />
            ))}
          </ScrollView>
        </Glass>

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
            {late.length ? <Checklist title="Missing" items={late} tone={t.red} /> : null}
            <Checklist title="Coming up" items={open} empty="Nothing coming up. New work from this class shows up here." />
            {finished.length ? <Checklist title="Completed" items={finished} collapsible /> : null}
          </>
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

/** One glass panel: a title row, then round-check rows that slide as they move. */
function Checklist({ title, items, tone, empty, collapsible }: { title: string; items: Assignment[]; tone?: string; empty?: string; collapsible?: boolean }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const [shut, setShut] = useState(!!collapsible);
  const layout = reduce ? undefined : LinearTransition.springify().damping(22).stiffness(260);
  const head = (
    <View style={styles.listHead}>
      <T v="title2" c={tone ? undefined : "label"} style={tone ? { color: tone } : undefined} accessibilityRole="header">{title}</T>
      <T v="headline" c="secondary" style={[type.num, { flex: 1 }]}>{items.length ? String(items.length) : ""}</T>
      {collapsible ? <Icon name={shut ? "chevron.down" : "chevron.up"} size={14} weight="semibold" tintColor={t.secondary} /> : null}
    </View>
  );
  return (
    <Animated.View layout={layout} style={{ marginTop: 24 }}>
      <Glass style={{ overflow: "hidden" }}>
        {collapsible ? (
          <Pressable onPress={() => setShut(!shut)} accessibilityRole="button" accessibilityState={{ expanded: !shut }} accessibilityLabel={`${title}, ${items.length}`}>
            {head}
          </Pressable>
        ) : (
          head
        )}
        {!shut && !items.length && empty ? <T v="subhead" c="secondary" style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{empty}</T> : null}
        {!shut
          ? items.map((a, i) => (
              <Animated.View key={a.id} layout={layout} entering={reduce ? undefined : FadeIn.duration(200)} exiting={reduce ? undefined : FadeOut.duration(140)}>
                <View style={{ height: StyleSheet.hairlineWidth, marginLeft: i === 0 ? 0 : 56, backgroundColor: t.separator }} />
                <AssignmentRow a={a} showDay hideClass />
              </Animated.View>
            ))
          : null}
      </Glass>
    </Animated.View>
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
                      <T v={header ? "footnote" : "subhead"} c={header ? "secondary" : "label"} style={[{ flex: 1 }, header && { fontWeight: "700" }]} numberOfLines={2}>
                        {i.title}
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
            <T v="caption2" c="secondary" style={{ fontWeight: "700" }}>
              {changed ? "With your what-if scores" : "Current grade"}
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
  cover: { minHeight: 280, borderRadius: 28, overflow: "hidden", borderCurve: "continuous", justifyContent: "space-between", marginTop: 8 },
  coverTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, gap: 8 },
  coverChip: { backgroundColor: "rgba(0,0,0,0.28)", borderRadius: 99, paddingHorizontal: 12, minHeight: 32, justifyContent: "center", maxWidth: "70%" },
  coverText: { padding: 20, paddingTop: 40, gap: 4 },
  coverTitle: { color: "#fff", fontWeight: "800", letterSpacing: -0.4, textShadowColor: "rgba(0,0,0,0.25)", textShadowRadius: 8 },
  coverSub: { color: "rgba(255,255,255,0.9)", fontWeight: "600" },
  progress: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.3)", overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: "#fff" },
  tabsBar: { marginTop: 24 },
  tabs: { gap: 8, padding: 8 },
  listHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, minHeight: 52 },
  moduleHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, minHeight: 56 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 48 },
  person: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  gradeItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 50 },
  whatIf: { flexDirection: "row", alignItems: "center", gap: 2 },
  whatIfInput: { minWidth: 48, textAlign: "center", borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 6, fontWeight: "700" },
});
