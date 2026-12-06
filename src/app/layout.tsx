import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

const display = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const sans = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Debtia",
  description: "Dashboard privado de deudas, tarjetas y pagos mensuales",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Debtia",
  },
};

export const viewport: Viewport = {
  themeColor: "#0d1411",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
