import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#11643a",
        }}
      >
        <div
          style={{
            width: 360,
            height: 360,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#f2b705",
            borderRadius: 96,
            color: "#0b3d25",
            fontSize: 190,
            fontWeight: 800,
            letterSpacing: -8,
          }}
        >
          OP
        </div>
      </div>
    ),
    size,
  );
}
