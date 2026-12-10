interface HomePageProps {
  userName: string;
}

export function HomePage({ userName }: HomePageProps) {
  return (
    <section className="pointer-events-none relative z-10 flex h-full max-w-[44rem] flex-col px-7 py-8 sm:px-12 sm:py-12 lg:px-20 lg:py-16">
      <header className="nx-rise" style={{ animationDelay: ".5s" }}>
        <p className="flex items-center gap-2.5 text-xs font-medium tracking-[0.3em] text-violet-300/90">
          <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_12px_3px_rgba(167,139,250,.8)]" />
          NEXUS AI
        </p>
        <h1 className="mt-5 text-2xl font-light tracking-tight text-white sm:text-3xl">
          Welcome back, {userName}
        </h1>
      </header>

      <div className="my-auto pb-16 sm:pb-12">
        <p
          className="nx-rise text-[2.6rem] font-extralight leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl"
          style={{ animationDelay: ".8s" }}
        >
          Beyond Intelligence.
          <br />
          <span className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-white bg-clip-text text-transparent">
            Beyond Limits.
          </span>
        </p>
      </div>
    </section>
  );
}
