import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";

import "./fonts.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://astraarena.local"),
  title: {
    default: "ASTRA ARENA — Inter-College Sports & Esports Championship",
    template: "%s · ASTRA ARENA",
  },
  description:
    "One campus. Multiple competitions. One unforgettable championship. Follow live scores, fixtures, brackets and results from the ASTRA CUP.",
  keywords: [
    "college sports",
    "esports tournament",
    "tournament management",
    "ASTRA Arena",
    "campus championship",
  ],
  openGraph: {
    title: "ASTRA ARENA — Game On.",
    description:
      "Inter-college sports and esports championship. Fixtures, live scores, brackets and results.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#101116",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#101116",
              color: "#fff",
              border: "1px solid rgba(255,255,255,.12)",
              borderRadius: "12px",
              fontFamily: "var(--font-sans)",
            },
          }}
        />
      </body>
    </html>
  );
}
