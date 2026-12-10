import { LogoMark } from "./Logo";
import { CATEGORY_LABEL } from "./ui";

/** A printable payee sticker. The QR is server-generated SVG of our own signed URL. */
export function StickerCard({
  name,
  code,
  category,
  kind,
  svg,
  route,
}: {
  name: string;
  code: string;
  category: string | null;
  kind: string;
  svg: string;
  route?: string | null;
}) {
  return (
    <div className="break-inside-avoid overflow-hidden rounded-3xl border-2 border-ink bg-white text-center text-ink print:rounded-none">
      <div className="adire flex items-center justify-center gap-2 py-3 text-white">
        <LogoMark className="size-8" />
        <span className="font-display text-xl font-extrabold">OAU <span className="text-gold-400">Pass</span></span>
      </div>
      <div className="px-4 pb-4 pt-3">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/55">
          {kind === "transport" ? "Shuttle" : (CATEGORY_LABEL[category ?? "other"] ?? "Shop")}
        </p>
        <p className="font-display text-3xl font-extrabold leading-tight">{name}</p>
        {route && <p className="text-sm text-ink/70">{route}</p>}
        <div className="mx-auto my-3 aspect-square w-48 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="font-display text-2xl font-extrabold">Scan to pay</p>
        <p className="mt-0.5 text-sm font-semibold text-ink/65">
          Open OAU Pass, tap Scan. Code <span className="font-display font-bold text-ink">{code}</span>
        </p>
      </div>
    </div>
  );
}
