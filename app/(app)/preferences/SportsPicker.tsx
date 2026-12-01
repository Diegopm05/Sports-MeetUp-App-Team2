"use client";

import { useState } from "react";
import { CheckIcon } from "../components/icons";

type Level = { skill: string; style: string; group: string };

// Sport chips, plus a skill level, play style, and group size row for each
// sport picked.
export default function SportsPicker({
  sports,
  initialSports,
  initialLevels,
  skillLevels,
  playStyles,
  groupSizes,
}: {
  sports: { name: string; description: string }[];
  initialSports: string[];
  initialLevels: Record<string, Level>;
  skillLevels: readonly string[];
  playStyles: readonly string[];
  groupSizes: readonly string[];
}) {
  const [picked, setPicked] = useState(initialSports);

  function toggle(sport: string, on: boolean) {
    // Keep the rows in the same order as the chips.
    setPicked((current) =>
      sports.map((s) => s.name).filter((name) => (name === sport ? on : current.includes(name))),
    );
  }

  return (
    <>
      <fieldset>
        <legend className="sr-only">Sports</legend>
        <div className="flex flex-wrap gap-2">
          {sports.map(({ name: sport, description }) => (
            <label
              key={sport}
              title={description}
              className="group inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white pr-4 pl-3 text-sm font-medium text-slate-700 transition-colors select-none hover:border-slate-400 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-100 has-[:checked]:text-brand-900 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand-300"
            >
              <input
                type="checkbox"
                name="sports"
                value={sport}
                checked={picked.includes(sport)}
                onChange={(e) => toggle(sport, e.target.checked)}
                className="sr-only"
              />
              <span className="grid size-4 place-items-center rounded-full border border-slate-300 bg-white group-has-[:checked]:border-brand-400 group-has-[:checked]:bg-brand-400">
                <CheckIcon className="size-2.5 text-white opacity-0 group-has-[:checked]:opacity-100" weight="bold" />
              </span>
              {sport}
            </label>
          ))}
        </div>
      </fieldset>

      {picked.length > 0 && (
        <div className="mt-6">
          <div className="hidden grid-cols-4 gap-3 pb-1.5 @lg:grid">
            <span className="label mb-0">Sport</span>
            <span className="label mb-0">Skill level</span>
            <span className="label mb-0">Play style</span>
            <span className="label mb-0">Group size</span>
          </div>
          <ul className="divide-y divide-slate-100 border-t border-slate-100 @lg:border-t-0">
            {picked.map((sport) => (
              <li key={sport} className="grid grid-cols-2 items-center gap-3 py-3 @lg:grid-cols-4 @lg:py-2">
                <span className="col-span-2 text-sm font-semibold text-slate-900 @lg:col-span-1">{sport}</span>
                <label className="block">
                  <span className="label @lg:sr-only">Skill level</span>
                  <select
                    name={`skill:${sport}`}
                    required
                    defaultValue={initialLevels[sport]?.skill ?? ""}
                    className="field"
                  >
                    <option value="">Select</option>
                    {skillLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="label @lg:sr-only">Play style</span>
                  <select
                    name={`style:${sport}`}
                    required
                    defaultValue={initialLevels[sport]?.style ?? ""}
                    className="field"
                  >
                    <option value="">Select</option>
                    {playStyles.map((style) => (
                      <option key={style}>{style}</option>
                    ))}
                  </select>
                </label>
                <label className="block col-span-2 @lg:col-span-1">
                  <span className="label @lg:sr-only">Group size</span>
                  <select
                    name={`group:${sport}`}
                    required
                    defaultValue={initialLevels[sport]?.group ?? ""}
                    className="field"
                  >
                    <option value="">Select</option>
                    {groupSizes.map((size) => (
                      <option key={size}>{size}</option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
