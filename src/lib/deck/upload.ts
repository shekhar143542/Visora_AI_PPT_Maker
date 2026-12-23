const MAX_MB = 10;

/** Upload a picture to Uploadcare and return its permanent address. */
export const uploadImage = async (file: Blob, name = "image"): Promise<string> => {
  const key = process.env.NEXT_PUBLIC_UPLOADCARE_PUB_KEY;
  if (!key) throw new Error("Image upload is not set up. Add NEXT_PUBLIC_UPLOADCARE_PUB_KEY to .env.");
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Images can be up to ${MAX_MB} MB.`);
  const form = new FormData();
  form.set("UPLOADCARE_PUB_KEY", key);
  form.set("UPLOADCARE_STORE", "1");
  form.set("file", file, name);
  const res = await fetch("https://upload.uploadcare.com/base/", { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.file) throw new Error("The image could not be uploaded.");
  return `https://ucarecdn.com/${data.file}/`;
};
