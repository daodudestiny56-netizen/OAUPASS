import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { novacMode } from "@/lib/novac";
import { ensureVirtualAccount, walletBalance } from "@/lib/services/users";
import { TopupForm } from "./TopupForm";

export const metadata = { title: "Top up" };

export default async function TopupPage() {
  const user = await requirePage("/topup");
  const db = await getDb();
  const [balance, va] = await Promise.all([walletBalance(db, user.id), ensureVirtualAccount(db, user)]);
  let mock = false;
  try {
    mock = novacMode() === "mock";
  } catch {
    // payments not configured: the form will surface the error on submit
  }
  return (
    <div className="animate-rise">
      <PageTitle title="Top up" sub="Add money once, then just scan and go." />
      <TopupForm
        balanceKobo={balance}
        mock={mock}
        account={va ? { number: va.account_number, bank: va.bank_name, name: va.account_name } : null}
      />
    </div>
  );
}
