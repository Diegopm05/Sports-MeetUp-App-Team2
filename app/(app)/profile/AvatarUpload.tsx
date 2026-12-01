"use client";

import { useRef, useState } from "react";
import { Avatar } from "../components/ui";

const SIZE = 256; // pixels; pictures only ever show small

// Shrinks the chosen photo to a small square JPEG in the browser, so the
// upload stays tiny whatever size the original is.
function toSquareJpeg(file: File) {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      canvas
        .getContext("2d")!
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Couldn't read that image."));
    img.src = URL.createObjectURL(file);
  });
}

export default function AvatarUpload({ name, imageUrl }: { name: string; imageUrl?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(imageUrl ?? "");
  const [upload, setUpload] = useState("");
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState("");

  async function choose(file?: File) {
    if (!file) return;
    setError("");
    try {
      const jpeg = await toSquareJpeg(file);
      setUpload(jpeg);
      setPreview(jpeg);
      setRemoved(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function remove() {
    setUpload("");
    setPreview("");
    setRemoved(true);
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} imageUrl={preview} />
      <div className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="avatar" value={upload} />
        <input type="hidden" name="removeAvatar" value={removed ? "1" : ""} />
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          id="avatarFile"
          onChange={(e) => choose(e.target.files?.[0])}
        />
        <label htmlFor="avatarFile" className="btn btn-secondary btn-sm cursor-pointer">
          {preview ? "Change picture" : "Upload picture"}
        </label>
        {preview && (
          <button type="button" onClick={remove} className="btn btn-secondary btn-sm">
            Remove
          </button>
        )}
        {upload && <p className="w-full text-sm text-slate-500">Save your profile to keep this picture.</p>}
        {error && (
          <p role="alert" className="w-full text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
