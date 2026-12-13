import { z } from "zod";

const cleanText = (max: number) => z.string().trim().min(1).max(max);

export const kobo = z
  .number({ error: "Enter a valid amount." })
  .int("Amounts are whole kobo.")
  .positive("Enter a valid amount.")
  .max(100_000_000_00);

export const nigerianPhone = z
  .string()
  .trim()
  .regex(/^(\+234|234|0)[789][01]\d{8}$/, "Enter a valid Nigerian phone number.");

export const onboardingSchema = z.object({
  fullName: cleanText(80).refine((v) => v.includes(" "), "Enter your first and last name."),
  phone: nigerianPhone,
  matricNo: z
    .string()
    .trim()
    .max(24)
    .regex(/^[A-Za-z0-9/-]*$/, "Matric number can only contain letters, numbers, / and -.")
    .optional()
    .or(z.literal("")),
});

export const topupInitiateSchema = z.object({ amountKobo: kobo });

export const idempotencyKey = z.string().min(16).max(64).regex(/^[A-Za-z0-9_-]+$/);

export const paySchema = z.object({
  /** A signed sticker string, a typed payee code, or empty when paying a charge. */
  sticker: z.string().trim().min(2).max(80),
  amountKobo: kobo.optional(),
  chargeId: z.uuid().optional(),
  note: z.string().trim().max(80).optional(),
  idempotencyKey,
});

export const chargeSchema = z.object({
  payeeId: z.uuid(),
  amountKobo: kobo,
  note: z.string().trim().max(80).optional(),
});

export const merchantApplySchema = z.object({
  name: cleanText(60),
  category: z.enum(["food", "provisions", "print", "salon", "laundry", "snacks", "stationery", "other"]),
  location: cleanText(80),
  bankCode: z.string().trim().regex(/^\d{3,6}$/, "Choose your bank."),
  bankName: cleanText(60),
  bankAccount: z.string().trim().regex(/^\d{10}$/, "Account number must be 10 digits."),
  bankAccountName: cleanText(80),
});

export const bankUpdateSchema = z.object({
  payeeId: z.uuid(),
  bankCode: z.string().trim().regex(/^\d{3,6}$/),
  bankName: cleanText(60),
  bankAccount: z.string().trim().regex(/^\d{10}$/, "Account number must be 10 digits."),
  bankAccountName: cleanText(80),
});

export const settlementRequestSchema = z.object({ payeeId: z.uuid(), amountKobo: kobo });

export const reportSchema = z.object({ transactionId: z.uuid(), reason: cleanText(300) });

export const checkSchema = z.object({ code: z.string().trim().min(10).max(120) });

export const adminPayeeSchema = z.object({
  kind: z.enum(["transport", "merchant"]),
  code: z.string().trim().regex(/^[A-Za-z0-9-]{2,24}$/, "Code: letters, numbers and dashes only."),
  name: cleanText(60),
  category: z.string().trim().max(30).optional(),
  location: z.string().trim().max(80).optional(),
  fareKobo: kobo.optional(),
  routeName: z.string().trim().max(60).optional(),
  plate: z.string().trim().max(20).optional(),
  ownerEmail: z.email().optional().or(z.literal("")),
  feeBps: z.number().int().min(0).max(500).optional(),
  isDemo: z.boolean().optional(),
  state: z.enum(["pending", "active", "suspended"]).default("active"),
});

export const adminPayeeUpdateSchema = z.object({
  payeeId: z.uuid(),
  action: z.enum(["approve", "suspend", "reactivate", "rotate_sticker", "set_fee", "set_fare"]),
  feeBps: z.number().int().min(0).max(500).optional(),
  fareKobo: kobo.optional(),
});

export const adminSettlementSchema = z.object({
  settlementId: z.uuid(),
  action: z.enum(["mark_paid", "send_novac", "reject"]),
  transferRef: z.string().trim().max(80).optional(),
  reason: z.string().trim().max(200).optional(),
  /** Required to reject a payout that is already "processing" (it may have been sent). */
  confirmFailed: z.boolean().optional(),
});

export const adminReverseSchema = z.object({ transactionId: z.uuid(), reason: cleanText(200) });

export const adminReportSchema = z.object({ reportId: z.number().int().positive(), action: z.enum(["resolve", "reject"]) });

export const adminRoleSchema = z.object({ email: z.email(), role: z.enum(["student", "checker", "admin"]) });

const stars = z.number().int().min(1, "Please rate every question.").max(5);

export const feedbackSchema = z.object({
  name: z.string().trim().max(60).regex(/^[^\d@]*$/, "Please use just your first name (no numbers or @).").optional(),
  testerRole: z.enum(["student", "vendor", "driver_tmc", "other"]),
  ratingOverall: stars,
  ratingEase: stars,
  ratingSpeed: stars,
  ratingTrust: stars,
  wouldUse: z.enum(["yes", "maybe", "no"]),
  liked: z.string().trim().max(1000).optional(),
  improve: z.string().trim().max(1000).optional(),
  device: z.enum(["android", "iphone", "laptop", "other"]).optional(),
  contact: z.string().trim().max(120).optional(),
  quoteOk: z.boolean(),
  /** Honeypot: real people never fill this in. */
  website: z.string().max(200).optional(),
});

export const reviewModerationSchema = z.object({ id: z.number().int().positive(), approved: z.boolean() });

export const demoLoginSchema = z.object({ persona: z.enum(["student", "merchant", "admin", "checker"]) });
