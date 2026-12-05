import { useCallback, useEffect, useState } from "react";
import { Alert, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { Bar, Card, EmptyState, Glass, GlassButton, IconButton, PressScale, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { playSound } from "../../../lib/sound";
import { radius, useTheme } from "../../../lib/theme";

type FCard = { id: string; front: string; back: string; box: number; due: string | null };
type Deck = { id: string; title: string; courseId: string | null; noteId: string | null; createdAt: string; studiedAt: string | null; cards: FCard[] };
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const today = () => new Date().toISOString().slice(0, 10);
const dueCards = (d: Deck) => d.cards.filter((c) => !c.due || c.due <= today());

/** Flashcards on the website's spaced-repetition decks: study what's due,
 * flip, mark right or wrong, and the server reschedules each card. */
export default function Flashcards() {
  const t = useTheme();
  const { courses } = useStore();
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [study, setStudy] = useState<Deck | null>(null);
  const [edit, setEdit] = useState<Deck | null>(null);
  const load = useCallback(() => {
    api<{ decks: Deck[] }>("/api/flashcards").then((r) => setDecks(r.decks)).catch(() => setDecks((d) => d ?? []));
  }, []);
  useEffect(load, [load]);

  const blank = (): Deck => ({ id: uid(), title: "", courseId: null, noteId: null, createdAt: new Date().toISOString(), studiedAt: null, cards: [{ id: uid(), front: "", back: "", box: 0, due: null }] });

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Flashcards" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New deck" onPress={() => setEdit(blank())} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {decks === null ? (
          <Card style={{ gap: 10 }}>
            <Skeleton width="50%" />
            <Skeleton width="30%" height={12} />
          </Card>
        ) : decks.length === 0 ? (
          <EmptyState symbol="rectangle.stack" title="No decks yet" body="Make a deck here, or turn any note into cards from Notes." action="New deck" onAction={() => setEdit(blank())} />
        ) : (
          decks.map((d) => {
            const due = dueCards(d).length;
            const mastered = d.cards.filter((c) => c.box >= 4).length;
            const c = courses.find((x) => x.id === d.courseId);
            return (
              <PressScale key={d.id} onPress={() => (due ? setStudy(d) : setEdit(d))} onLongPress={() => setEdit(d)} style={{ marginBottom: 10 }} accessibilityRole="button" accessibilityLabel={`${d.title}, ${d.cards.length} cards, ${due} due`}>
                <Glass r={radius.lg} interactive style={styles.deck}>
                  <View style={[styles.stack, { backgroundColor: c?.color ?? t.accent }]}>
                    <Icon name="rectangle.stack.fill" size={20} tintColor="#fff" />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T v="headline" numberOfLines={1}>{d.title}</T>
                    <T v="footnote" c="secondary">{`${d.cards.length} cards${c ? `  ·  ${c.name}` : ""}`}</T>
                    <Bar value={d.cards.length ? mastered / d.cards.length : 0} color={t.green} height={4} />
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    {due ? <T v="subhead" c="accent" style={{ fontWeight: "800" }}>{`${due} due`}</T> : <Icon name="checkmark.circle.fill" size={18} tintColor={t.green} />}
                    <Pressable onPress={() => setEdit(d)} hitSlop={10} accessibilityLabel={`Edit ${d.title}`}>
                      <T v="caption" c="secondary">Edit</T>
                    </Pressable>
                  </View>
                </Glass>
              </PressScale>
            );
          })
        )}
      </ScrollView>
      {study ? <Study deck={study} onClose={(next) => { setStudy(null); if (next) setDecks(next); }} /> : null}
      {edit ? <Editor deck={edit} isNew={!decks?.some((d) => d.id === edit.id)} onClose={(next) => { setEdit(null); if (next) setDecks(next); }} /> : null}
    </Backdrop>
  );
}

function Study({ deck, onClose }: { deck: Deck; onClose: (decks?: Deck[]) => void }) {
  const t = useTheme();
  const [queue] = useState(() => dueCards(deck));
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<{ cardId: string; right: boolean }[]>([]);
  const [spin] = useState(() => new Animated.Value(0));
  const card = queue[i];

  const flip = () => {
    Haptics.selectionAsync();
    Animated.spring(spin, { toValue: flipped ? 0 : 1, useNativeDriver: true, speed: 14, bounciness: 4 }).start();
    setFlipped(!flipped);
  };
  const mark = async (right: boolean) => {
    Haptics.impactAsync(right ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Rigid);
    if (right) playSound("sound-pop");
    const next = [...results, { cardId: card.id, right }];
    setResults(next);
    spin.setValue(0);
    setFlipped(false);
    if (i + 1 < queue.length) return setI(i + 1);
    try {
      const r = await api<{ decks: Deck[] }>("/api/flashcards", { method: "POST", json: { type: "review", deckId: deck.id, results: next } });
      onClose(r.decks);
    } catch {
      onClose();
    }
  };
  const front = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const back = spin.interpolate({ inputRange: [0, 1], outputRange: ["180deg", "360deg"] });

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => onClose()}>
      <View style={[styles.sheet, { backgroundColor: t.solid }]}>
        <View style={styles.bar}>
          <T v="headline" style={{ flex: 1 }} numberOfLines={1}>{deck.title}</T>
          <T v="subhead" c="secondary">{`${i + 1} of ${queue.length}`}</T>
          <IconButton symbol="xmark" label="Stop" onPress={() => onClose()} size={40} />
        </View>
        <Bar value={i / queue.length} color={t.accent} height={4} />
        {card ? (
          <>
            <Pressable onPress={flip} style={styles.cardWrap} accessibilityRole="button" accessibilityLabel={flipped ? `Answer: ${card.back}` : `Question: ${card.front}. Tap to flip`}>
              <Animated.View style={[styles.face, { backgroundColor: t.card, borderColor: t.cardBorder, transform: [{ perspective: 900 }, { rotateY: front }] }]}>
                <T v="caption2" c="tertiary" style={styles.faceLabel}>QUESTION</T>
                <T v="title2" style={{ textAlign: "center" }}>{card.front}</T>
              </Animated.View>
              <Animated.View style={[styles.face, styles.backFace, { backgroundColor: t.accentSoft, borderColor: t.cardBorder, transform: [{ perspective: 900 }, { rotateY: back }] }]}>
                <T v="caption2" c="tertiary" style={styles.faceLabel}>ANSWER</T>
                <T v="title3" style={{ textAlign: "center" }}>{card.back}</T>
              </Animated.View>
            </Pressable>
            {flipped ? (
              <View style={styles.marks}>
                <GlassButton title="Still learning" symbol="arrow.uturn.backward" onPress={() => mark(false)} style={{ flex: 1 }} />
                <GlassButton prominent title="Got it" symbol="checkmark" onPress={() => mark(true)} style={{ flex: 1 }} />
              </View>
            ) : (
              <T v="footnote" c="secondary" style={{ textAlign: "center", marginTop: 20 }}>Tap the card to see the answer.</T>
            )}
          </>
        ) : null}
      </View>
    </Modal>
  );
}

