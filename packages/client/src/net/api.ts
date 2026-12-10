import type { Appearance, ChannelInfo, ClassId, DesignInfo, InviteState } from "@lumerus/shared";

const API = import.meta.env.VITE_API_URL || "";

/** The server no longer accepts our token: the only way forward is to log in again. */
export class SessionExpired extends Error {
  constructor() {
    super("Your session has expired. Log in again.");
  }
}

/** `agreed`: the player is 13 or older and accepts the Terms and Privacy Policy. */
export async function register(email: string, password: string, agreed: boolean, invite?: string | null) {
  const res = await fetch(`${API}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, agreed, ...(invite ? { invite } : {}) }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Register failed");
  return data as { token: string; user: { id: string; email: string } };
}

/** "Play now": a guest account, no email or password. */
export async function playAsGuest(agreed: boolean, invite?: string | null) {
  const res = await fetch(`${API}/api/auth/guest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agreed, ...(invite ? { invite } : {}) }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not start a guest game");
  return data as { token: string; user: { id: string; email: null; guest: true } };
}

/** Give a guest account an email and password. Returns the new login token. */
export async function saveAccount(token: string, email: string, password: string) {
  const res = await fetch(`${API}/api/auth/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not save your account");
  return data as { token: string; user: { id: string; email: string; guest: false } };
}

export async function login(email: string, password: string) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");
  return data as { token: string; user: { id: string; email: string } };
}

export async function fetchMe(token: string) {
  const res = await fetch(`${API}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  // only the server saying no ends the session; a server that is down or restarting does not
  if (res.status === 401) throw new SessionExpired();
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Couldn't reach the server");
  return data as {
    user: { id: string; email: string | null; guest: boolean };
    characters: {
      id: string;
      name: string;
      classId: ClassId;
      level: number;
      appearance: Appearance;
      mapId: string;
    }[];
  };
}

export async function createCharacter(
  token: string,
  body: { name: string; classId: ClassId; appearance: Appearance }
) {
  const res = await fetch(`${API}/api/auth/characters`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new SessionExpired();
  if (!res.ok) throw new Error(data.error || "The server didn't answer. Try again in a moment.");
  return data;
}

export interface WorldStats {
  online: number;
  heroes: number;
  guilds: number;
  raidClears: number;
  monstersSlain: number;
  fishCaught: number;
}

/** World totals for the login screen. Null when the server can't say: the screen just leaves them out. */
export async function fetchWorldStats(): Promise<WorldStats | null> {
  try {
    const res = await fetch(`${API}/api/stats`);
    return res.ok ? ((await res.json()) as WorldStats) : null;
  } catch {
    return null;
  }
}

export function gameServerUrl(): string {
  if (import.meta.env.VITE_GAME_URL) return import.meta.env.VITE_GAME_URL;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  if (location.port === "5173") return `${proto}://${location.hostname}:2567`;
  return `${proto}://${location.host}`;
}

/* ---------------------------------------------------------------- designs */

async function designCall(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}/api/designs${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || (res.status === 413 ? "That design is too large to save" : "The design server didn't answer"));
  }
  return res;
}

export async function listDesigns(token: string, characterId: string): Promise<DesignInfo[]> {
  const res = await designCall(token, `?characterId=${encodeURIComponent(characterId)}`);
  return (await res.json()).designs;
}

/** Save a painted design. Pass `id` to replace an existing one. */
export async function saveDesign(token: string, characterId: string, name: string, png: Blob, id?: string): Promise<DesignInfo> {
  const q = new URLSearchParams({ characterId, name, slot: "shirt" });
  if (id) q.set("id", id);
  const res = await designCall(token, `?${q}`, { method: "PUT", headers: { "Content-Type": "image/png" }, body: png });
  return (await res.json()).design;
}

export async function loadDesignImage(token: string, characterId: string, id: string): Promise<ImageBitmap> {
  const res = await designCall(token, `/${encodeURIComponent(id)}/image?characterId=${encodeURIComponent(characterId)}`);
  return createImageBitmap(await res.blob());
}

export async function deleteDesign(token: string, characterId: string, id: string): Promise<void> {
  await designCall(token, `/${encodeURIComponent(id)}?characterId=${encodeURIComponent(characterId)}`, { method: "DELETE" });
}

/** Player counts per channel for a map. Empty for maps without channels. */
export async function fetchChannels(mapId: string) {
  const res = await fetch(`${API}/api/channels?mapId=${encodeURIComponent(mapId)}`);
  if (!res.ok) throw new Error("Could not load channels");
  return ((await res.json()) as { channels: ChannelInfo[] }).channels;
}

/**
 * Open a Stripe Checkout page for a gem pack. Returns the page's address. The player must have asked
 * for the gems at once, which ends the EU/UK right to cancel once they arrive.
 */
export async function startGemCheckout(token: string, packId: string): Promise<string> {
  const res = await fetch(`${API}/api/shop/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ packId, instantDelivery: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || "The payment page did not open. Try again.");
  return data.url as string;
}

/** Ask for a password reset email. Always answers the same way, account or not. */
export async function requestPasswordReset(email: string): Promise<string> {
  const res = await fetch(`${API}/api/auth/forgot`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "That didn't go through. Try again.");
  return data.message as string;
}

/** The secret from a reset link was refused: too old, or used already. */
export class ResetLinkExpired extends Error {}

/** Set a new password with the secret from the email. Signs in on success. */
export async function resetPassword(token: string, password: string) {
  const res = await fetch(`${API}/api/auth/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data.expired ? new ResetLinkExpired(data.error) : new Error(data.error || "That didn't go through. Try again.");
  return data as { token: string; user: { id: string; email: string } };
}

/** Your invite code, the friends who joined with it, and who invited you. */
export async function fetchInvites(token: string): Promise<InviteState> {
  const res = await fetch(`${API}/api/invites`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not load your invites");
  return data as InviteState;
}

/** Who sent an invite link: their character's name (null before they've made one), or null if the link isn't valid. */
export async function fetchInviteFrom(code: string): Promise<{ name: string | null } | null> {
  const res = await fetch(`${API}/api/invites/from/${encodeURIComponent(code)}`);
  if (!res.ok) return null;
  const data = await res.json();
  return { name: typeof data.name === "string" ? data.name : null };
}

/**
 * Count a step for the visitor stats. No cookies and nothing kept in the browser; the server
 * counts by a hash that changes every day. Never throws and never waits.
 */
export function countStep(e: "visit" | "play_click", extra?: { ref?: string; tag?: string }) {
  try {
    void fetch(`${API}/api/visits/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ e, ...extra }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* counting is never worth an error */
  }
}
