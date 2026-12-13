/**
 * Achievements: milestones counted per character. Each one, once reached, unlocks a title the
 * player can wear under their name, and pays a few shards.
 */

/** What is counted. Most are stored in progress.stats; level and quests are read off the character. */
export type StatKey = "kill" | "kill_slime" | "kill_boss" | "raid" | "fish" | "fish_species" | "fish_trophy" | "derby_win" | "race" | "race_win" | "gather" | "bounty" | "calendar" | "level" | "quests";

export type AchievementCategory = "Combat" | "Life" | "Adventure";

export interface AchievementDef {
  id: string;
  /** The title it unlocks, and the achievement's name. */
  title: string;
  category: AchievementCategory;
  stat: StatKey;
  goal: number;
  description: string;
  shards: number;
}

const a = (id: string, title: string, category: AchievementCategory, stat: StatKey, goal: number, description: string, shards: number): AchievementDef => ({
  id,
  title,
  category,
  stat,
  goal,
  description,
  shards,
});

/** In the order the window lists them. */
export const ACHIEVEMENT_LIST: AchievementDef[] = [
  a("kill_100", "Monster Hunter", "Combat", "kill", 100, "Defeat 100 monsters", 100),
  a("kill_1000", "Seasoned Slayer", "Combat", "kill", 1000, "Defeat 1,000 monsters", 500),
  a("kill_10000", "Legend of the Wilds", "Combat", "kill", 10000, "Defeat 10,000 monsters", 2500),
  a("slime_100", "Slime Squasher", "Combat", "kill_slime", 100, "Defeat 100 slimes", 100),
  a("slime_1000", "Slayer of 1,000 Slimes", "Combat", "kill_slime", 1000, "Defeat 1,000 slimes", 600),
  a("boss_1", "Bossbreaker", "Combat", "kill_boss", 1, "Defeat a dungeon boss", 150),
  a("boss_25", "Dungeon Delver", "Combat", "kill_boss", 25, "Defeat 25 dungeon bosses", 800),
  a("raid_1", "Cathedral Breaker", "Combat", "raid", 1, "Clear the Glass Cathedral raid", 400),
  a("raid_10", "Glassbane", "Combat", "raid", 10, "Clear the Glass Cathedral raid 10 times", 2000),
  a("fish_10", "Angler", "Life", "fish", 10, "Catch 10 fish", 50),
  a("fish_100", "Master Angler", "Life", "fish", 100, "Catch 100 fish", 300),
  a("fish_1000", "Lord of the Lakes", "Life", "fish", 1000, "Catch 1,000 fish", 1500),
  a("species_10", "Fish Finder", "Life", "fish_species", 10, "Catch 10 different kinds of fish", 300),
  a("species_all", "Keeper of the Tides", "Life", "fish_species", 19, "Catch every kind of fish in the Fish Log", 2500),
  a("trophy_10", "Trophy Hunter", "Life", "fish_trophy", 10, "Land 10 trophy-sized fish", 600),
  a("derby_1", "Derby Champion", "Life", "derby_win", 1, "Win a Coral Derby", 500),
  a("gather_100", "Prospector", "Life", "gather", 100, "Break 100 ore veins", 200),
  a("gather_1000", "Mountain Mover", "Life", "gather", 1000, "Break 1,000 ore veins", 1200),
  a("level_10", "Rising Star", "Adventure", "level", 10, "Reach level 10", 200),
  a("level_20", "Corebound Champion", "Adventure", "level", 20, "Reach level 20", 1000),
  a("quests_10", "Helping Hand", "Adventure", "quests", 10, "Complete 10 quests", 200),
  a("bounty_10", "Bounty Hunter", "Adventure", "bounty", 10, "Claim 10 bounties", 150),
  a("bounty_100", "Most Wanted", "Adventure", "bounty", 100, "Claim 100 bounties", 1000),
  a("calendar_7", "Regular", "Adventure", "calendar", 7, "Claim 7 login rewards", 100),
  a("calendar_28", "Faithful", "Adventure", "calendar", 28, "Claim 28 login rewards", 500),
  a("race_1", "Rookie Racer", "Adventure", "race", 1, "Finish a kart race", 50),
  a("race_win_10", "Podium Regular", "Adventure", "race_win", 10, "Win 10 kart races", 400),
  a("race_win_100", "Champion of the Circuit", "Adventure", "race_win", 100, "Win 100 kart races", 2500),
];

export const ACHIEVEMENTS: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENT_LIST.map((d) => [d.id, d]));

/** How far along an achievement is. */
export function achievementValue(def: AchievementDef, stats: Partial<Record<StatKey, number>>, extra: { level: number; quests: number }): number {
  if (def.stat === "level") return extra.level;
  if (def.stat === "quests") return extra.quests;
  return stats[def.stat] ?? 0;
}

/** Which mob kills count toward which stats, besides "kill". */
export function killStats(mobType: string, boss: boolean, raid: boolean): StatKey[] {
  const out: StatKey[] = ["kill"];
  if (mobType.includes("slime")) out.push("kill_slime");
  if (boss && !raid) out.push("kill_boss");
  return out;
}
