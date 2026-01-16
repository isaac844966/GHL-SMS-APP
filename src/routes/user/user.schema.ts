// Full updated user.schema.js
import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

/**
 * Pagination Schema (common)
 */
export const PaginationSchema = z.object({
  page: z.string().optional().default("0").openapi({ example: "0" }),
  pageSize: z.string().optional().default("10").openapi({ example: "10" }),
  searchQuery: z.string().optional().openapi({ example: "search term" }),
});

export const UpdateRoleInputSchema = z.object({
  role: z.enum(["USER", "ADMIN", "SUPER_ADMIN", "SUB_ADMIN", "HUB"]),
});

export const UpdateRoleParamsSchema = z.object({
  userId: z.string().cuid(),
});

export const UpdateRoleResponseSchema = z.object({
  message: z.string(),
  data: z.object({
    userId: z.string().cuid(),
    newRole: z.enum(["USER", "ADMIN", "SUPER_ADMIN", "SUB_ADMIN", "HUB"]),
  }),
});

/**
 * Login Input Schema
 */
export const LoginInputSchema = z.object({
  email: z.string().email().openapi({ example: "user@example.com" }),
  password: z.string().min(8).openapi({ example: "password123" }),
});

/**
 * Register Input Schema
 */
export const RegisterInputSchema = z.object({
  action: z
    .enum(["register", "affiliate", "hub", "checkout"])
    .openapi({ example: "register" }),
  email: z.string().email().optional().openapi({ example: "user@example.com" }),
  firstName: z.string().min(1).optional().openapi({ example: "John" }),
  lastName: z.string().min(1).optional().openapi({ example: "Doe" }),
  fullName: z.string().min(1).optional().openapi({ example: "John Doe" }),
  phoneNumber: z
    .string()
    .min(10)
    .optional()
    .openapi({ example: "+1234567890" }),
  password: z.string().min(8).optional().openapi({ example: "SecurePass123!" }),
  referralCode: z.string().optional().openapi({ example: "REF123" }),
  userId: z.string().optional().openapi({ example: "user-123" }),
  city: z.string().optional().openapi({ example: "New York" }),
  state: z.string().optional().openapi({ example: "NY" }),
  address: z.string().optional().openapi({ example: "123 Main St" }),
  country: z.string().optional().openapi({ example: "US" }),
  postalCode: z.string().optional().openapi({ example: "10001" }),
  website: z
    .preprocess((val) => {
      if (typeof val === "string" && val.trim() === "") return null;
      return val;
    }, z.string().url().nullable().optional())
    .openapi({ example: "https://example.com" }),
  timezone: z.string().optional().openapi({ example: "America/New_York" }),

  hubType: z.string().optional().openapi({ example: "USER" }),
  currency: z.string().optional().openapi({ example: "NGN" }),
  amount: z.number().optional().openapi({ example: 1000 }),
  subscriptionPlan: z.string().optional().openapi({ example: "YEARLY" }),
  paymentMethod: z
    .enum(["PAYSTACK", "FLUTTERWAVE"])
    .optional()
    .openapi({ example: "PAYSTACK" }),
});

/**
 * Renew Input Schema
 */
export const RenewInputSchema = z.object({
  action: z
    .enum(["affiliate", "user"])
    .optional()
    .openapi({ example: "affiliate" }),
  subscriptionPlan: z.string().optional().openapi({ example: "YEARLY" }),
  paymentMethod: z
    .enum(["PAYSTACK", "FLUTTERWAVE"])
    .optional()
    .openapi({ example: "PAYSTACK" }),
  currency: z.string().optional().openapi({ example: "NGN" }),
  amount: z.number().optional().openapi({ example: 1000 }),
});

/**
 * Renew Response Schema
 */
export const RenewResponseSchema = z.union([
  z.object({
    message: z.string(),
    affiliateId: z.string(),
    paymentReference: z.string(),
  }),
  z.object({
    userId: z.string(),
    paymentReference: z.string(),
  }),
]);

/**
 * Forgot Password Input Schema
 */
export const ForgotPasswordInputSchema = z.object({
  email: z.string().email().openapi({ example: "user@example.com" }),
});

/**
 * Reset Password Input Schema
 */
