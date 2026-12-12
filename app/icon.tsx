import { renderIcon } from "@/lib/pwaIcon";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return renderIcon(512, { rounded: true });
}
