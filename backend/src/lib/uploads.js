import { v2 as cloudinary } from "cloudinary";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_DATA = /^data:image\/(?:jpeg|png|webp|gif);base64,([\w+/]+={0,2})$/;

export function uploadsEnabled() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export async function uploadImage(image) {
  if (!uploadsEnabled()) {
    throw Object.assign(new Error("Image uploads are unavailable."), { status: 503 });
  }

  const data = typeof image === "string" && IMAGE_DATA.exec(image);
  if (!data || Buffer.byteLength(data[1], "base64") > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error("Choose a JPEG, PNG, WebP, or GIF up to 5 MB."), { status: 400 });
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  try {
    const uploaded = await cloudinary.uploader.upload(image, {
      resource_type: "image",
      allowed_formats: ["jpg", "png", "webp", "gif"],
      folder: "chat-app",
    });
    return uploaded.secure_url;
  } catch {
    throw Object.assign(new Error("The image could not be uploaded. Try again."), { status: 502 });
  }
}
