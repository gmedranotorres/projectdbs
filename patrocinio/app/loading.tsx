// Shown while the page is being built for the first time after a refresh.
export default function Loading() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-20" role="status">
      <p className="font-display text-4xl text-accent">Patrocinio</p>
      <p className="mt-4 text-muted">Loading data jobs at employers that file visas…</p>
    </main>
  );
}
