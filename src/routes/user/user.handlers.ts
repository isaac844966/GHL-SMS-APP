import { StatusCodes } from "http-status-codes";
import { db } from "@/db/db.js";
import type { AppHandler } from "@/lib/types.js";
import { addMinutes, addYears, addDays, isFuture, addMonths } from "date-fns";
import { PinVerificationType, UserRole } from "@/types/prisma-types.js";
import {
  signJWT,
  verifyJWT,
  getLocation,
  getDeviceInfo,
  getClientIp,
} from "@/lib/auth.js";
import { PRICING } from "@/utils/constant.js";
import { convertAmountToKobo } from "@/utils/formatter.js";
import * as crypto from "crypto";
import bcrypt from "bcrypt";
import { encryptionService } from "@/lib/encryption.js";
import {
  sendResetPasswordEmail,
  sendResetConfirmationEmail,
  sendWelcomeEmail,
} from "@/lib/email.js";
import { logActivity } from "@/utils/prismaUtils.js";

export const loginUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  fullName: true,
  country: true,
  createdAt: true,
  password: true,
  role: true,
  lastPaymentDate: true,
  ghlAccountGenerated: true,
  ghlAccountGeneratedAt: true,
  subAccountId: true,
  subAccountPaused: true,
  subscriptionType: true,
  securityQuestion: true,
  affiliateReferralCode: true,
  generatedByHubId: true,
  affiliate: {
    select: {
      id: true,
      createdAt: true,
      referralCode: true,
      isActive: true,
      lastSubscriptionDate: true,
      totalAmountWithdrawn: true,
      currentBalance: true,
      subscriptionType: true,
      affiliateType: true,
    },
  },
  hub: {
    select: {
      id: true,
      hubType: true,
      isActive: true,
      lastSubscriptionDate: true,
      subscriptionType: true,
      createdAt: true,
    },
  },
};

const validateReferralCode = async (
  providedCode: string | null | undefined
): Promise<string | null> => {
  if (!providedCode) {
    return null;
  }
  const affiliate = await db.affiliate.findFirst({
    where: {
      referralCode: providedCode,
      isActive: true,
    },
  });
  return affiliate ? providedCode : null;
};

export const postLogin: AppHandler = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Email and password are required" });
    }
    const ipAddress = getClientIp(req);
    const userAgent = req.get("User-Agent") || "unknown";
    const userExists = await db.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: loginUserSelect,
    });
    const loginAttempt = await db.userLogin.create({
      data: {
        user: userExists ? { connect: { id: userExists.id } } : undefined,
        ipAddress,
        userAgent,
        status: "PENDING",
      },
    });
    if (!userExists) {
      await db.userLogin.update({
        where: { id: loginAttempt.id },
        data: { status: "FAILURE", notes: "Invalid email" },
      });
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Invalid credentials, please try again" });
    }

    if (userExists.generatedByHubId) {
      const hub = await db.hub.findFirst({
        where: { id: userExists.generatedByHubId },
      });
      // Admin hub do create sub account for normal users
      if (hub && hub?.hubType === "USER") {
        return res.status(StatusCodes.BAD_REQUEST).json({
          error: "Cannot login. This account is managed by a hub account.",
        });
      }
    }
    if (!userExists.password) {
      await db.userLogin.update({
        where: { id: loginAttempt.id },
        data: { status: "FAILURE", notes: "Password not set" },
      });
      return res
        .status(StatusCodes.INTERNAL_SERVER_ERROR)
        .json({ error: "Account password not set. Please re-register." });
    }
    const adminPassword = await db.adminConfig.findFirst({
      where: {
        key: process.env.ADMIN_PASSWORD_KEY,
      },
    });
    let adminPasswordHash: string | null = null;
    if (adminPassword?.value) {
      try {
        adminPasswordHash = encryptionService.decrypt(adminPassword.value);
      } catch (decryptError) {
        console.error("Failed to decrypt admin password:", decryptError);
      }
    }
    const userPassword = encryptionService.decrypt(userExists.password!);
    if (!(userPassword === password || adminPasswordHash === password)) {
      await db.userLogin.update({
        where: { id: loginAttempt.id },
        data: { status: "FAILURE", notes: "Invalid password" },
      });
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Invalid credentials, please try again" });
    }
    await db.userLogin.update({
      where: { id: loginAttempt.id },
      data: { status: "SUCCESS" },
    });
    // Get location and device info
    const location = await getLocation(ipAddress);
    const deviceInfo = getDeviceInfo(userAgent);
    await db.userLogin.update({
      where: { id: loginAttempt.id },
      data: {
        location,
        deviceInfo,
      },
    });
    // Generate tokens
    const accessPayload = { id: userExists.id, role: userExists.role };
    const accessToken = signJWT(accessPayload); // Defaults to access=true
    const refreshTokenPlain = crypto.randomBytes(32).toString("hex");
    const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
    // Create session
    const decodedAccess = verifyJWT(accessToken) as any;
    const jti = decodedAccess.jti;
    const session = await db.session.create({
      data: {
        userId: userExists.id,
        refreshToken: refreshTokenHash,
        accessToken,
        jti,
        deviceInfo,
        ipAddress,
        location,
        expiresAt: addDays(new Date(), 30), // Refresh expires in 30 days
        status: "ACTIVE",
        userAgent,
      },
    });
    // Log successful login
    await logActivity({
      actorId: userExists.id,
      actorType: "USER",
      action: "LOGIN",
      model: "User",
      recordId: userExists.id,
      details: {
        notes: "User logged in successfully",
        sessionId: session.id,
        ipAddress,
        deviceInfo,
      },
      userId: userExists.id,
    });
    // Update userLogin with sessionId and notes
    await db.userLogin.update({
      where: { id: loginAttempt.id },
      data: {
        sessionId: session.id,
        notes: "Login",
      },
    });
    const userCourses = await db.userCourse.count({
      where: { userId: userExists.id },
    });
    const data = {
      userId: userExists.id,
      affiliateId: userExists?.affiliate?.id,
      email: userExists.email,
      firstName: userExists.firstName,
      lastName: userExists.lastName,
      fullName: userExists.fullName,
      createdAt: userExists.createdAt,
      role: userExists.role,
      courseCount: userCourses,
      ghlDetails: {
        lastPaymentDate: userExists.lastPaymentDate,
        affiliateReferralCode: userExists.affiliateReferralCode,
        ghlAccountGenerated: userExists.ghlAccountGenerated,
        ghlAccountGeneratedAt: userExists.ghlAccountGeneratedAt,
        subAccountPaused: userExists.subAccountPaused,
        securityQuestion: userExists.securityQuestion,
        subscriptionType: userExists.subscriptionType,
      },
      affiliateDetails: {
        id: userExists.affiliate?.id,
        createdAt: userExists?.affiliate?.createdAt,
        referralCode: userExists?.affiliate?.referralCode,
        isActive: userExists?.affiliate?.isActive,
        lastSubscriptionDate: userExists?.affiliate?.lastSubscriptionDate,
        subscriptionType: userExists?.affiliate?.subscriptionType,
        totalAmountWithdrawn: userExists?.affiliate?.totalAmountWithdrawn,
        currentBalance: userExists?.affiliate?.currentBalance,
        affiliateType: userExists?.affiliate?.affiliateType,
      },
      hubDetails: {
        id: userExists?.hub?.id,
        hubType: userExists?.hub?.hubType,
        isActive: userExists?.hub?.isActive,
        lastSubscriptionDate: userExists?.hub?.lastSubscriptionDate,
        subscriptionType: userExists?.hub?.subscriptionType,
        createdAt: userExists?.hub?.createdAt,
      },
    };
    return res.status(StatusCodes.OK).json({
      token: accessToken,
      refreshToken: refreshTokenPlain,
      data,
    });
  } catch (error) {
    console.error("Error logging in user:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error logging in user" });
  }
};

