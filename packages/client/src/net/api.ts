import type { Appearance, ClassId } from "@prismara/shared";

const API = import.meta.env.VITE_API_URL || "";

export async function register(email: string, password: string) {
  const res = await fetch(`${API}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Register failed");
  return data as { token: string; user: { id: string; email: string } };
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
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Unauthorized");
  return data as {
    user: { id: string; email: string };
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
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Create failed");
  return data;
}

export function gameServerUrl(): string {
  if (import.meta.env.VITE_GAME_URL) return import.meta.env.VITE_GAME_URL;
  const proto = location.protocol === "https:" ? "wss" : "ws";
  if (location.port === "5173") return `${proto}://${location.hostname}:2567`;
  return `${proto}://${location.host}`;
}
