import type { SportLevel } from "./db";

// How well another player's level in a sport fits yours:
// - "match": same skill level, and play styles and group sizes that work together
// - "close": one skill level apart, a different play style or group size, or
//   a skill level not set
// - "no": two skill levels apart (Beginner vs Advanced), so not shown
export type Fit = "match" | "close" | "no";

const GROUP_NOTES: Record<string, string> = {
  "1-on-1": "Prefers 1-on-1",
  "Small Group": "Prefers small groups",
  "Large Group": "Prefers large groups",
};

const SKILL_RANK: Record<string, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 };

export function compareLevels(mine: SportLevel | undefined, theirs: SportLevel): { fit: Fit; notes: string[] } {
  const notes: string[] = [];

  // Without your own level for this sport there's nothing to compare against.
  const myRank = SKILL_RANK[mine?.skill ?? ""];
  const theirRank = SKILL_RANK[theirs.skill];
  if (myRank !== undefined) {
    if (theirRank === undefined) notes.push("Skill level not set");
    else if (Math.abs(theirRank - myRank) > 1) return { fit: "no", notes };
    else if (theirRank > myRank) notes.push("A level above you");
    else if (theirRank < myRank) notes.push("A level below you");
  }

  // "Either" (or no answer) works with anything.
  const myStyle = mine?.style ?? "";
  const flexible = (style: string) => !style || style === "Either";
  if (!flexible(myStyle) && !flexible(theirs.style) && myStyle !== theirs.style) {
    notes.push(`Prefers ${theirs.style.toLowerCase()} play`);
  }

  // Same for group size: "Any" (or no answer) works with anything.
  const myGroup = mine?.group ?? "";
  const anySize = (group: string) => !group || group === "Any";
  if (!anySize(myGroup) && !anySize(theirs.group) && myGroup !== theirs.group) {
    notes.push(GROUP_NOTES[theirs.group] ?? `Prefers ${theirs.group}`);
  }

  return { fit: notes.length === 0 ? "match" : "close", notes };
}
