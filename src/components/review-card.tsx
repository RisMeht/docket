"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Star } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * The "rate Docket" window: five big stars that fill with a little pop, a
 * comment box that opens once you pick, and a thank-you. Happy reviewers get
 * a gentle nudge to say it on Product Hunt too (asking for a comment, never
 * an upvote). Used by the review broadcast and the admin preview.
 */

const LABELS = ["Tap a star", "Not for me", "Needs work", "It's okay", "Really good", "Love it"];
const PRODUCT_HUNT = "https://www.producthunt.com/products/docket-9";

export function ReviewCard({
  title,
  body,
  onSubmit,
  onClose,
  Title = "h2",
  required = false,
}: {
  title: string;
  body?: string;
  onSubmit?: (stars: number, comment: string, wish?: string) => Promise<boolean>;
  onClose?: () => void;
  Title?: React.ElementType;
  /** The rating check-in: no "Not now", and it also asks for one feature
   * the student would love. */
  required?: boolean;
}) {
  const reduce = useReducedMotion();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [wish, setWish] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const shown = hover || stars;
  const ready = !!stars && (!required || wish.trim().length >= 2);

  async function send() {
    if (!ready || sending) return;
    setSending(true);
    const ok = onSubmit ? await onSubmit(stars, comment.trim(), required ? wish.trim() : undefined) : true;
    setSending(false);
    if (ok) setDone(true);
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <div className="relative flex size-16 items-center justify-center">
          {!reduce &&
            [0, 1, 2, 3, 4, 5].map((i) => (
              <motion.span
                key={i}
                className="absolute text-[#f5b301]"
                initial={{ opacity: 1, x: 0, y: 0, scale: 0.6 }}
                animate={{ opacity: 0, x: Math.cos((i / 6) * Math.PI * 2) * 44, y: Math.sin((i / 6) * Math.PI * 2) * 44, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
              >
                <Star weight="bold" className="size-3.5" />
              </motion.span>
            ))}
          <motion.span
            initial={reduce ? false : { scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-[#ffd25e] to-[#f59e0b] text-white shadow-[0_10px_30px_-10px_rgba(245,158,11,0.7)]"
          >
            <Check className="size-7" />
          </motion.span>
        </div>
        <p className="text-[20px] font-semibold tracking-tight text-foreground">Thank you!</p>
        <p className="text-[14px] leading-relaxed text-foreground-muted">
          {required
            ? "Every answer lands on my list. The features people ask for most get built first."
            : stars >= 4
              ? "That means a lot. I read every review."
              : "Thanks for being honest. I read every review and I'll work on it."}
        </p>
        <div className="mt-2 flex w-full flex-col gap-2">
          {stars >= 4 && (
            <a
              href={PRODUCT_HUNT}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="glass-tint flex h-11 items-center justify-center rounded-full text-[14px] font-semibold text-accent-foreground"
            >
              Say it on Product Hunt too
            </a>
          )}
          <button onClick={onClose} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-[#ffd25e] to-[#f59e0b] text-white shadow-[0_10px_30px_-12px_rgba(245,158,11,0.8)]">
        <Star weight="bold" className="size-6" />
      </span>
      <Title className="text-[20px] font-semibold tracking-tight text-foreground">{title}</Title>
      {body && <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-foreground-muted">{body}</p>}

      <div className="mt-1 flex items-center gap-1.5" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= shown;
          return (
            <motion.button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(0)}
              onClick={() => setStars(n)}
              animate={reduce ? undefined : { scale: stars === n ? [1, 1.25, 1] : 1 }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              className="rounded-full p-1 outline-none transition-transform active:scale-90 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Star
                weight={on ? "bold" : "linear"}
                // The icon swaps outline/filled mid-press; without this the
                // press lands on a node that's gone and taps get dropped.
                className={cn("pointer-events-none size-9 transition-colors duration-150", on ? "text-[#f5b301] drop-shadow-[0_4px_10px_rgba(245,179,1,0.45)]" : "text-foreground-subtle/60")}
              />
            </motion.button>
          );
        })}
      </div>
      <p className={cn("h-5 text-[13px] font-semibold transition-colors", shown ? "text-foreground" : "text-foreground-subtle")}>{LABELS[shown]}</p>

      {required && (
        <div className="w-full text-left">
          <label htmlFor="rate-wish" className="mb-1.5 block px-1 text-[13px] font-semibold text-foreground">
            One feature you&apos;d love in Docket
          </label>
          <input
            id="rate-wish"
            value={wish}
            onChange={(e) => setWish(e.target.value)}
            maxLength={500}
            placeholder="e.g. a study timer, a grade goal for each class"
            className="glass-field h-11 w-full rounded-[14px] px-3.5 text-[14px] outline-none"
          />
        </div>
      )}

      <AnimatePresence initial={false}>
        {stars > 0 && (
          <motion.div
            key="comment"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="w-full overflow-hidden"
          >
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={required ? 2 : 3}
              maxLength={2000}
              placeholder={stars >= 4 ? "What do you like most? (optional)" : "What should I fix? (optional)"}
              className="glass-field mt-1 w-full resize-none rounded-[14px] px-3.5 py-2.5 text-left text-[14px] leading-relaxed outline-none"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-1 flex w-full flex-col gap-2">
        <button
          onClick={send}
          disabled={!ready || sending}
          className="glass-tint h-11 rounded-full text-[14px] font-semibold text-accent-foreground transition-opacity disabled:opacity-40"
        >
          {sending ? "Sending..." : required ? "Send" : "Send review"}
        </button>
        {required ? (
          <p className="text-[12px] text-foreground-subtle">{!stars ? "Pick a rating to keep going." : wish.trim().length < 2 ? "Name one feature to keep going." : "Takes a second. Thank you!"}</p>
        ) : (
          <button onClick={onClose} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
            Not now
          </button>
        )}
      </div>
    </div>
  );
}