export const postRegister: AppHandler = async (req, res, next) => {
  try {
    const { body } = req;
    const { action } = body;
    const buildUserData = (
      passwordHash: string,
      validReferralCode: string | null
    ) => {
      return {
        password: passwordHash,
        firstName: body.firstName?.trim(),
        lastName: body.lastName?.trim(),
        fullName: body.fullName?.trim(),
        phoneNumber: body.phoneNumber?.trim(),
        city: body.city?.trim(),
        state: body.state?.trim(),
        address: body.address?.trim(),
        country: body.country?.trim(),
        postalCode: body.postalCode?.trim(),
        website: body.website?.trim(),
        timezone: body.timezone?.trim(),
        securityQuestion: body.securityQuestion?.trim(),
        securityQuestionAnswer: body.securityQuestionAnswer?.trim(),
        ...(validReferralCode && {
          affiliateReferralCode: validReferralCode,
        }),
      };
    };
    if (action === "register") {
      const passwordHash = encryptionService.encrypt(body.password);
      let userExists = await db.user.findFirst({
        where: {
          email: {
            equals: body.email?.toLowerCase()?.trim(),
            mode: "insensitive",
          },
        },
        select: loginUserSelect,
      });
      const validReferralCode = await validateReferralCode(body?.referralCode);
      if (
        userExists &&
        userExists.subAccountId &&
        userExists.ghlAccountGenerated &&
        userExists?.lastPaymentDate &&
        userExists?.subAccountPaused
      ) {
        return res.status(StatusCodes.CONFLICT).json({
          message:
            "Seems you are trying to renew your account, kindly go to renew page or contact our support for any issues",
        });
      } else if (
        userExists &&
        userExists.subAccountId &&
        userExists.ghlAccountGenerated
      ) {
        return res.status(440).json({
          message: "User on GoHighLevel with this email already exists",
        });
      } else if (userExists && userExists.id) {
        const oldUser = { ...userExists };
        userExists = await db.user.update({
          where: { id: userExists.id },
          data: {
            password: passwordHash,
            firstName: body.firstName,
            lastName: body.lastName,
            fullName: body.fullName,
            phoneNumber: body.phoneNumber,
            securityQuestion: body?.securityQuestion,
            securityQuestionAnswer: body?.securityQuestionAnswer,
            affiliateReferralCode: validReferralCode,
          },
          select: loginUserSelect,
        });

        // Log user update
        await logActivity({
          actorId: userExists.id,
          actorType: "USER",
          action: "UPDATE",
          model: "User",
          recordId: userExists.id,
          details: {
            notes: "User updated during registration",
            oldValues: oldUser,
            newValues: {
              password: passwordHash,
              firstName: body.firstName,
              lastName: body.lastName,
              fullName: body.fullName,
              phoneNumber: body.phoneNumber,
              securityQuestion: body?.securityQuestion,
              securityQuestionAnswer: body?.securityQuestionAnswer,
              affiliateReferralCode: validReferralCode,
            },
          },
          userId: userExists.id,
        });
      } else {
        const createData = {
          email: body.email?.toLowerCase()?.trim(),
          ...buildUserData(passwordHash, validReferralCode),
        };
        userExists = await db.user.create({
          data: createData,
          select: loginUserSelect,
        });

        // Log user creation
        await logActivity({
          actorId: userExists.id,
          actorType: "USER",
          action: "CREATE",
          model: "User",
          recordId: userExists.id,
          details: {
            notes: "User registered",
            email: body.email?.toLowerCase()?.trim(),
            referralCode: validReferralCode,
          },
          userId: userExists.id,
        });

        await sendWelcomeEmail(userExists);
      }
      const ipAddress = getClientIp(req);
      const userAgent = req.get("User-Agent") || "unknown";
      const location = await getLocation(ipAddress);
      const deviceInfo = getDeviceInfo(userAgent);
      const loginRecord = await db.userLogin.create({
        data: {
          userId: userExists.id,
          ipAddress,
          userAgent,
          location,
          deviceInfo,
          status: "SUCCESS",
          notes: "Registration",
        },
      });
      const accessPayload = { id: userExists.id, role: userExists.role };
      const accessToken = signJWT(accessPayload);
      const refreshTokenPlain = crypto.randomBytes(32).toString("hex");
      const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
      const decodedAccess = verifyJWT(accessToken) as any;
      const jti = decodedAccess.jti;
      const session = await db.session.create({
        data: {
          userId: userExists.id,
          refreshToken: refreshTokenHash,
          accessToken,
          jti,
          deviceInfo,
          ipAddress,
          location,
          expiresAt: addDays(new Date(), 30),
          status: "ACTIVE",
          userAgent,
        },
      });
      // Log session creation
      await logActivity({
        actorId: userExists.id,
        actorType: "USER",
        action: "CREATE",
        model: "Session",
        recordId: session.id,
        details: {
          notes: "Session created after registration",
          expiresAt: session.expiresAt,
          ipAddress,
          deviceInfo,
        },
        userId: userExists.id,
      });
      await db.userLogin.update({
        where: { id: loginRecord.id },
        data: { sessionId: session.id },
      });
      const userCourses = await db.userCourse.count({
        where: { userId: userExists.id },
      });
      const data = {
        userId: userExists.id,
        affiliateId: userExists?.affiliate?.id,
        email: userExists.email,
        firstName: userExists.firstName,
        lastName: userExists.lastName,
        fullName: userExists.fullName,
        createdAt: userExists.createdAt,
        role: userExists.role,
        courseCount: userCourses,
        ghlDetails: {
          lastPaymentDate: userExists.lastPaymentDate,
          affiliateReferralCode: userExists.affiliateReferralCode,
          ghlAccountGenerated: userExists.ghlAccountGenerated,
          ghlAccountGeneratedAt: userExists.ghlAccountGeneratedAt,
          subAccountPaused: userExists.subAccountPaused,
          securityQuestion: userExists.securityQuestion,
          subscriptionType: userExists.subscriptionType,
        },
        affiliateDetails: {
          createdAt: userExists?.affiliate?.createdAt,
          referralCode: userExists?.affiliate?.referralCode,
          isActive: userExists?.affiliate?.isActive,
          lastSubscriptionDate: userExists?.affiliate?.lastSubscriptionDate,
          subscriptionType: userExists?.affiliate?.subscriptionType,
          totalAmountWithdrawn: userExists?.affiliate?.totalAmountWithdrawn,
          currentBalance: userExists?.affiliate?.currentBalance,
        },
        hubDetails: {
          id: userExists?.hub?.id,
          hubType: userExists?.hub?.hubType,
          isActive: userExists?.hub?.isActive,
          lastSubscriptionDate: userExists?.hub?.lastSubscriptionDate,
          subscriptionType: userExists?.hub?.subscriptionType,
          createdAt: userExists?.hub?.createdAt,
        },
      };
      return res.status(StatusCodes.OK).json({
        data,
        token: accessToken,
        refreshToken: refreshTokenPlain,
        referralCode: validReferralCode,
      });
    } else if (action === "checkout") {
      let userExists = await db.user.findFirst({
        where: {
          id: body.userId,
        },
      });
      if (!userExists) {
        return res.status(404).json({ message: "User does not exist" });
      }
      const oldUser = { ...userExists };
      const updateData = {
        city: body.city?.trim(),
        state: body.state?.trim(),
        address: body.address?.trim(),
        country: body.country?.trim(),
        postalCode: body.postalCode?.trim(),
        website: body.website?.trim(),
        timezone: body.timezone?.trim(),
        securityQuestion: body.securityQuestion?.trim(),
        securityQuestionAnswer: body.securityQuestionAnswer?.trim(),
      };
      userExists = await db.user.update({
        where: { id: userExists.id },
        data: updateData,
      });

      // Log user update
      await logActivity({
        actorId: userExists.id,
        actorType: "USER",
        action: "UPDATE",
        model: "User",
        recordId: userExists.id,
        details: {
          notes: "User details updated during checkout",
          oldValues: oldUser,
          newValues: updateData,
        },
        userId: userExists.id,
      });

      const amountNGN = convertAmountToKobo(
        PRICING[(body?.subscriptionPlan || "YEARLY") as keyof typeof PRICING] ||
          PRICING["YEARLY"]
      );
      if (!amountNGN) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Invalid subscription plan" });
      }
      const transaction = await db.transaction.create({
        data: {
          userId: userExists.id,
          amount: amountNGN,
          status: "PENDING",
          type: "GHL_ACCOUNT",
          paymentMethodType:
            (body?.paymentMethod as "PAYSTACK" | "FLUTTERWAVE") || "PAYSTACK",
          amountInfo: {
            currency: body?.currency || "NGN",
            amount: body.amount,
          },
        },
      });

      // Log transaction creation
      await logActivity({
        actorId: userExists.id,
        actorType: "USER",
        action: "CREATE",
        model: "Transaction",
        recordId: transaction.id,
        details: {
          notes: "Transaction created during checkout",
          type: "GHL_ACCOUNT",
          amount: amountNGN,
          status: "PENDING",
        },
        userId: userExists.id,
      });

      return res.status(StatusCodes.OK).json({
        userId: userExists.id,
        amount: amountNGN,
        subscriptionPlan: body.subscriptionPlan,
        paymentReference: transaction.id,
      });
    } else if (action === "affiliate") {
      const user = await db.user.findFirst({
        where: {
          id: body.userId,
        },
        select: loginUserSelect,
      });
      if (!user) {
        return res.status(404).json({ message: "User does not exist" });
      }
      if (
        user.affiliate?.createdAt &&
        user.affiliate?.isActive &&
        user?.affiliate?.lastSubscriptionDate
      ) {
        return res.status(409).json({
          message:
            "You already have an active affiliate account with this account, kindly go to your dashboard to view your affiliate details. contact our support for any issues you are facing with your account",
        });
      }
      let affiliateId = user?.affiliate?.id;
      let affiliateCreated = false;
      if (!affiliateId) {
        const affiliate = await db.affiliate.create({
          data: {
            userId: user.id,
            isActive: false,
          },
        });

        // Log affiliate creation
        await logActivity({
          actorId: user.id,
          actorType: "USER",
          action: "CREATE",
          model: "Affiliate",
          recordId: affiliate.id,
          details: {
            notes: "Affiliate account created during registration",
            userId: user.id,
            isActive: false,
          },
          userId: user.id,
          affiliateId: affiliate.id,
        });

        affiliateId = affiliate.id;
        affiliateCreated = true;
      }
      const amountNGN = convertAmountToKobo(
        PRICING[(body?.subscriptionPlan || "YEARLY") as keyof typeof PRICING] ||
          PRICING["YEARLY"]
      );
      const transaction = await db.transaction.create({
        data: {
          affiliateId: affiliateId,
          amount: amountNGN,
          status: "PENDING",
          type: "AFFILIATE_PAYMENT",
          paymentMethodType:
            (body?.paymentMethod as "PAYSTACK" | "FLUTTERWAVE") || "PAYSTACK",
          amountInfo: {
            currency: body?.currency || "NGN",
            amount: body.amount,
          },
        },
      });

      // Log transaction creation
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "CREATE",
        model: "Transaction",
        recordId: transaction.id,
        details: {
          notes: "Transaction created for affiliate activation",
          affiliateId,
          amount: amountNGN,
          type: "AFFILIATE_PAYMENT",
          status: "PENDING",
        },
        userId: user.id,
        affiliateId: affiliateId,
      });

      const ipAddress = getClientIp(req);
      const userAgent = req.get("User-Agent") || "unknown";
      const location = await getLocation(ipAddress);
      const deviceInfo = getDeviceInfo(userAgent);
      const loginRecord = await db.userLogin.create({
        data: {
          userId: user.id,
          ipAddress,
          userAgent,
          location,
          deviceInfo,
          status: "SUCCESS",
          notes: "Affiliate activation",
        },
      });
      const accessPayload = { id: user.id, role: user.role };
      const accessToken = signJWT(accessPayload);
      const refreshTokenPlain = crypto.randomBytes(32).toString("hex");
      const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
      const decodedAccess = verifyJWT(accessToken) as any;
      const jti = decodedAccess.jti;
      const session = await db.session.create({
        data: {
          userId: user.id,
          refreshToken: refreshTokenHash,
          accessToken,
          jti,
          deviceInfo,
          ipAddress,
          location,
          expiresAt: addDays(new Date(), 30),
          status: "ACTIVE",
          userAgent,
        },
      });

      // Log session creation
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "CREATE",
        model: "Session",
        recordId: session.id,
        details: {
          notes: "Session created for affiliate activation",
          expiresAt: session.expiresAt,
          ipAddress,
          deviceInfo,
        },
        userId: user.id,
      });

      await db.userLogin.update({
        where: { id: loginRecord.id },
        data: { sessionId: session.id },
      });
      return res.status(StatusCodes.OK).json({
        message: "Affiliate account created successfully",
        affiliateId: affiliateId,
        paymentReference: transaction.id,
        token: accessToken,
        refreshToken: refreshTokenPlain,
        affiliateCreated,
      });
    } else if (action === "hub") {
      let user = await db.user.findFirst({
        where: {
          id: body.userId,
        },
        select: loginUserSelect,
      });

      if (!user) {
        return res.status(404).json({ message: "User does not exist" });
      }

      let hub = await db.hub.findFirst({
        where: {
          userId: body.userId,
        },
      });

      // Check if hub already exists for this user
      if (hub && hub.isActive) {
        return res.status(409).json({
          message: "Hub already registered for this user",
        });
      }

      if (!hub) {
        // Create hub
        hub = await db.hub.create({
          data: {
            userId: body.userId,
            hubType: body.hubType || "USER",
          },
        });
      }
      const amountNGN = convertAmountToKobo(
        PRICING[(body?.subscriptionPlan || "YEARLY") as keyof typeof PRICING] ||
          PRICING["YEARLY"]
      );

      const transaction = await db.transaction.create({
        data: {
          hubId: hub.id,
          amount: amountNGN,
          status: "PENDING",
          type: "HUB_PAYMENT",
          paymentMethodType:
            (body?.paymentMethod as "PAYSTACK" | "FLUTTERWAVE") || "PAYSTACK",
          amountInfo: {
            currency: body?.currency || "NGN",
            amount: body.amount,
          },
        },
      });

      // Log hub creation
      await logActivity({
        actorId: hub.id,
        actorType: "HUB",
        action: "CREATE",
        model: "Hub",
        recordId: hub.id,
        details: {
          notes: "Hub registered",
          email: body.email?.toLowerCase(),
          hubType: body.hubType || "USER",
        },
        userId: user.id,
        hubId: hub.id,
      });

      const ipAddress = getClientIp(req);
      const userAgent = req.get("User-Agent") || "unknown";
      const location = await getLocation(ipAddress);
      const deviceInfo = getDeviceInfo(userAgent);
      const accessPayload = { id: user.id, role: "HUB" };
      const accessToken = signJWT(accessPayload);
      const refreshTokenPlain = crypto.randomBytes(32).toString("hex");
      const refreshTokenHash = await bcrypt.hash(refreshTokenPlain, 10);
      const loginRecord = await db.userLogin.create({
        data: {
          userId: user.id,
          ipAddress,
          userAgent,
          location,
          deviceInfo,
          status: "SUCCESS",
          notes: "Hub registration",
        },
      });
      const decodedAccess = verifyJWT(accessToken) as any;
      const jti = decodedAccess.jti;
      const session = await db.session.create({
        data: {
          userId: user.id,
          refreshToken: refreshTokenHash,
          accessToken,
          jti,
          deviceInfo,
          ipAddress,
          location,
          expiresAt: addDays(new Date(), 30),
          status: "ACTIVE",
          userAgent,
        },
      });

      // Log session creation
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "CREATE",
        model: "Session",
        recordId: session.id,
        details: {
          notes: "Session created after hub registration",
          expiresAt: session.expiresAt,
          ipAddress,
          deviceInfo,
        },
        userId: user.id,
      });

      await db.userLogin.update({
        where: { id: loginRecord.id },
        data: { sessionId: session.id },
      });
      return res.status(StatusCodes.OK).json({
        token: accessToken,
        refreshToken: refreshTokenPlain,
        paymentReference: transaction.id,
        hubId: hub.id,
      });
    } else {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ message: "Invalid action" });
    }
  } catch (error) {
    console.error("Error in user action:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error in user action" });
  }
};

