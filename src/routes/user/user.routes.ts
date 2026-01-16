import { type IRouter, Router } from "express";
import { StatusCodes } from "http-status-codes";
import { validateRequest } from "@/lib/validation.js";
import { createRoute } from "@/lib/create-route.js";
import { authService } from "@/lib/auth.js";
import {
  LoginInputSchema,
  RegisterInputSchema,
  ForgotPasswordInputSchema,
  ResetPasswordInputSchema,
  UserByEmailQuerySchema,
  CheckPurchaseParamsSchema,
  PurchaseFreeCourseInputSchema,
  PaginationSchema,
  UserResponseSchema,
  CommunitiesPaginatedResponseSchema,
  CommunitySchema,
  LoginResponseSchema,
  RegisterResponseSchema,
  MessageSchema,
  ErrorSchema,
  RenewInputSchema,
  RenewResponseSchema,
  UserLoginsResponseSchema,
  UpdateRoleParamsSchema,
  UpdateRoleInputSchema,
  UpdateRoleResponseSchema,
} from "./user.schema.js";
import * as handlers from "./user.handlers.js";
import z from "zod";

const router: IRouter = Router();

// Auth routes
router.post(
  "/login",
  validateRequest({ body: LoginInputSchema }),
  handlers.postLogin
);
router.post(
  "/register",
  validateRequest({ body: RegisterInputSchema }),
  handlers.postRegister
);
router.post(
  "/renew",
  authService.authenticate,
  validateRequest({ body: RenewInputSchema }),
  handlers.postRenew
);
router.patch(
  "/forgot-password",
  validateRequest({ body: ForgotPasswordInputSchema }),
  handlers.patchForgotPassword
);
router.put(
  "/reset-password",
  validateRequest({ body: ResetPasswordInputSchema }),
  handlers.putResetPassword
);

// User routes
router.get(
  "/by-email",
  authService.authenticate,
  validateRequest({ query: UserByEmailQuerySchema }),
  handlers.getUserByEmail
);
router.get(
  "/security-question",
  validateRequest({ query: UserByEmailQuerySchema }),
  handlers.getUserSecurityQuestion
);
router.get("/info", authService.authenticate, handlers.getUserInfo);
router.get(
  "/communities",
  // authService.authenticate,
  validateRequest({ query: PaginationSchema }),
  handlers.getCommunities
);
router.get(
  "/courses/purchase-status/:courseId",
  authService.authenticate,
  validateRequest({ params: CheckPurchaseParamsSchema }),
  handlers.checkIfUserAlreadyPurchaseCourse
);
router.post(
  "/courses/purchase/:courseId",
  authService.authenticate,
  validateRequest({
    body: PurchaseFreeCourseInputSchema,
    params: CheckPurchaseParamsSchema,
  }),
  handlers.purchaseFreeCourse
);
router.patch(
  "/:userId/role",
  authService.authenticate,
  validateRequest({
    params: UpdateRoleParamsSchema,
    body: UpdateRoleInputSchema,
  }),
  handlers.patchUserRole
);
router.get("/logins", authService.authenticate, handlers.getUserLogins);
router.post("/logout", authService.authenticate, handlers.postLogout);
router.post("/logout-all", authService.authenticate, handlers.postLogoutAll);

