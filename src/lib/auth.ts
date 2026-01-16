import jwt from "jsonwebtoken";
import { db } from "@/db/db.js";
import { Request, Response, NextFunction } from "express";
import { env } from "process";
import crypto from "crypto";
import { AppHandler } from "@/lib/types.js";

const JWT_SECRET = env.JWT_SECRET || "your-secret-key";
const ACCESS_EXPIRES_IN = "28800m";
const REFRESH_EXPIRES_IN = "30d";
interface IpApiResponse {
  city?: string;
  country_name?: string;
  latitude?: number;
  longitude?: number;
}
export const getLocation = async (ip: string): Promise<any> => {
  if (ip === "::1" || ip === "127.0.0.1" || !ip || ip === "unknown") {
    return { city: "Local", country: "Local", lat: 0, lng: 0 };
  }
  try {
    const response = await fetch(`https://ipapi.co/${ip}/json/`);
    if (!response.ok) throw new Error("Geolocation failed");
    const data = (await response.json()) as IpApiResponse;
    return {
      city: data.city || "Unknown",
      country: data.country_name || "Unknown",
      lat: data.latitude || 0,
      lng: data.longitude || 0,
    };
  } catch (error) {
    console.error("Geolocation error:", error);
    return { city: "Unknown", country: "Unknown", lat: 0, lng: 0 };
  }
};

export const getDeviceInfo = (userAgent: string): any => {
  const ua = userAgent || "";
  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  let os = "Unknown";
  let browser = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";
  if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Safari")) browser = "Safari";
  return { os, browser, isMobile, raw: ua };
};

export const signJWT = (
  payload: { id: string; role?: string },
  isAccess = true
) => {
  const jti = crypto.randomUUID();
  const expiresIn = isAccess ? ACCESS_EXPIRES_IN : REFRESH_EXPIRES_IN;
  return jwt.sign(payload, JWT_SECRET, { jwtid: jti, expiresIn });
};

export const verifyJWT = (token: string) => {
  return jwt.verify(token, JWT_SECRET);
};

export const getClientIp = (req: Request): string => {
  const forwarded = req.headers["x-forwarded-for"] as string;
  const realIp = req.headers["x-real-ip"] as string;
  const cfConnectingIp = req.headers["cf-connecting-ip"] as string;

  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  if (realIp) {
    return realIp;
  }
  if (cfConnectingIp) {
    return cfConnectingIp;
  }
  return req.ip || req.connection.remoteAddress || "unknown";
};

export const authenticate = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = verifyJWT(token) as {
      id: string;
      role?: string;
      jti: string;
    };
    req.decoded = decoded;

    const session = await db.session.findFirst({
      where: {
        jti: decoded.jti,
        userId: decoded.id,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
      },
    });

    if (!session) {
      return res.status(401).json({ error: "Invalid or revoked session" });
    }

    const user = await db.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        isActive: true,
        firstName: true,
        lastName: true,
        role: true,
        securityQuestionAnswer: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: "User not found or inactive" });
    }

    req.user = user;
    req.session = session;

    const affiliate = await db.affiliate.findFirst({
      where: { userId: user.id },
      select: {
        id: true,
        currentBalance: true,
        totalAmountWithdrawn: true,
        totalEarnings: true,
        referralCode: true,
        isActive: true,
      },
    });

    if (affiliate) {
      req.affiliate = affiliate;
    }

    await db.session.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date() },
    });

    next();
  } catch (error) {
    console.error("Auth error:", error);
    return res.status(401).json({ error: "Invalid token" });
  }
};

export const authorize = (allowedRoles: string[]) => {
  return (req: any, res: Response, next: NextFunction) => {
    if (!req.user?.role || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
};

export const authService = {
  authenticate,
  authorize,
  generateToken: signJWT,
};
