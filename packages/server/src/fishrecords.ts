import { FISH, type FishRecordInfo } from "@lumerus/shared";
import { prisma } from "./db.js";

/**
 * The heaviest of each species anyone has landed. Kept in memory once loaded, written through
 * to the database on a new record.
 */
let cache: Map<string, FishRecordInfo> | null = null;

async function load(): Promise<Map<string, FishRecordInfo>> {
  if (cache) return cache;
  const rows = await prisma.fishRecord.findMany();
  cache = new Map(rows.filter((r) => FISH[r.species]).map((r) => [r.species, { species: r.species, weight: r.weight, name: r.name, at: r.at.getTime() }]));
  return cache;
}

export async function allRecords(): Promise<FishRecordInfo[]> {
  return [...(await load()).values()];
}

/** Put a catch up against the record. True if it beat it (or there was none). */
export async function offerRecord(species: string, weight: number, characterId: string, name: string): Promise<boolean> {
  const records = await load();
  const had = records.get(species);
  if (had && had.weight >= weight) return false;
  const at = new Date();
  records.set(species, { species, weight, name, at: at.getTime() });
  await prisma.fishRecord.upsert({
    where: { species },
    create: { species, weight, characterId, name, at },
    update: { weight, characterId, name, at },
  });
  return true;
}
