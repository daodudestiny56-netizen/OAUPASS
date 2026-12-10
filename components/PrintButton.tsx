"use client";

import { Button } from "./ui";

export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return (
    <Button onClick={() => window.print()} className="no-print">
      {label}
    </Button>
  );
}
