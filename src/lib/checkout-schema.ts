import { z } from "zod";

export const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "IN", name: "India" },
  { code: "PK", name: "Pakistan" },
  { code: "AE", name: "United Arab Emirates" },
] as const;

const required = (label: string, max = 100) =>
  z
    .string({ message: `Enter your ${label}.` })
    .trim()
    .min(1, `Enter your ${label}.`)
    .max(max, `${label[0].toUpperCase()}${label.slice(1)} is too long.`);

export const checkoutSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address, like name@example.com.")),
  name: required("full name", 120),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .regex(/^[+()\d\s.-]*$/, "Use digits, spaces, +, -, ( or ) only.")
    .optional()
    .transform((v) => v || null),
  line1: required("street address", 200),
  line2: z.string().trim().max(200, "Address line 2 is too long.").optional().transform((v) => v || undefined),
  city: required("city"),
  state: required("state, province or region"),
  postalCode: z
    .string()
    .trim()
    .min(2, "Enter your postal code.")
    .max(12, "Postal code is too long.")
    .regex(/^[A-Za-z0-9 -]+$/, "Postal code can contain letters, numbers, spaces and dashes."),
  country: z.enum(COUNTRIES.map((c) => c.code) as [string, ...string[]], { message: "Choose a country." }),
  shippingMethod: z.enum(["standard", "express"], { message: "Choose a delivery option." }),
});

export type CheckoutFields = keyof z.input<typeof checkoutSchema>;

export type CheckoutState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<CheckoutFields, string>>;
  values?: Partial<Record<CheckoutFields, string>>;
};
