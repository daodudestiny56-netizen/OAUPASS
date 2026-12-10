import { route } from "@/lib/api";
import { ensureVirtualAccount, walletBalance } from "@/lib/services/users";

export const GET = route({ allowUnonboarded: true }, async ({ db, user }) => {
  const [balanceKobo, va, shops] = await Promise.all([
    walletBalance(db, user.id),
    user.onboarded ? ensureVirtualAccount(db, user) : Promise.resolve(null),
    db.query<{ n: number }>("select count(*) as n from payees where owner_id = $1", [user.id]),
  ]);
  return {
    user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role, onboarded: user.onboarded },
    balanceKobo,
    virtualAccount: va ? { accountNumber: va.account_number, bankName: va.bank_name, accountName: va.account_name } : null,
    shops: shops.rows[0].n,
  };
});