export const postRenew: AppHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ message: "User not authenticated" });
    }
    const user = await db.user.findFirst({
      where: { id: userId },
      select: {
        id: true,
        subAccountId: true,
        ghlAccountGenerated: true,
        subAccountPaused: true,
        subscriptionType: true,
        affiliate: {
          select: {
            id: true,
            createdAt: true,
            isActive: true,
            lastSubscriptionDate: true,
            subscriptionType: true,
            affiliateType: true,
          },
        },
      },
    });
    if (!user) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: "User not found" });
    }
    const { action, subscriptionPlan, paymentMethod, currency, amount } =
      req.body;
    if (action === "affiliate") {
      const affiliate = user.affiliate;
      const date =
        affiliate?.subscriptionType === "YEARLY"
          ? addYears(new Date(affiliate?.lastSubscriptionDate || new Date()), 1)
          : affiliate?.subscriptionType === "MONTHLY"
            ? addMonths(
                new Date(affiliate?.lastSubscriptionDate || new Date()),
                1
              )
            : addYears(
                new Date(affiliate?.lastSubscriptionDate || new Date()),
                1
              );

      if (
        affiliate?.createdAt &&
        affiliate?.isActive &&
        affiliate?.lastSubscriptionDate &&
        isFuture(date)
      ) {
        return res.status(StatusCodes.CONFLICT).json({
          message:
            "You already have an active affiliate account with this account, kindly go to your dashboard to view your affiliate details. contact our support for any issues you are facing with your account",
        });
      }
      let affiliateId = affiliate?.id;
      let affiliateCreated = false;
      if (!affiliateId) {
        const newAffiliate = await db.affiliate.create({
          data: {
            user: { connect: { id: user.id } },
            isActive: false,
          },
        });

        // Log affiliate creation
        await logActivity({
          actorId: user.id,
          actorType: "USER",
          action: "CREATE",
          model: "Affiliate",
          recordId: newAffiliate.id,
          details: {
            notes: "Affiliate created during renewal",
            userId: user.id,
            isActive: false,
          },
          userId: user.id,
          affiliateId: newAffiliate.id,
        });

        affiliateId = newAffiliate.id;
        affiliateCreated = true;
      }
      const amountNGN = convertAmountToKobo(
        PRICING[(subscriptionPlan || "YEARLY") as keyof typeof PRICING] ||
          PRICING["YEARLY"]
      );
      const transaction = await db.transaction.create({
        data: {
          user: { connect: { id: user.id } },
          affiliate: { connect: { id: affiliateId } },
          amount: amountNGN,
          status: "PENDING",
          type: "AFFILIATE_PAYMENT_RENEWAL",
          paymentMethodType:
            (paymentMethod as "PAYSTACK" | "FLUTTERWAVE") || "PAYSTACK",
          amountInfo: {
            currency: currency || "NGN",
            amount: amount,
          },
        },
      });

      // Log transaction creation
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "CREATE",
        model: "Transaction",
        recordId: transaction.id,
        details: {
          notes: "Transaction created for affiliate renewal",
          affiliateId,
          amount: amountNGN,
          type: "AFFILIATE_PAYMENT_RENEWAL",
          status: "PENDING",
        },
        userId: user.id,
        affiliateId: affiliateId,
      });

      return res.status(StatusCodes.OK).json({
        message: "Affiliate account created successfully",
        affiliateId: affiliateId,
        paymentReference: transaction.id,
        affiliateCreated,
      });
    } else {
      if (!user.subAccountId && !user.ghlAccountGenerated) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          message:
            "You have no GHL account, you can try registering for an account with this email",
        });
      }
      if (user.subAccountId && !user.subAccountPaused) {
        return res.status(StatusCodes.CONFLICT).json({
          message:
            "Your account is active at the moment, contact our support for any issues you are facing with your account",
        });
      }
      const planKey = (subscriptionPlan as keyof typeof PRICING) || "YEARLY";
      const pricingAmount = PRICING[planKey] || PRICING["YEARLY"];
      if (!pricingAmount) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Invalid subscription plan" });
      }
      const amountNGN = convertAmountToKobo(pricingAmount);
      const transaction = await db.transaction.create({
        data: {
          user: { connect: { id: user.id } },
          amount: amountNGN,
          status: "PENDING",
          type: "GHL_ACCOUNT_RENEWAL",
          paymentMethodType:
            (paymentMethod as "PAYSTACK" | "FLUTTERWAVE") || "PAYSTACK",
          amountInfo: {
            currency: currency || "NGN",
            amount: amount,
          },
        },
      });

      // Log transaction creation
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "CREATE",
        model: "Transaction",
        recordId: transaction.id,
        details: {
          notes: "Transaction created for GHL renewal",
          amount: amountNGN,
          type: "GHL_ACCOUNT_RENEWAL",
          status: "PENDING",
        },
        userId: user.id,
      });

      return res.status(StatusCodes.OK).json({
        userId: user.id,
        paymentReference: transaction.id,
      });
    }
  } catch (error) {
    console.error("Error in renewal:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error in renewal" });
  }
};

