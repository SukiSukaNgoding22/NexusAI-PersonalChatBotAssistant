import { useEffect, useState } from "react";

interface HomePageProps {
  userName: string;
  reduceMotion?: boolean;
}

const LINE_1 = "Beyond";
const LINE_2 = "Intelligence.";
const LINE_3 = "Beyond Limits.";
const END_L1 = LINE_1.length;
const END_L2 = END_L1 + LINE_2.length;
const TOTAL_CHARS = END_L2 + LINE_3.length;

export function HomePage({ userName, reduceMotion = false }: HomePageProps) {
  const prefersReduced =
    reduceMotion ||
    (typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const [typedCount, setTypedCount] = useState(() => (prefersReduced ? TOTAL_CHARS : 0));
  const [caretVisible, setCaretVisible] = useState(() => !prefersReduced);

  useEffect(() => {
    if (prefersReduced) {
      setTypedCount(TOTAL_CHARS);
      setCaretVisible(false);
      return;
    }

    setTypedCount(0);
    setCaretVisible(true);
    let current = 0;
    let timer = 0;
    let hideTimer = 0;

    const step = () => {
      current += 1;
      setTypedCount(current);
      if (current >= TOTAL_CHARS) {
        // Beri jeda sejenak sambil berkedip sebelum kursor "|" memudar hilang
        hideTimer = window.setTimeout(() => setCaretVisible(false), 900);
        return;
      }

      // Jeda dramatis setelah selesai mengetik "Intelligence." sebelum lanjut ke "Beyond Limits."
      const delay = current === END_L2 ? 750 : current === END_L1 ? 140 : 46;
      timer = window.setTimeout(step, delay);
    };

    timer = window.setTimeout(step, 520);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
    };
  }, [prefersReduced]);

  const l1Count = Math.min(typedCount, LINE_1.length);
  const l2Count = Math.max(0, Math.min(typedCount - END_L1, LINE_2.length));
  const l3Count = Math.max(0, typedCount - END_L2);
  const isDone = typedCount >= TOTAL_CHARS;
  const isPausedOrDone = typedCount === END_L2 || isDone;
  const activeLine = typedCount < END_L1 ? 1 : typedCount <= END_L2 ? 2 : 3;

  const caret = !prefersReduced ? (
    <span
      aria-hidden
      className={`ml-0.5 inline-block h-[0.82em] w-[2px] translate-y-[0.06em] rounded-full bg-gradient-to-b from-violet-200 via-violet-400 to-fuchsia-400 shadow-[0_0_12px_rgba(167,139,250,0.9)] transition-opacity duration-300 ${
        caretVisible ? (isPausedOrDone ? "nx-caret opacity-100" : "opacity-100") : "opacity-0"
      }`}
    />
  ) : null;

  return (
    <section className="pointer-events-none relative z-10 flex h-full max-w-[44rem] flex-col px-7 py-8 sm:px-12 sm:py-12 lg:px-20 lg:py-16">
      <header className="nx-rise" style={{ animationDelay: ".4s" }}>
        <p className="flex items-center gap-2.5 text-xs font-medium tracking-[0.3em] text-violet-300/90">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_12px_3px_rgba(167,139,250,.8)]" />
          NEXUS AI
        </p>
        <h1 className="mt-5 text-2xl font-light tracking-tight text-white sm:text-3xl">
          Welcome back, {userName}
        </h1>
      </header>

      <div className="my-auto pb-16 sm:pb-12">
        <div
          aria-label={`${LINE_1} ${LINE_2} ${LINE_3}`}
          className="relative text-[2.6rem] font-extralight leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl"
        >
          {/* Ghost text 3 baris untuk menjaga posisi vertikal stabil tanpa bergeser */}
          <p aria-hidden className="invisible select-none">
            {LINE_1}
            <br />
            {LINE_2}
            <br />
            {LINE_3}
          </p>

          <p aria-hidden className="absolute inset-0">
            <span>
              {LINE_1.slice(0, l1Count)
                .split("")
                .map((ch, i) => (
                  <span key={`l1-${i}`} className="nx-char-fade">
                    {ch}
                  </span>
                ))}
            </span>
            {activeLine === 1 && caret}
            <br />
            <span>
              {LINE_2.slice(0, l2Count)
                .split("")
                .map((ch, i) => (
                  <span key={`l2-${i}`} className="nx-char-fade">
                    {ch}
                  </span>
                ))}
            </span>
            {activeLine === 2 && caret}
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-white bg-clip-text text-transparent">
              {LINE_3.slice(0, l3Count)
                .split("")
                .map((ch, i) => (
                  <span key={`l3-${i}`} className="nx-char-fade">
                    {ch}
                  </span>
                ))}
            </span>
            {activeLine === 3 && caret}
          </p>
        </div>
      </div>
    </section>
  );
}
