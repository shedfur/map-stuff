import { createHmac } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "admin-session";
export const getAdminSessionToken = () => {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return "";
  return createHmac("sha256", process.env.ADMIN_SESSION_TOKEN || password)
    .update("atlas-admin:" + password)
    .digest("hex");
};
export const isAdminCookieValid = (value) =>
  Boolean(value) && value === getAdminSessionToken();
