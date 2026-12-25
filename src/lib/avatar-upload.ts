import { getSupabaseClient } from "@/lib/supabase";

async function resizeImageToBlob(
  file: File,
  maxSize = 512,
  quality = 0.92,
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Rasmni qayta ishlab bo'lmadi."));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Rasm faylini tayyorlab bo'lmadi."));
            return;
          }
          resolve({ blob, dataUrl });
        },
        "image/jpeg",
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Tanlangan fayl rasm emas yoki buzilgan."));
    };

    img.src = objectUrl;
  });
}

export async function uploadAvatarImage(file: File): Promise<{ url?: string; error?: string }> {
  if (!file.type.startsWith("image/")) {
    return { error: "Faqat rasm faylini tanlang (JPG, PNG, WebP)." };
  }
  if (file.size > 15 * 1024 * 1024) {
    return { error: "Rasm hajmi 15 MB dan kichik bo'lishi kerak." };
  }

  try {
    const { blob, dataUrl } = await resizeImageToBlob(file, 512, 0.92);
    const client = getSupabaseClient();
    if (!client) {
      return { url: dataUrl };
    }

    const unique =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const path = `user-${Date.now()}-${unique}.jpg`;

    const { error: uploadError } = await client.storage
      .from("avatars")
      .upload(path, blob, {
        contentType: "image/jpeg",
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      // Fallback to compact inline image if Storage bucket isn't initialized yet
      const compact = await resizeImageToBlob(file, 256, 0.85);
      return { url: compact.dataUrl };
    }

    const { data } = client.storage.from("avatars").getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Rasmni yuklashda xatolik yuz berdi.",
    };
  }
}
