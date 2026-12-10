import { route } from "@/lib/api";
import { salesSummary } from "@/lib/services/merchant";

const csvCell = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET = route({}, async ({ req, db, user }) => {
  const days = Math.min(90, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 7));
  const s = await salesSummary(db, user.id, days);
  if (req.nextUrl.searchParams.get("format") === "csv") {
    const lines = ["Receipt,Date,Shop,Type,Customer,Amount (NGN),Fee (NGN),Note"].concat(
      s.items.map((t) =>
        [t.receiptNo, t.at, t.shop, t.kind, t.payer, (t.amountKobo / 100).toFixed(2), (t.feeKobo / 100).toFixed(2), t.note ?? ""].map(csvCell).join(","),
      ),
    );
    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="oaupass-sales-${days}d.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return s;
});
