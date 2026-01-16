import bcrypt from "bcryptjs";

const SALT_ROUNDS = 14

export async function hashPassword(password: string): Promise<string> {
  if (!password || typeof password !== "string") {
    throw new Error("Invalid password provided");
  }
  return await bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  if (!password || typeof password !== "string" || !hash) {
    return false;
  }
  return await bcrypt.compare(password, hash);
}
