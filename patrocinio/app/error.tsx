"use client";

// Shown if the page can't be built, for example when the database can't be
// reached. Once a version has been built, Next keeps serving it instead.
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <p className="font-display text-4xl text-accent">Patrocinio</p>
      <h1 className="mt-6 text-2xl font-semibold">The jobs couldn’t be loaded right now.</h1>
      <p className="mt-2 text-muted">Nothing is wrong on your side. Try again in a minute.</p>
      <button onClick={reset} className="mt-6 min-h-11 rounded-full border border-accent px-6 font-semibold text-accent hover:bg-accent-soft">
        Try again
      </button>
    </main>
  );
}
