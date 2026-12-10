/** A static picture of the Live Pass, used on the landing page. */
export function PassPreview() {
  return (
    <div aria-hidden className="relative mx-auto w-64 rotate-3 select-none">
      <div className="absolute -inset-2 rounded-[2rem] bg-gold-500/30 blur-xl" />
      <div className="relative overflow-hidden rounded-[1.75rem] border-2 border-ink bg-[#2563eb] p-5 text-white shadow-[0_6px_0_0_#0f1f17]">
        <div className="flex items-center justify-between text-xs font-bold tracking-widest text-white/80">
          <span>OAU PASS</span>
          <span className="tnum">10:42:07</span>
        </div>
        <div className="mt-4 grid size-14 place-items-center rounded-full bg-white text-[#16a34a]">
          <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <p className="mt-3 font-display text-4xl font-extrabold leading-none">PAID</p>
        <p className="mt-4 font-display text-6xl font-extrabold leading-none">BUS 14</p>
        <p className="mt-1 text-sm font-semibold text-white/85">Mayfair to Campus</p>
        <div className="mt-5 rounded-xl bg-white/15 p-3">
          <p className="text-[10px] font-bold tracking-widest text-white/75">TODAY&apos;S CODE</p>
          <p className="font-display text-2xl font-extrabold">BLUE · MANGO</p>
        </div>
      </div>
    </div>
  );
}
