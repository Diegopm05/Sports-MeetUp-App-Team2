import { getAvatar } from "@/lib/db";

// Serves an uploaded profile picture. The URL saved on the profile has a
// ?v= stamp that changes on every upload, so browsers can cache each one.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const avatar = await getAvatar(decodeURIComponent(id));
  if (!avatar) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(avatar.data), {
    headers: {
      "Content-Type": avatar.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
