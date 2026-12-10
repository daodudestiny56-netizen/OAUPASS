import QRCode from "qrcode";
import { env } from "./env";
import { signSticker } from "./signing";

/** The URL printed (as a QR) on a payee's sticker. Opens straight into the pay flow. */
export async function stickerUrl(code: string, version: number): Promise<string> {
  return `${env.appUrl}/p/${await signSticker(env.stickerSecret, code, version)}`;
}

/** Server-rendered QR as an SVG string (our own data, so safe to inline). */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export async function stickerFor(code: string, version: number) {
  const url = await stickerUrl(code, version);
  return { url, svg: await qrSvg(url) };
}