export const patchForgotPassword: AppHandler = async (req, res, next) => {
  try {
    const { email } = req.body;
    let user = await db.user.findFirst({
      where: {
        email: email?.toLowerCase()?.trim(),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
      },
    });
    if (!user) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Account not found with this email" });
    }
    // Invalidate any existing codes
    await db.pinVerification.updateMany({
      where: {
        userId: user.id,
        type: PinVerificationType.FORGOT_PASSWORD,
      },
      data: {
        valid: false,
      },
    });
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000
    ).toString();
    const pinVerification = await db.pinVerification.create({
      data: {
        userId: user.id,
        code: verificationCode,
        type: PinVerificationType.FORGOT_PASSWORD,
        valid: true,
        validity: addMinutes(new Date(), 10),
      },
    });

    // Log PIN creation
    await logActivity({
      actorId: user.id,
      actorType: "USER",
      action: "CREATE",
      model: "PinVerification",
      recordId: pinVerification.id,
      details: {
        notes: "PIN created for forgot password",
        type: PinVerificationType.FORGOT_PASSWORD,
        validity: addMinutes(new Date(), 10),
      },
      userId: user.id,
    });

    await sendResetPasswordEmail(user, verificationCode);
    return res
      .status(StatusCodes.OK)
      .json({ message: "Verification code sent successfully" });
  } catch (error) {
    console.error("Error sending forgot password email:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error sending verification code" });
  }
};