export const ResetPasswordInputSchema = z.object({
  email: z.string().email().openapi({ example: "user@example.com" }),
  password: z.string().min(8).optional().openapi({ example: "newpassword123" }),
  verificationCode: z.string().optional().openapi({ example: "123456" }),
  action: z.enum(["CHECK", "RESET"]).optional().openapi({ example: "CHECK" }),
  type: z
    .enum(["EMAIL_OTP", "SECURITY_QUESTION", "SECURITY_QUESTION_SETUP"])
    .optional()
    .openapi({
      example: "EMAIL_OTP",
      description:
        "Required enum for reset type: EMAIL_OTP (for OTP validation/reset), SECURITY_QUESTION (for Q&A validation/reset), SECURITY_QUESTION_SETUP (for setting up Q&A).",
    }),
  securityQuestion: z
    .string()
    .optional()
    .openapi({ example: "What is your mother's maiden name?" }),
  securityQuestionAnswer: z.string().optional().openapi({ example: "smith" }),
});

/**
 * User By Email Query Schema
 */
export const UserByEmailQuerySchema = z.object({
  email: z.string().email().openapi({ example: "user@example.com" }),
  from: z.string().optional().openapi({ example: "dashboard" }),
});

/**
 * Check Purchase Params Schema
 */
export const CheckPurchaseParamsSchema = z.object({
  courseId: z.string().openapi({ example: "course-123" }),
});

/**
 * Purchase Free Course Input Schema
 */
export const PurchaseFreeCourseInputSchema = z.object({
  courseId: z.string().openapi({ example: "course-123" }),
});

/**
 * User Schema (simplified for response)
 */
export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  fullName: z.string(),
  country: z.string(),
  createdAt: z.string(),
  role: z.string(),
  lastPaymentDate: z.string().optional(),
  ghlAccountGenerated: z.boolean(),
  ghlAccountGeneratedAt: z.string().optional(),
  subAccountId: z.string().optional(),
  subAccountPaused: z.boolean(),
  subscriptionType: z.string().optional(),
  affiliateReferralCode: z.string().optional(),
  affiliate: z
    .object({
      id: z.string(),
      createdAt: z.string(),
      referralCode: z.string(),
      isActive: z.boolean(),
      lastSubscriptionDate: z.string().optional(),
      totalAmountWithdrawn: z.number(),
      currentBalance: z.number(),
    })
    .optional(),
});

/**
 * Hub Schema (simplified for response)
 */
export const HubSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  fullName: z.string(),
  phoneNumber: z.string(),
  hubType: z.string(),
  isActive: z.boolean(),
  lastSubscriptionDate: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/**
 * Transaction Schema (simplified for response)
 */
export const TransactionSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  hubId: z.string().optional(),
  amount: z.number(),
  status: z.string(),
  type: z.string(),
  paymentMethodType: z.string(),
  amountInfo: z
    .object({
      currency: z.string(),
      amount: z.number(),
    })
    .optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/**
 * User Data Schema (common for responses)
 */
