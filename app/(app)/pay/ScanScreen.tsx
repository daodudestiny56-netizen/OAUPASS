"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Scanner } from "@/components/Scanner";
import { Alert, Button, Input, Label } from "@/components/ui";

/** Turn whatever the QR contained into one of our internal routes. Never navigates off-site. */
export function routeForScan(text: string): string | null {
  const t = text.trim();
  const m = /\/(p|c)\/([A-Za-z0-9._-]{2,80})(?:[/?#]|$)/.exec(t);
  if (m) return `/${m[1]}/${m[2]}`;
  if (/^[A-Za-z0-9-]{2,24}$/.test(t)) return `/p/${t.toUpperCase()}`; // a bare payee code
  if (/^[A-Za-z0-9-]{2,24}\.v\d{1,4}\.[A-Za-z0-9_-]{10}$/.test(t)) return `/p/${t}`;
  return null;
}

export function ScanScreen() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [noCamera, setNoCamera] = useState(false);

  function handle(text: string) {
    const to = routeForScan(text);
    if (!to) return setError("That QR code isn't an OAU Pass sticker.");
    router.push(to);
  }

  return (
    <div className="space-y-4">
      {!noCamera && <Scanner className="aspect-[3/4] w-full" onResult={handle} onUnavailable={() => setNoCamera(true)} />}
      {error && <Alert>{error}</Alert>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handle(code);
        }}
        className="rounded-3xl border border-ink/10 bg-paper p-4 shadow-card"
      >
        <Label htmlFor="code">{noCamera ? "Camera unavailable. Type the code on the sticker" : "Or type the code on the sticker"}</Label>
        <div className="flex gap-2">
          <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. M-0001 or BUS-14" autoCapitalize="characters" autoComplete="off" />
          <Button type="submit" disabled={code.trim().length < 2}>Go</Button>
        </div>
      </form>
    </div>
  );
}