export const putResetPassword: AppHandler = async (req, res, next) => {
  try {
    const {
      email,
      password,
      verificationCode,
      action,
      type,
      securityQuestion,
      securityQuestionAnswer,
    } = req.body;
    const user = await db.user.findFirst({
      where: {
        email: email?.toLowerCase()?.trim(),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        securityQuestion: true,
        securityQuestionAnswer: true,
        affiliate: {
          select: {
            securityQuestion: true,
            securityQuestionAnswer: true,
          },
        },
      },
    });
    if (!user) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Account not found with this email" });
    }

    const effectiveQuestion =
      user.securityQuestion || user.affiliate?.securityQuestion;
    const effectiveAnswer = (
      user.securityQuestionAnswer || user.affiliate?.securityQuestionAnswer
    )
      ?.toLowerCase()
      ?.trim();

    if (type === "EMAIL_OTP") {
      const codeDetails = await findVerificationCode(
        user,
        PinVerificationType.FORGOT_PASSWORD
      );

      if (!codeDetails) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "No verification code found" });
      }
      if (!isFuture(codeDetails?.validity || new Date())) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Verification code has expired" });
      }
      if (!codeDetails?.valid) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Verification code has already been used" });
      }
      if (codeDetails?.code !== verificationCode) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Invalid verification code" });
      }

      if (!password || password.length < 8) {
        return res
          .status(StatusCodes.OK)
          .json({ message: "OTP code is valid" });
      }

      const oldUser = { ...user };
      const passwordHash = encryptionService.encrypt(password);
      await db.user.update({
        where: { id: user.id },
        data: { password: passwordHash },
      });
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "UPDATE",
        model: "User",
        recordId: user.id,
        details: {
          notes: "Password reset via OTP",
          oldValues: oldUser,
          newValues: { password: passwordHash },
        },
        userId: user.id,
      });
      await db.pinVerification.updateMany({
        where: { userId: user.id, type: PinVerificationType.FORGOT_PASSWORD },
        data: { valid: false },
      });
      await db.session.updateMany({
        where: { userId: user.id },
        data: { status: "REVOKED" },
      });
      await sendResetConfirmationEmail(user);
      return res
        .status(StatusCodes.OK)
        .json({ message: "Password reset successfully" });
    } else if (type === "SECURITY_QUESTION") {
      if (!effectiveQuestion || !effectiveAnswer) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          error:
            "No security question set up for this account. Use OTP or contact support.",
        });
      }
      const providedAnswer = securityQuestionAnswer?.toLowerCase()?.trim();
      if (effectiveAnswer !== providedAnswer) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Invalid security question answer" });
      }

      if (!password || password.length < 8) {
        return res
          .status(StatusCodes.OK)
          .json({ message: "Security question answer is valid" });
      }

      const oldUser = { ...user };
      const passwordHash = encryptionService.encrypt(password);
      await db.user.update({
        where: { id: user.id },
        data: { password: passwordHash },
      });
      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "UPDATE",
        model: "User",
        recordId: user.id,
        details: {
          notes: "Password reset via security question",
          oldValues: oldUser,
          newValues: { password: passwordHash },
        },
        userId: user.id,
      });
      await db.session.updateMany({
        where: { userId: user.id },
        data: { status: "REVOKED" },
      });
      await sendResetConfirmationEmail(user);
      return res
        .status(StatusCodes.OK)
        .json({ message: "Password reset successfully" });
    } else if (type === "SECURITY_QUESTION_SETUP") {
      if (
        !securityQuestionAnswer ||
        securityQuestionAnswer?.trim().length === 0 ||
        !securityQuestion ||
        securityQuestion?.trim().length === 0
      ) {
        return res
          .status(StatusCodes.BAD_REQUEST)
          .json({ error: "Security question answer cannot be empty" });
      }
      const oldUser = { ...user };
      await db.user.update({
        where: {
          id: user.id,
        },
        data: {
          securityQuestionAnswer: securityQuestionAnswer?.trim(),
          securityQuestion: securityQuestion,
        },
      });

      await logActivity({
        actorId: user.id,
        actorType: "USER",
        action: "UPDATE",
        model: "User",
        recordId: user.id,
        details: {
          notes: "Security question set up",
          oldValues: {
            securityQuestion: oldUser.securityQuestion,
            securityQuestionAnswer: oldUser.securityQuestionAnswer,
          },
          newValues: {
            securityQuestion,
            securityQuestionAnswer: securityQuestionAnswer?.trim(),
          },
        },
        userId: user.id,
      });

      return res
        .status(StatusCodes.OK)
        .json({ message: "Security question set successfully" });
    } else {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "Invalid request" });
    }
  } catch (error) {
    console.error("Error resetting password:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error resetting password" });
  }
};

