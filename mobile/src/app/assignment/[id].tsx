import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { Icon, type IconName } from "../../components/icon";
import { Card, GlassPill, ListCard, Pill, Platter, Ring, Row, SectionHeader, withAlpha } from "../../components/ui";
import { SubmissionFeedback } from "../../components/submission-feedback";
import { Empty } from "../../components/empty";
import { Backdrop } from "../../components/wallpaper";
import { useStore } from "../../lib/store";
import { api } from "../../lib/api";
import { dueLabel } from "../../lib/dates";
import { parseInstructions } from "../../lib/html";
import { canTurnIn } from "../../lib/submit";
import { className, gradeColor, isDone, isLate, isSubmitted, statusOf, submissionKind, trim } from "../../lib/work";
import { type, useTheme } from "../../lib/theme";

const stamp = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/*
 * One assignment, on its own page so long instructions have room. The top
 * card says what it is, when, and where it stands, with the one action that
 * matters; then the grade, the instructions, links and files, your work and
 * comments.
 */
export default function AssignmentScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { assignments, setAssignmentDone } = useStore();
  const a = assignments.find((x) => x.id === id);
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [reloading, setReloading] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ description: string | null }>(`/api/assignments/${id}`);
      setHtml(d.description);
      setFailed(false);
    } catch {
      setFailed(true);
      setHtml((h) => (h === undefined ? null : h));
    }
  }, [id]);

  useEffect(() => {
    let live = true;
    api<{ description: string | null }>(`/api/assignments/${id}`)
      .then((d) => live && setHtml(d.description))
      .catch(() => {
        if (!live) return;
        setFailed(true);
        setHtml(null);
      });
    return () => {
      live = false;
    };
  }, [id]);

  const doc = useMemo(() => parseInstructions(html), [html]);

  if (!a) {
    return (
      <Backdrop>
        <Empty symbol="questionmark.folder" title="Not in Docket anymore" body="Your teacher may have removed this assignment in Canvas." />
      </Backdrop>
    );
  }

  const done = isDone(a);
  const submitted = isSubmitted(a);
  const late = isLate(a);
  const turnIn = canTurnIn(a.submissionTypes);
  const graded = a.score != null || !!a.grade;
  const status = statusOf(a, t);
  const kind = submissionKind(a.submissionTypes);
  const color = a.course?.color ?? t.accent;
  const ratio = a.score != null && a.pointsPossible ? a.score / a.pointsPossible : null;

  const toggleDone = () => {
    Haptics.notificationAsync(done ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
    setAssignmentDone(a.id, !done).catch((e: Error) => Alert.alert("Couldn't update", e.message));
  };

  return (
    <Backdrop>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={reloading}
            onRefresh={async () => {
              setReloading(true);
              await load();
              setReloading(false);
            }}
          />
        }
      >
        <Card padded={false}>
          <View style={[styles.band, { backgroundColor: withAlpha(color, 0.12) }]} />
          <View style={styles.hero}>
            <View style={styles.classLine}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text numberOfLines={1} style={[type.subhead, { color: t.secondary, fontWeight: "600", flex: 1 }]}>
                {className(a.course)}
              </Text>
              {status ? <Pill label={status.label} color={status.color} symbol={status.symbol} /> : null}
            </View>
            <Text selectable style={[styles.title, { color: t.label }]}>
              {a.name}
            </Text>
            <View style={styles.dueLine}>
              <Icon name="clock" size={14} tintColor={late ? t.red : t.secondary} />
              <Text style={[type.callout, { color: late ? t.red : t.secondary, flex: 1 }]}>{dueLabel(a.dueAt)}</Text>
            </View>

            <Platter style={styles.facts}>
              <Fact symbol="star.fill" label="Points" value={a.pointsPossible != null ? trim(a.pointsPossible) : "None"} />
              <View style={[styles.factSep, { backgroundColor: t.separator }]} />
              <Fact symbol="arrow.up.doc" label="Turn in" value={kind ?? "In class"} />
              {a.lockAt ? (
                <>
                  <View style={[styles.factSep, { backgroundColor: t.separator }]} />
                  <Fact symbol="lock.fill" label="Closes" value={stamp.format(new Date(a.lockAt))} />
                </>
              ) : null}
            </Platter>

            {submitted && a.submittedAt ? (
              <View style={styles.dueLine}>
                <Icon name="checkmark.circle.fill" size={14} tintColor={t.green} />
                <Text style={[type.subhead, { color: t.green, fontWeight: "600" }]}>{`Turned in ${stamp.format(new Date(a.submittedAt))}`}</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              {turnIn ? (
                <GlassPill
                  prominent
                  symbol="arrow.up.doc"
                  title={submitted ? "Resubmit" : "Turn in"}
                  onPress={() => router.push({ pathname: "/turn-in/[id]", params: { id: a.id } })}
                  style={{ flex: 1 }}
                />
              ) : null}
              <GlassPill prominent={!turnIn && !done} symbol={done ? "arrow.uturn.backward" : "checkmark"} title={done ? "Not done" : "Mark done"} onPress={toggleDone} style={{ flex: 1 }} />
            </View>
          </View>
        </Card>

        {graded ? (
          <Card style={styles.gap}>
            <View style={styles.gradeRow}>
              <Ring size={64} stroke={7} progress={ratio ?? 1} color={ratio != null ? gradeColor(ratio, t) : t.accent}>
                <Text style={[type.subhead, type.rounded, { color: t.label, fontWeight: "700" }]}>{ratio != null ? `${Math.round(ratio * 100)}%` : "✓"}</Text>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>Grade</Text>
                <Text style={[styles.score, type.rounded, { color: t.label }]}>
                  {a.score != null ? trim(a.score) : a.grade}
                  {a.score != null && a.pointsPossible ? <Text style={[type.title3, { color: t.secondary }]}>{` / ${trim(a.pointsPossible)}`}</Text> : null}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title="Instructions" />
          <Card>
            {html === undefined ? (
              <View style={{ gap: 10 }}>
                {[0.92, 1, 0.7].map((w, i) => (
                  <View key={i} style={[styles.skeleton, { width: `${w * 100}%`, backgroundColor: t.fill }]} />
                ))}
              </View>
            ) : failed && !html ? (
              <View style={{ gap: 10 }}>
                <Text style={[type.body, { color: t.secondary }]}>{"Couldn't load the instructions. Pull down to try again."}</Text>
              </View>
            ) : doc.blocks.length === 0 ? (
              <Text style={[type.body, { color: t.secondary }]}>{"Your teacher didn't add instructions."}</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {doc.blocks.map((b, i) =>
                  b.kind === "h" ? (
                    <Text key={i} style={[type.headline, { color: t.label, marginTop: i ? 6 : 0 }]}>
                      {b.text}
                    </Text>
                  ) : b.kind === "li" ? (
                    <View key={i} style={styles.li}>
                      <View style={[styles.bullet, { backgroundColor: color }]} />
                      <Text selectable style={[type.body, styles.reading, { color: t.label, flex: 1 }]}>
                        {b.text}
                      </Text>
                    </View>
                  ) : (
                    <Text key={i} selectable style={[type.body, styles.reading, { color: t.label }]}>
                      {b.text}
                    </Text>
                  ),
                )}
              </View>
            )}
          </Card>
        </View>

        {doc.links.length ? (
          <View style={styles.section}>
            <SectionHeader title="Links and files" count={doc.links.length} />
            <ListCard inset={58}>
              {doc.links.map((l) => (
                <Row key={l.url} symbol={iconFor(l.url)} tile={tileFor(l.url)} title={l.label} subtitle={host(l.url)} accessory="external" onPress={() => WebBrowser.openBrowserAsync(l.url)} />
              ))}
            </ListCard>
          </View>
        ) : null}

        {submitted || graded ? (
          <View style={styles.section}>
            <SubmissionFeedback assignmentId={a.id} />
          </View>
        ) : null}

        {a.htmlUrl ? (
          <View style={styles.section}>
            <ListCard inset={58}>
              <Row symbol="safari.fill" tile="#E66000" title="Open in Canvas" accessory="external" onPress={() => WebBrowser.openBrowserAsync(a.htmlUrl!)} />
            </ListCard>
          </View>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

function Fact({ symbol, label, value }: { symbol: IconName; label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.factLabel}>
        <Icon name={symbol} size={11} tintColor={t.tertiary} />
        <Text style={[type.caption2, { color: t.tertiary }]}>{label}</Text>
      </View>
      <Text numberOfLines={1} style={[type.subhead, type.num, { color: t.label, fontWeight: "600" }]}>
        {value}
      </Text>
    </View>
  );
}

function host(url: string): string | undefined {
  const m = /^https?:\/\/([^/]+)/i.exec(url);
  return m ? m[1].replace(/^www\./, "") : undefined;
}

function iconFor(url: string): IconName {
  if (/\.(pdf|docx?|pptx?|xlsx?)(\?|$)/i.test(url) || /\/files\//.test(url)) return "doc.fill";
  return "link";
}

function tileFor(url: string): string {
  if (/docs\.google|drive\.google/.test(url)) return "#1a73e8";
  if (/\.(pdf)(\?|$)/i.test(url)) return "#e5484d";
  if (/\/files\//.test(url)) return "#007AFF";
  return "#8E8E93";
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60, paddingTop: 4 },
  band: { position: "absolute", top: 0, left: 0, right: 0, height: 120 },
  hero: { padding: 18, gap: 10 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  title: { fontSize: 26, fontWeight: "700", letterSpacing: -0.4, lineHeight: 31 },
  dueLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  facts: { flexDirection: "row", alignItems: "stretch", paddingVertical: 10, marginTop: 4 },
  fact: { flex: 1, gap: 3, paddingHorizontal: 4 },
  factLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  factSep: { width: StyleSheet.hairlineWidth, marginHorizontal: 8 },
  actions: { flexDirection: "row", gap: 10, marginTop: 6 },
  gap: { marginTop: 14 },
  section: { marginTop: 22 },
  gradeRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  score: { fontSize: 30, fontWeight: "700", letterSpacing: -0.4 },
  skeleton: { height: 14, borderRadius: 7 },
  li: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 10 },
  reading: { lineHeight: 25 },
});