// OpenAPI definitions
export const userOpenAPI = [
  createRoute({
    method: "post",
    path: "/api/user/login",
    tags: ["User"],
    summary: "User login",
    request: {
      body: {
        content: { "application/json": { schema: LoginInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Login successful",
        content: { "application/json": { schema: LoginResponseSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid credentials",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "post",
    path: "/api/user/register",
    tags: ["User"],
    summary: "User register or action ",
    description: "(register/affiliate/hub). Response varies by 'action' ",
    request: {
      body: {
        content: { "application/json": { schema: RegisterInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Action successful (response structure depends on action)",
        content: { "application/json": { schema: RegisterResponseSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid data",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.CONFLICT]: {
        description: "Conflict",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "post",
    path: "/api/user/renew",
    tags: ["User"],
    summary: "Renew subscription or affiliate",
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        content: { "application/json": { schema: RenewInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Renewal initiated successfully",
        content: { "application/json": { schema: RenewResponseSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid data",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.CONFLICT]: {
        description: "Already active",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "User not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "patch",
    path: "/api/user/forgot-password",
    tags: ["User"],
    summary: "Send forgot password verification code",
    request: {
      body: {
        content: { "application/json": { schema: ForgotPasswordInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Verification code sent successfully",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Account not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "put",
    path: "/api/user/reset-password",
    tags: ["User"],
    summary: "Reset password",
    request: {
      body: {
        content: { "application/json": { schema: ResetPasswordInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Password reset successfully",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid request",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/by-email",
    tags: ["User"],
    summary: "Get user by email",
    security: [{ bearerAuth: [] }],
    request: {
      query: UserByEmailQuerySchema,
    },
    responses: {
      [StatusCodes.OK]: {
        description: "User fetched successfully",
        content: { "application/json": { schema: UserResponseSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "User not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/security-question",
    tags: ["User"],
    summary: "Get user security question",
    request: {
      query: UserByEmailQuerySchema,
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Security question retrieved successfully",
        content: {
          "application/json": {
            schema: z.object({
              message: z.string(),
              securityQuestion: z.string(),
              securityAnswer: z.string().optional(),
            }),
          },
        },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid security question",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "User not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/info",
    tags: ["User"],
    summary: "Get user info",
    security: [{ bearerAuth: [] }],
    responses: {
      [StatusCodes.OK]: {
        description: "User info fetched successfully",
        content: { "application/json": { schema: UserResponseSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "User not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/communities",
    tags: ["User"],
    summary: "Get communities",
    security: [{ bearerAuth: [] }],
    request: {
      query: PaginationSchema,
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Communities fetched successfully",
        content: {
          "application/json": { schema: CommunitiesPaginatedResponseSchema },
        },
      },
      [StatusCodes.INTERNAL_SERVER_ERROR]: {
        description: "Internal server error",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/courses/purchase-status/:courseId",
    tags: ["User"],
    summary: "Check if user already purchased course",
    security: [{ bearerAuth: [] }],
    request: {
      params: CheckPurchaseParamsSchema,
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Purchase check successful",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.CONFLICT]: {
        description: "Already purchased",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "Course not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "post",
    path: "/api/user/courses/purchase/:courseId",
    tags: ["User"],
    summary: "Purchase Course",
    security: [{ bearerAuth: [] }],
    request: {
      params: CheckPurchaseParamsSchema,
      body: {
        content: {
          "application/json": { schema: PurchaseFreeCourseInputSchema },
        },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Course purchased successfully",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.CONFLICT]: {
        description: "Already purchased",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "Course not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "patch",
    path: "/api/user/:userId/role",
    tags: ["User"],
    summary: "Update user role",
    description:
      "Updates a user's role to any valid role (USER, ADMIN, SUPER_ADMIN, HUB). Requires ADMIN or SUPER_ADMIN permissions.",
    security: [{ bearerAuth: [] }],
    request: {
      params: UpdateRoleParamsSchema,
      body: {
        content: { "application/json": { schema: UpdateRoleInputSchema } },
      },
    },
    responses: {
      [StatusCodes.OK]: {
        description: "Role updated successfully",
        content: { "application/json": { schema: UpdateRoleResponseSchema } },
      },
      [StatusCodes.UNAUTHORIZED]: {
        description: "Unauthorized",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.FORBIDDEN]: {
        description: "Insufficient permissions",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.BAD_REQUEST]: {
        description: "Invalid input",
        content: { "application/json": { schema: ErrorSchema } },
      },
      [StatusCodes.NOT_FOUND]: {
        description: "User not found",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "get",
    path: "/api/user/logins",
    tags: ["User"],
    summary: "Get user login history",
    security: [{ bearerAuth: [] }],
    responses: {
      [StatusCodes.OK]: {
        description: "Login history fetched successfully",
        content: { "application/json": { schema: UserLoginsResponseSchema } },
      },
      [StatusCodes.UNAUTHORIZED]: {
        description: "Unauthorized",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "post",
    path: "/api/user/logout",
    tags: ["User"],
    summary: "Logout current session",
    security: [{ bearerAuth: [] }],
    responses: {
      [StatusCodes.OK]: {
        description: "Logged out successfully",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.UNAUTHORIZED]: {
        description: "Unauthorized",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
  createRoute({
    method: "post",
    path: "/api/user/logout-all",
    tags: ["User"],
    summary: "Logout from all devices/sessions",
    security: [{ bearerAuth: [] }],
    responses: {
      [StatusCodes.OK]: {
        description: "Logged out from all sessions successfully",
        content: { "application/json": { schema: MessageSchema } },
      },
      [StatusCodes.UNAUTHORIZED]: {
        description: "Unauthorized",
        content: { "application/json": { schema: ErrorSchema } },
      },
    },
  }),
];

export default router;