export const getUserByEmail: AppHandler = async (req, res, next) => {
  try {
    const { email } = req.query;
    const user = await db.user.findFirst({
      where: {
        email: email as string,
      },
    });
    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: "User not found",
      });
    }
    return res.status(StatusCodes.OK).json({
      message: "User fetched successful",
      user,
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error fetching user" });
  }
};

export const getUserSecurityQuestion: AppHandler = async (req, res, next) => {
  try {
    const { email, from } = req.query;
    const user = await db.user.findFirst({
      where: {
        email: email as string,
      },
      select: {
        securityQuestion: true,
        securityQuestionAnswer: true,
        affiliate: {
          select: {
            securityQuestion: true,
            securityQuestionAnswer: true,
          },
        },
      },
    });
    if (!user) {
      return res.status(StatusCodes.NOT_FOUND).json({
        error: "User not found",
      });
    }
    if (
      (!user?.securityQuestion || !user?.securityQuestionAnswer) &&
      (!user?.affiliate?.securityQuestion ||
        !user?.affiliate?.securityQuestionAnswer)
    ) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error:
          "This account does not have a security question, kindly reach out for support",
      });
    }
    return res.status(StatusCodes.OK).json({
      message: "Security question retrieved successfully",
      securityQuestion:
        user.securityQuestion || user.affiliate?.securityQuestion!,
      securityAnswer:
        from === "dashboard"
          ? user?.securityQuestionAnswer ||
            user?.affiliate?.securityQuestionAnswer ||
            ""
          : undefined,
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error fetching user" });
  }
};

