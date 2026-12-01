"use client";

import { useRef } from "react";

// A match summary you can press to open a pop-up with its full details.
// `summary` is the clickable part; `children` is what the pop-up shows.
export default function EventDialog({
  title,
  summary,
  children,
}: {
  title: string;
  summary: React.ReactNode;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        className="-mx-2 -my-1.5 grid cursor-pointer gap-x-6 gap-y-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:ring-3 focus-visible:ring-brand-300 focus-visible:outline-none @2xl:col-span-2 @2xl:grid-cols-[10.5rem_1fr]"
      >
        {summary}
      </button>

      <dialog
        ref={dialog}
        aria-label={title}
        // Clicking the dimmed backdrop closes it.
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-slate-900 shadow-[0_24px_48px_-12px_rgb(15_23_42/0.35)] backdrop:bg-slate-900/40"
      >
        <div className="relative p-5 sm:p-6">
          <form method="dialog" className="absolute top-3 right-3">
            <button type="submit" aria-label="Close" className="btn btn-secondary btn-sm size-8 p-0 text-lg leading-none">
              &times;
            </button>
          </form>
          {children}
        </div>
      </dialog>
    </>
  );
}
