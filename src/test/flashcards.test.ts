import { describe, expect, it } from "vitest";
import { dueCards, makeCards, mastery, parseCards, review, type Deck } from "@/lib/flashcards";

describe("flashcards", () => {
  it("reads the common ways students write cards", () => {
    const cards = parseCards(["Mitosis: cell division", "- Osmosis - water through a membrane", "Photosynthesis = light to sugar", "ATP\tenergy currency", "Q: Capital of France?", "A: Paris", "just a heading"].join("\n"));
    expect(cards).toEqual([
      { front: "Mitosis", back: "cell division" },
      { front: "Osmosis", back: "water through a membrane" },
      { front: "Photosynthesis", back: "light to sugar" },
      { front: "ATP", back: "energy currency" },
      { front: "Capital of France?", back: "Paris" },
    ]);
  });
  it("moves cards through the boxes", () => {
    const [c] = makeCards([{ front: "a", back: "b" }]);
    const r1 = review(c!, true, "2026-11-24");
    expect(r1).toMatchObject({ box: 1, due: "2026-11-25" });
    const r2 = review(r1, true, "2026-11-25");
    expect(r2).toMatchObject({ box: 2, due: "2026-11-28" });
    expect(review(r2, false, "2026-11-28")).toMatchObject({ box: 0, due: "2026-11-28" });
  });
  it("knows what's due and how well you know a deck", () => {
    const cards = makeCards([{ front: "a", back: "b" }, { front: "c", back: "d" }]);
    const deck: Deck = { id: "d", title: "t", courseId: null, noteId: null, createdAt: "", studiedAt: null, cards: [{ ...cards[0]!, box: 3, due: "2026-12-01" }, cards[1]!] };
    expect(dueCards(deck, "2026-11-24")).toHaveLength(1);
    expect(mastery(deck)).toBe(0.5);
  });
});
