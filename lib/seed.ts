// Demo data. Only runs when DEMO_MODE=true. All names and numbers are fictional.
import type { Db } from "./db";
import { upsertUser } from "./services/users";

export const DEMO_EMAILS = {
  student: "student@demo.oaupass.test",
  merchant: "merchant@demo.oaupass.test",
  admin: "admin@demo.oaupass.test",
  checker: "checker@demo.oaupass.test",
} as const;

export type Persona = keyof typeof DEMO_EMAILS;

const MERCHANTS: { name: string; category: string; location: string; owned?: boolean; demo?: boolean }[] = [
  { name: "Mama Tolu's Kitchen", category: "food", location: "Awolowo Hall gate", owned: true, demo: true },
  { name: "Mayfair Print Hub", category: "print", location: "Mayfair" },
  { name: "Sabo Provisions", category: "provisions", location: "Sabo" },
  { name: "Moremi Snacks & Water", category: "snacks", location: "Moremi Hall" },
  { name: "Fresh Cuts Barber", category: "salon", location: "Angola Hall" },
  { name: "Ife Laundry Spot", category: "laundry", location: "Ajebandele" },
];

export async function seedDemo(db: Db): Promise<void> {
  const done = await db.query("select 1 from profiles where is_demo limit 1");
  if (done.rowCount) return;

  // Demo-friendly limits: sellers can withdraw straight away, in small amounts.
  await db.query("update settings set value = 0 where key = 'settlement_min_age_hours'");
  await db.query("update settings set value = 10000 where key = 'min_settlement_kobo'");
  await db.query("update settings set value = 0 where key in ('sale_hold_hours', 'bank_change_hold_hours')");

  const student = await upsertUser(db, { email: DEMO_EMAILS.student, name: "Ayo Adeyemi", demo: true });
  const merchant = await upsertUser(db, { email: DEMO_EMAILS.merchant, name: "Tolu Adebayo", demo: true });
  await upsertUser(db, { email: DEMO_EMAILS.admin, name: "Demo Admin", demo: true, role: "admin" });
  await upsertUser(db, { email: DEMO_EMAILS.checker, name: "Demo Checker", demo: true, role: "checker" });
  await db.query("update profiles set onboarded = true, phone = '08012345678' where is_demo");
  await db.query("update profiles set matric_no = 'CSC/2022/1234' where id = $1", [student.id]);
  // Admin/checker role is set by upsert only for new rows; make sure it sticks.
  await db.query("update profiles set role = 'admin' where email = $1", [DEMO_EMAILS.admin]);
  await db.query("update profiles set role = 'checker' where email = $1", [DEMO_EMAILS.checker]);

  const buses: [string, string, string, number, boolean][] = [
    ["BUS-14", "Bus 14", "Mayfair to Campus", 10000, false],
    ["BUS-07", "Bus 07", "Sabo to Campus", 10000, false],
    ["BUS-22", "Bus 22", "Parakin to Campus", 15000, false],
    ["BUS-99", "BUS 99 (demo)", "Demo route to Campus", 10000, true],
  ];
  for (const [code, name, route, fare, demo] of buses) {
    await db.query("select create_payee('transport',$1,$2,'transport',$3,null,$4,$5,null,'active',$6)", [
      code, name, route.split(" to ")[0], fare, route, demo,
    ]);
  }

  for (const m of MERCHANTS) {
    const code = (await db.query<{ c: string }>("select 'M-' || lpad(nextval('merchant_code_seq')::text, 4, '0') as c")).rows[0].c;
    const id = (
      await db.query<{ id: string }>("select create_payee('merchant',$1,$2,$3,$4,$5,null,null,null,'active',$6) as id", [
        code, m.name, m.category, m.location, m.owned ? merchant.id : null, m.demo ?? false,
      ])
    ).rows[0].id;
    if (m.owned) {
      await db.query(
        "update payees set bank_code='058', bank_name='GTBank', bank_account='0123456789', bank_account_name='TOLUWALOPE ADEBAYO' where id=$1",
        [id],
      );
    }
  }

  // A few real ledger movements so dashboards aren't empty.
  const ref = "OPXDEMOSEED000000000001";
  await db.query("insert into payments (user_id, reference, amount_kobo, channel) values ($1,$2,500000,'card')", [student.id, ref]);
  await db.query("select credit_payment($1, 500000, 'test', 'card', '{\"demo\":true}'::jsonb)", [ref]);
  await db.query("select pay_payee($1,'BUS-14',null,null,null,'seed-demo-ride-0000000001')", [student.id]);
  await db.query("select pay_payee($1,'M-0001',120000,null,'jollof + chicken','seed-demo-meal-0000000001')", [student.id]);
}
