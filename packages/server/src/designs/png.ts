import { crc32, inflateSync } from "node:zlib";
import { DESIGN_MAX_BYTES, DESIGN_MAX_DIMENSION, type DesignTemplate } from "@prismara/shared";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Chunks a canvas export contains. Text, EXIF and anything unknown is refused, so a design carries no hidden data. */
const ALLOWED = new Set(["IHDR", "IDAT", "IEND", "sRGB", "gAMA", "cHRM", "pHYs"]);

/**
 * Check that the bytes are exactly a plain PNG of the template's size. Returns why not, or null.
 * The file type is never taken from a header or a name: the content is parsed, every chunk's
 * checksum is verified, and the pixel data is inflated to confirm it is the size it claims.
 */
export function pngBlocker(data: Buffer, template: DesignTemplate): string | null {
  if (!Buffer.isBuffer(data) || data.length < 57) return "That isn't a PNG image";
  if (data.length > DESIGN_MAX_BYTES) return `A design can be at most ${Math.round(DESIGN_MAX_BYTES / 1024)} KB`;
  if (!data.subarray(0, 8).equals(SIGNATURE)) return "That isn't a PNG image";

  let at = 8;
  let first = true;
  let ended = false;
  let channels = 0;
  const idat: Buffer[] = [];
  while (at < data.length) {
    if (ended) return "The image has data after its end";
    if (at + 12 > data.length) return "The image is cut short";
    const len = data.readUInt32BE(at);
    const type = data.toString("latin1", at + 4, at + 8);
    if (len > DESIGN_MAX_BYTES || at + 12 + len > data.length) return "The image is cut short";
    const body = data.subarray(at + 8, at + 8 + len);
    if (crc32(data.subarray(at + 4, at + 8 + len)) !== data.readUInt32BE(at + 8 + len)) return "The image is damaged";
    if (!ALLOWED.has(type)) return "The image contains data that isn't allowed";
    if (first !== (type === "IHDR")) return "The image is malformed";
    first = false;

    if (type === "IHDR") {
      if (len !== 13) return "The image is malformed";
      const width = body.readUInt32BE(0);
      const height = body.readUInt32BE(4);
      if (width > DESIGN_MAX_DIMENSION || height > DESIGN_MAX_DIMENSION) return "The image is too large";
      if (width !== template.width || height !== template.height) return `A ${template.name.toLowerCase()} design must be ${template.width}×${template.height}`;
      const colorType = body[9];
      if (body[8] !== 8 || (colorType !== 2 && colorType !== 6)) return "The image must be 8-bit colour";
      if (body[10] !== 0 || body[11] !== 0 || body[12] !== 0) return "Interlaced images aren't supported";
      channels = colorType === 6 ? 4 : 3;
    } else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") ended = true;
    at += 12 + len;
  }
  if (!ended || !idat.length) return "The image is cut short";

  // one filter byte per row, then the row's pixels; a cap on the output stops a decompression bomb
  const expected = template.height * (1 + template.width * channels);
  try {
    const raw = inflateSync(Buffer.concat(idat), { maxOutputLength: expected + 1 });
    if (raw.length !== expected) return "The image is damaged";
  } catch {
    return "The image is damaged";
  }
  return null;
}
