// JWT helpers using 'jose' (works on Workers, no Node crypto needed).

import { SignJWT, jwtVerify } from "jose";

export type TokenKind =
  | "platform_admin"
  | "operator"
  | "staff"
  | "customer";

export interface TokenPayload {
  kind: TokenKind;
  sub: string; // subject id
  operatorId?: string;
  role?: string;
}

export async function signToken(
  payload: TokenPayload,
  secret: string,
  expiresIn: string = "7d"
): Promise<string> {
  const key = new TextEncoder().encode(secret);
  return await new SignJWT(payload as any)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

export async function verifyToken(
  token: string,
  secret: string
): Promise<TokenPayload | null> {
  try {
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, key);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}
