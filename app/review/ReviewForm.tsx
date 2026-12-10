"use client";

import Link from "next/link";
import { useState } from "react";
import { StarInput } from "@/components/Stars";
import { Alert, Button, Input, Label } from "@/components/ui";
import { IconCheck } from "@/components/icons";
import { api } from "@/lib/client";
import { cx } from "@/lib/cx";

const ROLES = [
  { id: "student", label: "OAU student" },
  { id: "vendor", label: "Vendor / seller" },
  { id: "driver_tmc", label: "Driver or TMC" },
  { id: "other", label: "Someone else" },
] as const;
const DEVICES = [
  { id: "android", label: "Android" },
  { id: "iphone", label: "iPhone" },
  { id: "laptop", label: "Laptop" },
  { id: "other", label: "Other" },
] as const;
const WOULD = [
  { id: "yes", label: "Yes, definitely" },
  { id: "maybe", label: "Maybe" },
  { id: "no", label: "Not really" },
] as const;

const QUESTIONS = [
  { key: "ratingOverall", label: "Overall, how was it?" },
  { key: "ratingEase", label: "How easy was it to use?" },
  { key: "ratingSpeed", label: "How fast did payments feel?" },
  { key: "ratingTrust", label: "Would you trust it with your money?" },
] as const;

function Chips<T extends string>({ value, onChange, options, label }: { value: T | ""; onChange: (v: T) => void; options: readonly { id: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "h-11 rounded-2xl border px-4 text-sm font-bold transition",
            value === o.id ? "border-ink bg-ife-700 text-white shadow-pop" : "border-ink/25 bg-paper hover:bg-ife-50",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ReviewForm() {
  const [f, setF] = useState({
    name: "", testerRole: "" as (typeof ROLES)[number]["id"] | "", device: "" as (typeof DEVICES)[number]["id"] | "",
    ratingOverall: 0, ratingEase: 0, ratingSpeed: 0, ratingTrust: 0,
    wouldUse: "" as (typeof WOULD)[number]["id"] | "", liked: "", improve: "", contact: "", quoteOk: false, website: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!f.testerRole) return setError("Tell us who you are (student, vendor, driver or someone else).");
    if (!f.ratingOverall || !f.ratingEase || !f.ratingSpeed || !f.ratingTrust) return setError("Please rate all four questions.");
    if (!f.wouldUse) return setError("Tell us whether you'd use OAU Pass.");
    setBusy(true);
    try {
      await api("/api/feedback", {
        body: {
          name: f.name || undefined,
          testerRole: f.testerRole,
          ratingOverall: f.ratingOverall, ratingEase: f.ratingEase, ratingSpeed: f.ratingSpeed, ratingTrust: f.ratingTrust,
          wouldUse: f.wouldUse,
          liked: f.liked || undefined,
          improve: f.improve || undefined,
          device: f.device || undefined,
          contact: f.contact || undefined,
          quoteOk: f.quoteOk,
          website: f.website || undefined,
        },
      });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your review. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="animate-rise rounded-3xl border border-ink bg-paper p-8 text-center shadow-[0_4px_0_0_#0f1f17]">
        <span className="mx-auto grid size-20 place-items-center rounded-full border-2 border-ink bg-ife-600 text-white"><IconCheck className="size-10" /></span>
        <h2 className="mt-4 text-4xl font-extrabold">Thank you!</h2>
        <p className="mt-2 text-ink/70">Your review was saved. It will help us make OAU Pass better for everyone on campus.</p>
        <div className="mt-6 grid gap-3">
          <Link href="/" className="flex h-12 items-center justify-center rounded-2xl border border-ink bg-ife-700 font-bold text-white shadow-pop">Back to OAU Pass</Link>
          <button onClick={() => { setDone(false); setF((x) => ({ ...x, ratingOverall: 0, ratingEase: 0, ratingSpeed: 0, ratingTrust: 0, liked: "", improve: "", wouldUse: "" })); }} className="h-11 font-bold text-ife-700">
            Submit another review
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-3xl border border-ink/10 bg-paper p-5 shadow-card">
      <div>
        <Label htmlFor="name">Your first name <span className="font-normal text-ink/50">(optional)</span></Label>
        <Input id="name" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ayo" autoComplete="given-name" />
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-ink/80">I am a…</p>
        <Chips label="Who you are" value={f.testerRole} onChange={(v) => setF({ ...f, testerRole: v })} options={ROLES} />
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-ink/80">I tested on <span className="font-normal text-ink/50">(optional)</span></p>
        <Chips label="Device" value={f.device} onChange={(v) => setF({ ...f, device: v })} options={DEVICES} />
      </div>

      <div className="space-y-4">
        {QUESTIONS.map((q) => (
          <div key={q.key}>
            <p className="mb-1 text-sm font-semibold text-ink/80">{q.label}</p>
            <StarInput label={q.label} value={f[q.key]} onChange={(v) => setF({ ...f, [q.key]: v })} />
          </div>
        ))}
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-ink/80">Would you use OAU Pass on campus?</p>
        <Chips label="Would you use it" value={f.wouldUse} onChange={(v) => setF({ ...f, wouldUse: v })} options={WOULD} />
      </div>

      <div>
        <Label htmlFor="liked">What did you like most?</Label>
        <textarea id="liked" rows={3} maxLength={1000} value={f.liked} onChange={(e) => setF({ ...f, liked: e.target.value })}
          className="w-full rounded-2xl border border-ink/25 bg-paper p-4 text-base outline-none focus:border-ife-600 focus:ring-4 focus:ring-ife-200" placeholder="e.g. Paying took two seconds" />
      </div>
      <div>
        <Label htmlFor="improve">What should we fix or add?</Label>
        <textarea id="improve" rows={3} maxLength={1000} value={f.improve} onChange={(e) => setF({ ...f, improve: e.target.value })}
          className="w-full rounded-2xl border border-ink/25 bg-paper p-4 text-base outline-none focus:border-ife-600 focus:ring-4 focus:ring-ife-200" placeholder="Anything confusing, slow or missing" />
      </div>

      <div>
        <Label htmlFor="contact">WhatsApp or email <span className="font-normal text-ink/50">(optional, only so we can follow up)</span></Label>
        <Input id="contact" maxLength={120} value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={f.quoteOk} onChange={(e) => setF({ ...f, quoteOk: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-ife-700" />
        <span>You may quote my comment (with just my first name) on the OAU Pass website and in the hackathon submission.</span>
      </label>

      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label>
      </div>

      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>Send my review</Button>
      <p className="text-center text-xs text-ink/50">We never show your contact details publicly.</p>
    </form>
  );
}
