import type { Db } from "../db";
import type { Queryable } from "../db";
import { env } from "../env";
import type { User } from "../auth";
import { createVirtualAccount, NovacError } from "../novac";

const COLS = "id, email, full_name, phone, matric_no, role, onboarded, is_demo";

/** Find or create a user (and their wallet) by verified email. */
export async function upsertUser(
  db: Db,
  i: { email: string; name: string; googleSub?: string; demo?: boolean; role?: User["role"] },
): Promise<User> {
  const email = i.email.trim().toLowerCase();
  const isAdmin = env.adminEmails.includes(email);
  return db.tx(async (q: Queryable) => {
    const r = await q.query<User>(
      `insert into profiles (email, google_sub, full_name, is_demo, role)
         values ($1, $2, $3, $4, $5)
       on conflict (email) do update set
         google_sub = coalesce(profiles.google_sub, excluded.google_sub),
         role = case when $6 then 'admin' else profiles.role end
       returning ${COLS}`,
      [email, i.googleSub ?? null, i.name.trim().slice(0, 80) || email, i.demo ?? false, isAdmin ? "admin" : (i.role ?? "student"), isAdmin],
    );
    const user = r.rows[0];
    await q.query(
      "insert into wallets (owner_kind, owner_id) values ('user', $1) on conflict (owner_kind, owner_id) do nothing",
      [user.id],
    );
    return user;
  });
}

export async function completeOnboarding(
  db: Db,
  user: User,
  i: { fullName: string; phone: string; matricNo?: string },
): Promise<User> {
  const phone = i.phone.replace(/^(\+234|234)/, "0");
  const r = await db.query<User>(
    `update profiles set full_name = $2, phone = $3, matric_no = $4, onboarded = true
      where id = $1 returning ${COLS}`,
    [user.id, i.fullName.trim(), phone, i.matricNo?.trim().toUpperCase() || null],
  );
  return r.rows[0];
}

export type VirtualAccountRow = { account_number: string; bank_name: string; account_name: string | null };

/** The student's personal Novac account number, created on first need. Never throws. */
export async function ensureVirtualAccount(db: Db, user: User): Promise<VirtualAccountRow | null> {
  const existing = await db.query<VirtualAccountRow>(
    "select account_number, bank_name, account_name from virtual_accounts where user_id = $1",
    [user.id],
  );
  if (existing.rows[0]) return existing.rows[0];
  try {
    const [firstName, ...rest] = user.full_name.split(/\s+/);
    const va = await createVirtualAccount(db, {
      userId: user.id,
      email: user.email,
      firstName,
      lastName: rest.join(" ") || firstName,
    });
    await db.query(
      `insert into virtual_accounts (user_id, account_number, bank_name, account_name, novac_reference)
       values ($1,$2,$3,$4,$5) on conflict (user_id) do nothing`,
      [user.id, va.accountNumber, va.bankName, va.accountName, va.reference],
    );
    const r = await db.query<VirtualAccountRow>(
      "select account_number, bank_name, account_name from virtual_accounts where user_id = $1",
      [user.id],
    );
    return r.rows[0] ?? null;
  } catch (e) {
    if (e instanceof NovacError) {
      console.error(
        "[virtual-account] creation failed:",
        JSON.stringify({ status: e.httpStatus, body: e.body }, null, 2),
      );
    } else {
      console.error("[virtual-account] creation failed:", e);
    }
    return null;
  }
}

export async function walletBalance(db: Db, userId: string): Promise<number> {
  const r = await db.query<{ balance_kobo: number }>(
    "select balance_kobo from wallets where owner_kind = 'user' and owner_id = $1",
    [userId],
  );
  return r.rows[0]?.balance_kobo ?? 0;
}
