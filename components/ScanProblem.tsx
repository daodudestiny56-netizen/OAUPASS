import { IconX } from "./icons";
import { ButtonLink } from "./ui";

export function ScanProblem({ title, message }: { title: string; message: string }) {
  return (
    <div className="mt-8 animate-rise text-center">
      <span className="mx-auto grid size-20 place-items-center rounded-full border-2 border-ink bg-clay-soft text-clay">
        <IconX className="size-10" />
      </span>
      <h1 className="mt-4 text-3xl font-extrabold">{title}</h1>
      <p className="mx-auto mt-2 max-w-xs text-ink/70">{message}</p>
      <div className="mt-6 grid gap-3">
        <ButtonLink href="/pay" size="lg">Scan again</ButtonLink>
        <ButtonLink href="/home" variant="outline">Back home</ButtonLink>
      </div>
    </div>
  );
}
