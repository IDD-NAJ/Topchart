import { requireAuth } from "@/lib/auth";
import { uploadHomepageMedia } from "@/lib/supabase-storage";
import { NextRequest,NextResponse } from "next/server";
import sharp from "sharp";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  const length = Number(request.headers.get("content-length"));
  if (length > 3 * 1024 * 1024) return NextResponse.json({ success: false, error: "Maximum upload size is 2 MB" }, { status: 413 });
  try {
    const data = await request.formData();
    const file = data.get("file");
    if (!(file instanceof File) || file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ success: false, error: "Choose a PNG, JPEG or WebP image under 2 MB" }, { status: 400 });
    }
    const bytes = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16000000 }).rotate().resize(512, 512, { fit: "inside", withoutEnlargement: true }).webp().toBuffer();
    const cleanFile = new File([new Uint8Array(bytes)], "logo.webp", { type: "image/webp" });
    const uploaded = await uploadHomepageMedia({ file: cleanFile, sectionKey: `resellers/${user.id}`, assetType: "image" });
    return NextResponse.json({ success: true, url: uploaded.publicUrl });
  } catch {
    return NextResponse.json({ success: false, error: "Image upload is unavailable. Check your image or try again later." }, { status: 503 });
  }
}
