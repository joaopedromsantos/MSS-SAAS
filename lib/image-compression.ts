import imageCompression from "browser-image-compression";

const DEFAULTS = {
  maxSizeMB: 1,
  maxWidthOrHeight: 2000,
  useWebWorker: true,
};

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  return imageCompression(file, DEFAULTS);
}