export const UserDataSchema = z.object({
  userId: z.string(),
  affiliateId: z.string().optional(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  fullName: z.string(),
  createdAt: z.string(),
  role: z.string().optional(),
  courseCount: z.number(),
  referredByCode: z.string().optional(),
  referredByDetails: z
    .object({
      id: z.string(),
      createdAt: z.string(),
      referralCode: z.string(),
      isActive: z.boolean(),
      lastSubscriptionDate: z.string().optional(),
      totalAmountWithdrawn: z.number(),
      currentBalance: z.number(),
    })
    .optional(),
  ghlDetails: z.object({
    lastPaymentDate: z.string().optional(),
    affiliateReferralCode: z.string().optional(),
    ghlAccountGenerated: z.boolean(),
    ghlAccountGeneratedAt: z.string().optional(),
    subAccountPaused: z.boolean(),
    subscriptionType: z.string().optional(),
  }),
  affiliateDetails: z.object({
    createdAt: z.string().optional(),
    referralCode: z.string().optional(),
    isActive: z.boolean().optional(),
    lastSubscriptionDate: z.string().optional(),
    totalAmountWithdrawn: z.number().optional(),
    currentBalance: z.number().optional(),
  }),
});

/**
 * User Response Schema
 */
export const UserResponseSchema = z.object({
  message: z.string(),
  user: UserSchema.optional(),
  data: UserDataSchema.optional(),
});

/**
 * Login Response Schema
 */
export const LoginResponseSchema = z.object({
  token: z.string(),
  refreshToken: z.string(),
  data: UserDataSchema,
});

/**
 * Register Checkout Response Schema
 */
export const RegisterCheckoutResponseSchema = z.object({
  userId: z.string(),
  amount: z.number(),
  subscriptionPlan: z.string(),
  paymentReference: z.string(),
});

/**
 * Register Affiliate Response Schema
 */
export const RegisterAffiliateResponseSchema = z.object({
  message: z.string(),
  affiliateId: z.string(),
  paymentReference: z.string(),
  token: z.string(),
  refreshToken: z.string(),
});

/**
 * Register Hub Response Schema
 */
export const RegisterHubResponseSchema = z.object({
  token: z.string(),
  refreshToken: z.string(),
});

/**
 * Register Response Schema (union based on action)
 */
export const RegisterResponseSchema = z.union([
  LoginResponseSchema,
  RegisterCheckoutResponseSchema,
  RegisterAffiliateResponseSchema,
  RegisterHubResponseSchema,
]);

/**
 * Community Schema
 */
export const CommunitySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  url: z.string().url(),
  tags: z.array(z.string()).optional(),
});

/**
 * Communities Paginated Response Schema
 */
export const CommunitiesPaginatedResponseSchema = z.object({
  communities: z.array(CommunitySchema),
  pagination: z.object({
    total: z.number(),
    pageSize: z.number(),
    page: z.number(),
  }),
});

export const UserLoginSchema = z.object({
  id: z.string().openapi({ example: "login-123" }),
  ipAddress: z.string().optional().openapi({ example: "192.0.2.1" }),
  location: z
    .object({
      city: z.string().openapi({ example: "Lagos" }),
      country: z.string().openapi({ example: "NG" }),
      lat: z.number().openapi({ example: 6.5244 }),
      lng: z.number().openapi({ example: 3.3792 }),
    })
    .optional()
    .openapi({
      example: { city: "Lagos", country: "NG", lat: 6.5244, lng: 3.3792 },
    }),
  deviceInfo: z
    .object({
      os: z.string().openapi({ example: "iOS" }),
      browser: z.string().openapi({ example: "Safari" }),
      isMobile: z.boolean().openapi({ example: true }),
      raw: z.string().optional(),
    })
    .optional()
    .openapi({ example: { os: "iOS", browser: "Safari", isMobile: true } }),
  status: z
    .enum(["SUCCESS", "FAILURE", "PENDING"])
    .openapi({ example: "SUCCESS" }),
  notes: z.string().optional().openapi({ example: "Registered" }),
  createdAt: z.string().openapi({ example: "2025-10-27T10:00:00Z" }),
  updatedAt: z.string().optional().openapi({ example: "2025-10-27T10:00:00Z" }),
});

export const UserLoginsResponseSchema = z.object({
  logins: z.array(UserLoginSchema).openapi({ example: [] }),
});

/**
 * Error Schema (common)
 */
export const ErrorSchema = z.object({
  error: z.string(),
  message: z.string().optional(),
});

/**
 * Success Message Schema
 */
export const MessageSchema = z.object({
  message: z.string(),
});

/**
 * Forgot Password Response Schema
 */
export const ForgotPasswordResponseSchema = z.object({
  message: z.string(),
});

/**
 * Reset Password Response Schema
 */
export const ResetPasswordResponseSchema = z.object({
  message: z.string(),
});

/**
 * Types
 */
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type RenewInput = z.infer<typeof RenewInputSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;
export type UserByEmailQuery = z.infer<typeof UserByEmailQuerySchema>;
export type CheckPurchaseParams = z.infer<typeof CheckPurchaseParamsSchema>;
export type PurchaseFreeCourseInput = z.infer<
  typeof PurchaseFreeCourseInputSchema
>;
export type UserLoginInput = z.infer<typeof UserLoginSchema>;