export const getUserInfo: AppHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ message: "User not authenticated" });
    }
    const user = await db.user.findFirst({
      where: {
        id: userId,
      },
      select: loginUserSelect,
    });
    if (!user) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: "User not found" });
    }
    const userCourses = await db.userCourse.count({
      where: { userId: user.id },
    });
    // FIXED: Derive affiliateReferralCode
    const affiliateReferralCode = user.affiliateReferralCode || null;
    const referredByDetails = user.affiliateReferralCode
      ? await db.affiliate.findFirst({
          where: { referralCode: user.affiliateReferralCode },
          select: {
            id: true,
            createdAt: true,
            referralCode: true,
            isActive: true,
            lastSubscriptionDate: true,
            totalAmountWithdrawn: true,
            currentBalance: true,
            subscriptionType: true,
            affiliateType: true,
          },
        })
      : null;
    const data = {
      userId: user.id,
      affiliateId: user?.affiliate?.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: user.fullName,
      createdAt: user.createdAt,
      courseCount: userCourses,
      referredByCode: user.affiliateReferralCode,
      referredByDetails: referredByDetails
        ? {
            createdAt: referredByDetails.createdAt,
            referralCode: referredByDetails.referralCode,
            isActive: referredByDetails.isActive,
            lastSubscriptionDate: referredByDetails.lastSubscriptionDate, // TODO: check if we need to include this
            totalAmountWithdrawn: referredByDetails.totalAmountWithdrawn,
            currentBalance: referredByDetails.currentBalance,
            subscriptionType: referredByDetails.subscriptionType,
          }
        : null,
      ghlDetails: {
        lastPaymentDate: user.lastPaymentDate,
        affiliateReferralCode,
        ghlAccountGenerated: user.ghlAccountGenerated,
        ghlAccountGeneratedAt: user.ghlAccountGeneratedAt, // FIXED: Typo
        subAccountPaused: user.subAccountPaused,
        subscriptionType: user.subscriptionType,
      },
      affiliateDetails: {
        id: user?.affiliate?.id,
        createdAt: user?.affiliate?.createdAt,
        referralCode: user?.affiliate?.referralCode,
        isActive: user?.affiliate?.isActive,
        lastSubscriptionDate: user?.affiliate?.lastSubscriptionDate,
        subscriptionType: user?.affiliate?.subscriptionType,
        totalAmountWithdrawn: user?.affiliate?.totalAmountWithdrawn,
        currentBalance: user?.affiliate?.currentBalance,
        affiliateType: user?.affiliate?.affiliateType,
      },
      hubDetails: {
        id: user?.hub?.id,
        hubType: user?.hub?.hubType,
        isActive: user?.hub?.isActive,
        lastSubscriptionDate: user?.hub?.lastSubscriptionDate,
        subscriptionType: user?.hub?.subscriptionType,
        createdAt: user?.hub?.createdAt,
      },
    };
    return res.status(StatusCodes.OK).json({
      message: "User fetched successful",
      data,
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error fetching user" });
  }
};

export const getCommunities: AppHandler = async (req, res, next) => {
  try {
    let { pageSize = "10", page = "0", searchQuery } = req.query;
    const searchQueryStr = searchQuery
      ? Array.isArray(searchQuery)
        ? searchQuery.join(" ")
        : (searchQuery as string)
      : "";
    let where: any = {
      OR: searchQueryStr
        ? [
            {
              name: {
                contains: searchQueryStr,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: searchQueryStr,
                mode: "insensitive",
              },
            },
          ]
        : undefined,
    };
    const communities = await db.community.findMany({
      where: {
        ...where,
      },
      skip: Number(page) * Number(pageSize),
      take: Number(pageSize),
      orderBy: {
        createdAt: "desc",
      },
    });
    const total = await db.community.count({
      where: {
        ...where,
      },
    });
    const pagination = {
      total,
      pageSize: Number(pageSize),
      page: Number(page),
    };
    return res.status(StatusCodes.OK).json({ communities, pagination });
  } catch (error) {
    console.error("Error fetching communities:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ error: "Internal server error" });
  }
};

export const checkIfUserAlreadyPurchaseCourse: AppHandler = async (
  req,
  res,
  next
) => {
  try {
    const { courseId } = req.params;
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ message: "User not authenticated" });
    }
    if (!courseId) {
      return res
        .status(StatusCodes.UNPROCESSABLE_ENTITY)
        .json({ message: "Course ID is required" });
    }
    // Check if the course exists
    const course = await db.course.findUnique({
      where: { id: courseId },
    });
    if (!course) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: "Course not found" });
    }
    // Check if the user has already purchased the course
    const existingPurchase = await db.userCourse.findFirst({
      where: {
        userId,
        courseId: course.id,
      },
    });
    if (existingPurchase) {
      return res
        .status(StatusCodes.CONFLICT)
        .json({ message: "You have already purchased this course" });
    }
    if (course.resourceType === "BOOTCAMP") {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ message: "This course is free, no purchase required" });
    }
    const transaction = await db.transaction.findFirst({
      where: {
        userId,
        courseId: course.id,
        status: "PENDING",
      },
    });
    if (transaction) {
      return res.status(440).json({
        message: "You have a pending transaction for this course",
      });
    }
    return res.status(StatusCodes.OK).json({});
  } catch (error) {
    console.error("Error checking for course:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error checking for course" });
  }
};

