import type { Auth } from "./auth.js";

/**
 * Holds the single auth instance created by the running server.
 *
 * Kept separate from `app.ts` so middlewares can read it without importing the
 * Express application (and without creating a circular dependency through the
 * route table). The server sets it through `registerAuthHandler` and clears it
 * on re-initialisation or reconnection.
 */
let currentAuth: Auth | null = null;

export const setAuthInstance = (auth: Auth | null): void => {
  currentAuth = auth;
};

export const getAuthInstance = (): Auth | null => currentAuth;
