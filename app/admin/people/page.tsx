import { Badge } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { RoleForm } from "./RoleForm";

export const metadata = { title: "People" };
export const dynamic = "force-dynamic";

export default async function AdminPeople() {
  await requirePage("/admin/people", ["admin"]);
  const staff = (
    await (await getDb()).query<{ email: string; full_name: string; role: string }>(
      "select email, full_name, role from profiles where role <> 'student' order by role, email",
    )
  ).rows;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">People</h1>
        <p className="text-ink/65">Give TMC inspectors the checker role, or add another admin. They must have signed in once.</p>
      </div>
      <RoleForm />
      <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/10 bg-paper shadow-card">
        {staff.map((s) => (
          <li key={s.email} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0"><span className="block truncate font-semibold">{s.full_name}</span><span className="block truncate text-sm text-ink/60">{s.email}</span></span>
            <Badge tone={s.role === "admin" ? "green" : "gold"}>{s.role}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
