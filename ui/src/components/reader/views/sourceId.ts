const ID_LENGTH = 60;

export const SOURCE_ID = /^[a-z0-9-]+$/;

function slugOf(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, ID_LENGTH)
    .replace(/-+$/, "");
}

function hostOf(address: string): string {
  try {
    return new URL(address.trim()).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function sourceIdFor(name: string, address: string): string {
  return slugOf(name) || slugOf(hostOf(address));
}