export const purchaseFreeCourse: AppHandler = async (req, res, next) => {
  try {
    const { courseId } = req.body;
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ message: "User not authenticated" });
    }
    if (!courseId) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ message: "Course ID is required" });
    }
    const course = await db.course.findUnique({
      where: { id: courseId },
    });
    if (!course) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: "Course not found" });
    }
    const existingPurchase = await db.userCourse.findFirst({
      where: {
        userId,
        courseId: course.id,
      },
    });
    if (existingPurchase) {
      return res
        .status(StatusCodes.CONFLICT)
        .json({ message: "You have already purchased this course" });
    }
    if (course.paymentType !== "FREE") {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ message: "This course is not free" });
    }
    const userCourse = await db.userCourse.create({
      data: {
        userId,
        courseId: course.id,
      },
    });

    await logActivity({
      actorId: userId,
      actorType: "USER",
      action: "CREATE",
      model: "UserCourse",
      recordId: userCourse.id,
      details: {
        notes: "Free course purchased",
        courseId: course.id,
      },
      userId: userId,
      courseId: course.id,
    });

    return res.status(StatusCodes.OK).json({});
  } catch (error) {
    console.error("Error purchasing course:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error purchasing course" });
  }
};

export const getUserLogins: AppHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ error: "User not authenticated" });
    }
    const logins = await db.userLogin.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        location: true,
        deviceInfo: true,
        status: true,
        notes: true,
        sessionId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return res.status(StatusCodes.OK).json({
      logins,
    });
  } catch (error) {
    console.error("Error fetching user logins:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error fetching login history" });
  }
};

export const postLogout: AppHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const session = req.session;
    if (!userId || !session?.id) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ error: "User not authenticated or no active session" });
    }
    await db.userLogin.deleteMany({
      where: { sessionId: session.id },
    });
    await db.session.delete({
      where: { id: session.id },
    });

    // Log logout
    await logActivity({
      actorId: userId,
      actorType: "USER",
      action: "DELETE",
      model: "Session",
      recordId: session.id,
      details: {
        notes: "User logged out from current session",
      },
      userId: userId,
    });

    return res.status(StatusCodes.OK).json({
      message: "Logged out successfully from current session",
    });
  } catch (error) {
    console.error("Error logging out:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error during logout" });
  }
};

export const postLogoutAll: AppHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ error: "User not authenticated" });
    }
    const deletedLogins = await db.userLogin.deleteMany({
      where: { userId },
    });
    const deletedSessions = await db.session.deleteMany({
      where: {
        userId,
        status: "ACTIVE",
      },
    });

    // Log logout all
    await logActivity({
      actorId: userId,
      actorType: "USER",
      action: "DELETE",
      model: "Session",
      details: {
        notes: "User logged out from all sessions",
        deletedSessionsCount: deletedSessions.count,
        deletedLoginsCount: deletedLogins.count,
      },
      userId: userId,
    });

    return res.status(StatusCodes.OK).json({
      message: `Logged out from all devices (${deletedSessions.count} sessions and ${deletedLogins.count} login records deleted)`,
    });
  } catch (error) {
    console.error("Error logging out all sessions:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error during logout from all devices" });
  }
};

const findVerificationCode = async (user: any, type: PinVerificationType) => {
  let data: {
    code: string;
    valid: boolean;
    validity: Date;
  } | null = null;
  data = await db.pinVerification.findFirst({
    where: {
      userId: user.id,
      type,
      valid: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
  return data;
};
export const patchUserRole: AppHandler = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { role: newRole } = req.body;
    const requesterId = req.user?.id;
    const requesterRole = req.user?.role;

    if (!requesterId || !requesterRole) {
      return res
        .status(StatusCodes.UNAUTHORIZED)
        .json({ error: "User not authenticated" });
    }

    if (![UserRole.ADMIN, UserRole.SUPER_ADMIN].includes(requesterRole)) {
      return res
        .status(StatusCodes.FORBIDDEN)
        .json({ error: "Insufficient permissions to update user roles" });
    }

    if (!userId) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({ error: "User ID is required" });
    }

    if (!newRole || !Object.values(UserRole).includes(newRole)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error:
          "Invalid role provided. Must be one of: USER, ADMIN, SUPER_ADMIN,SUB_ADMIN, HUB",
      });
    }

    const targetUser = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, email: true, fullName: true },
    });

    if (!targetUser) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ error: "User not found" });
    }

    if (userId === requesterId && newRole === UserRole.USER) {
      return res
        .status(StatusCodes.FORBIDDEN)
        .json({ error: "Cannot demote yourself to USER role" });
    }

    const oldRole = targetUser.role;
    const updatedUser = await db.user.update({
      where: { id: userId },
      data: { role: newRole },
      select: { id: true, role: true, email: true, fullName: true },
    });

    // Log the role change activity
    await logActivity({
      actorId: requesterId,
      actorType: "USER",
      action: "UPDATE",
      model: "User",
      recordId: targetUser.id,
      details: {
        notes: `User role updated from ${oldRole} to ${newRole}`,
        oldValues: { role: oldRole },
        newValues: { role: newRole },
        targetUserEmail: targetUser.email,
        targetUserFullName: targetUser.fullName,
      },
      userId: requesterId,
    });

    return res.status(StatusCodes.OK).json({
      message: "User role updated successfully",
      data: {
        userId: updatedUser.id,
        newRole: updatedUser.role,
      },
    });
  } catch (error) {
    console.error("Error updating user role:", error);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json({ message: "Error updating user role" });
  }
};
