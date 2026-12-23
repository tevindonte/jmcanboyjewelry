import { z } from 'zod';
import { isSafeHttpUrl } from '@/lib/safe-url';

export const toothStyleSchema = z.enum(['none', 'plain', 'window', 'deepcut']);
export const archSchema = z.enum(['top', 'bottom', 'both']);
export const metalSchema = z.enum(['silver', 'gold', 'platinum', 'plating', 'vermeil']);
export const toothIdSchema = z.string().regex(/^[UL][1-8]$/);

export const teethMapSchema = z.record(toothIdSchema, toothStyleSchema);

export const saveDesignSchema = z
  .object({
    email: z.string().email().max(254),
    arch: archSchema,
    teeth: teethMapSchema,
    metal: metalSchema.default('silver'),
    /** Customer asked for something outside listed styles / metals. */
    customRequest: z.boolean().optional().default(false),
    customNotes: z.string().max(2000).optional().default(''),
    customReferenceUrl: z
      .string()
      .max(500)
      .optional()
      .default('')
      .refine((v) => !v || isSafeHttpUrl(v), {
        message: 'Reference must be a http(s) link',
      }),
    /** Optional TikTok handle or phone for quote follow-up. */
    quoteContact: z.string().max(80).optional().default(''),
    /** Gold karat when metal is gold (builder toggle). Default 10k. */
    goldKarat: z
      .union([z.literal(10), z.literal(14), z.literal(18), z.literal(22)])
      .optional()
      .default(10),
    /** Gold color when metal is gold. */
    goldColor: z.enum(['yellow', 'white', 'rose']).optional(),
    /** Silver surface finish. */
    finish: z.enum(['polished', 'black', 'gold_plated']).optional(),
    /** Stones requested (upon request). */
    stones: z.boolean().optional().default(false),
    /** Quick-order “Something else” path. */
    somethingElse: z.boolean().optional().default(false),
    /** Optional cuts and textures. */
    cuts: z
      .array(z.enum(['diamond', 'trillion', 'starburst', 'stardust']))
      .max(4)
      .optional()
      .default([]),
    honeypot: z.string().max(0).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const toothCount = Object.values(data.teeth).filter(
      (s) => s && s !== 'none',
    ).length;
    if (data.customRequest || data.somethingElse) {
      if (!data.customNotes.trim() || data.customNotes.trim().length < 8) {
        ctx.addIssue({
          code: 'custom',
          message: 'Describe what you want (at least a short sentence).',
          path: ['customNotes'],
        });
      }
    } else if (toothCount === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Select at least one tooth before saving.',
        path: ['teeth'],
      });
    }
  });

export const waitlistSchema = z.object({
  email: z.string().email().max(254),
  name: z.string().min(1).max(120),
  phone: z.string().max(40).optional().nullable(),
  referralCode: z.string().max(32).optional().nullable(),
  /** Optional saved design id (not stored on waitlist row yet; used by clients). */
  designId: z.string().min(1).max(36).optional().nullable(),
  honeypot: z.string().max(0).optional().or(z.literal('')),
});

export const contactSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(254),
  message: z.string().min(8).max(4000),
  honeypot: z.string().max(0).optional().or(z.literal('')),
});

/** Appwrite row/document IDs (not always UUID-shaped). */
export const appwriteIdSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9._-]+$/);

export const depositCheckoutSchema = z.object({
  designId: appwriteIdSchema,
  email: z.string().email(),
  name: z.string().min(1).max(120),
  phone: z.string().max(40).optional().nullable(),
  fulfillment: z.enum(['kit_mail', 'local_impression', 'dentist_scan']),
  termsAccepted: z.literal(true),
  /** Required for founding-tier public checkout. */
  mediaConsent: z.boolean().optional(),
  shippingAddress: z
    .object({
      line1: z.string().min(1).max(200),
      line2: z.string().max(200).optional(),
      city: z.string().min(1).max(100),
      state: z.string().min(2).max(40),
      postal_code: z.string().min(3).max(20),
      country: z.string().length(2).default('US'),
      tray_size: z.enum(['large', 'medium', 'unsure']),
    })
    .optional()
    .nullable(),
  honeypot: z.string().max(0).optional().or(z.literal('')),
}).superRefine((data, ctx) => {
  if (data.fulfillment !== 'kit_mail') return;
  const addr = data.shippingAddress;
  if (!addr?.line1?.trim() || !addr.city?.trim() || !addr.state?.trim() || !addr.postal_code?.trim()) {
    ctx.addIssue({
      code: 'custom',
      message: 'Enter the shipping address for your mailed kit.',
      path: ['shippingAddress'],
    });
  }
  if (!addr?.tray_size) {
    ctx.addIssue({
      code: 'custom',
      message: 'Choose a tray size.',
      path: ['shippingAddress', 'tray_size'],
    });
  }
});

export const orderTierSchema = z.enum(['founding', 'friend', 'standard']);

export const siteModeSchema = z.enum(['waitlist', 'preorder', 'closed']);

export const updateSettingsSchema = z.object({
  site_mode: siteModeSchema.optional(),
  site_public: z.boolean().optional(),
  founding_slots_total: z.number().int().min(0).max(1000).optional(),
  applied_spot: z.number().positive().optional(),
});

export const adminCreateOrderSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  phone: z.string().max(40).optional().nullable(),
  arch: archSchema,
  teeth: teethMapSchema,
  metal: metalSchema.default('silver'),
  fulfillment: z.enum(['kit_mail', 'local_impression', 'dentist_scan']),
  tier: orderTierSchema,
  priceOverrideCents: z.number().int().positive().optional().nullable(),
  markDepositPaid: z.boolean().optional(),
  markBalancePaid: z.boolean().optional(),
  note: z.string().min(1).max(2000),
  shippingAddress: z
    .object({
      line1: z.string().min(1).max(200),
      city: z.string().min(1).max(100),
      state: z.string().min(2).max(40),
      postal_code: z.string().min(3).max(20),
      country: z.string().length(2).default('US'),
    })
    .optional()
    .nullable(),
});


export const orderStatusSchema = z.enum([
  'pending_deposit',
  'deposit_paid',
  'kit_shipped',
  'impression_scheduled',
  'mold_photos_pending',
  'mold_photos_approved',
  'mold_received',
  'designing',
  'casting',
  'final_photos_sent',
  'balance_paid',
  'shipped',
  'cancelled',
  'refunded',
]);