function Editor({ deck, isNew, onClose }: { deck: Deck; isNew: boolean; onClose: (decks?: Deck[]) => void }) {
  const t = useTheme();
  const [d, setD] = useState(deck);
  const [busy, setBusy] = useState(false);
  const set = (id: string, patch: Partial<FCard>) => setD({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const ready = d.title.trim() && d.cards.some((c) => c.front.trim() && c.back.trim());
  const save = async () => {
    setBusy(true);
    try {
      const cards = d.cards.filter((c) => c.front.trim() && c.back.trim());
      const r = await api<{ decks: Deck[] }>("/api/flashcards", { method: "POST", json: { type: "save", deck: { ...d, title: d.title.trim(), cards } } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose(r.decks);
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };
  const remove = () =>
    Alert.alert("Delete this deck?", "Its cards and progress go too.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => api<{ decks: Deck[] }>("/api/flashcards", { method: "POST", json: { type: "delete", id: d.id } }).then((r) => onClose(r.decks)).catch(() => onClose()) },
    ]);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => onClose()}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: t.solid }}>
        <View style={[styles.bar, { paddingHorizontal: 16 }]}>
          <IconButton symbol="xmark" label="Cancel" onPress={() => onClose()} size={40} />
          <T v="headline" style={{ flex: 1, textAlign: "center" }}>{isNew ? "New deck" : "Edit deck"}</T>
          <GlassButton small prominent title="Save" busy={busy} disabled={!ready} onPress={save} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 12 }} keyboardShouldPersistTaps="handled">
          <TextInput value={d.title} onChangeText={(v) => setD({ ...d, title: v })} placeholder="Deck name" placeholderTextColor={t.tertiary} style={[styles.title, { color: t.label }]} maxLength={120} autoFocus={isNew} />
          {d.cards.map((c, k) => (
            <Card key={c.id} pad={0}>
              <View style={[styles.cardHead, { borderBottomColor: t.separator }]}>
                <T v="caption" c="secondary" style={{ flex: 1, fontWeight: "700" }}>{`CARD ${k + 1}`}</T>
                <Pressable onPress={() => setD({ ...d, cards: d.cards.filter((x) => x.id !== c.id) })} hitSlop={10} accessibilityLabel={`Remove card ${k + 1}`}>
                  <Icon name="minus.circle" size={18} tintColor={t.red} />
                </Pressable>
              </View>
              <TextInput value={c.front} onChangeText={(v) => set(c.id, { front: v })} placeholder="Question" placeholderTextColor={t.tertiary} multiline style={[styles.field, { color: t.label, borderBottomColor: t.separator, borderBottomWidth: StyleSheet.hairlineWidth }]} />
              <TextInput value={c.back} onChangeText={(v) => set(c.id, { back: v })} placeholder="Answer" placeholderTextColor={t.tertiary} multiline style={[styles.field, { color: t.label }]} />
            </Card>
          ))}
          <GlassButton symbol="plus" title="Add card" onPress={() => setD({ ...d, cards: [...d.cards, { id: uid(), front: "", back: "", box: 0, due: null }] })} />
          {!isNew ? <GlassButton destructive symbol="trash" title="Delete deck" onPress={remove} style={{ marginTop: 10 }} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  deck: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  stack: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  sheet: { flex: 1, padding: 16, gap: 12 },
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 6 },
  cardWrap: { flex: 1, maxHeight: 420, marginTop: 20 },
  face: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 28, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, padding: 26, alignItems: "center", justifyContent: "center", backfaceVisibility: "hidden" },
  backFace: {},
  faceLabel: { position: "absolute", top: 18, fontWeight: "800", letterSpacing: 0.8 },
  marks: { flexDirection: "row", gap: 10, marginTop: 20 },
  title: { fontSize: 24, fontWeight: "800" },
  cardHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  field: { paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, minHeight: 48 },
});
