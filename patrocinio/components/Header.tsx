import Link from "next/link";
import Account from "@/components/Account";
import Ocean from "@/components/Ocean";

const WAVE = "M0 60 Q150 15 300 60 T600 60 T900 60 T1200 60 T1500 60 T1800 60 T2100 60 T2400 60 V120 H0 Z";

// The deep-water header from the proposal, on every page; shorter than v1's,
// so each tab starts close to the top.
export default function Header() {
  return (
    <header className="hero hero-compact">
      <Ocean />
      <div className="rays" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-3xl items-start justify-between gap-4 px-4">
        <div>
          <Link href="/" className="font-display text-4xl leading-none tracking-[-0.02em] sm:text-5xl">Patrocinio</Link>
          <p className="mt-2 max-w-xl text-hero-muted">
            Data jobs at Chicago employers that file visas.{" "}
            <span className="text-aqua">Other fields and cities coming soon.</span>
          </p>
        </div>
        <Account />
      </div>
      <svg className="wave" viewBox="0 0 2400 120" preserveAspectRatio="none" aria-hidden="true"><path d={WAVE} /></svg>
      <svg className="wave two" viewBox="0 0 2400 120" preserveAspectRatio="none" aria-hidden="true"><path d={WAVE} /></svg>
    </header>
  );
}
