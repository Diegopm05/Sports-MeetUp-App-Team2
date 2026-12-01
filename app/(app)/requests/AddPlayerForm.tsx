"use client";

import { useActionState } from "react";
import { addPlayer, type AddPlayerState } from "./actions";
import { PlusIcon } from "../components/icons";

type Option = { id: string; name: string; username?: string };

// Picks someone to add to a match. Players who play the match's sport are
// listed first.
export default function AddPlayerForm({
  id,
  sport,
  playsSport,
  others,
}: {
  id: string;
  sport: string;
  playsSport: Option[];
  others: Option[];
}) {
  const [state, formAction, pending] = useActionState<AddPlayerState, FormData>(addPlayer, {});
  const label = (p: Option) => (p.username ? `${p.name} (@${p.username})` : p.name);

  if (playsSport.length + others.length === 0) {
    return <p className="text-sm text-slate-500">Everyone is already in this match.</p>;
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`add-${id}`} className="label">
        Add a player
      </label>
      <div className="flex gap-2">
        <select id={`add-${id}`} name="playerId" required defaultValue="" className="field min-w-0 flex-1">
          <option value="">Select</option>
          {playsSport.length > 0 && (
            <optgroup label={`Plays ${sport}`}>
              {playsSport.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p)}
                </option>
              ))}
            </optgroup>
          )}
          {others.length > 0 && (
            <optgroup label="Other players">
              {others.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button type="submit" disabled={pending} className="btn btn-primary shrink-0">
          <PlusIcon className="size-4" weight="bold" />
          Add
        </button>
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
