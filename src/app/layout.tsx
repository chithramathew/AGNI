import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "AGNI — Open Source Learning Intelligence",
  description:
    "AGNI is an offline-first hybrid Learning OS: one application, one data model, multiple AI providers. Open-source teaching & learning powered by Firebase AI Logic — real IndexedDB offline storage, outbox sync, FSRS-6 spaced repetition, classrooms, doubts and a verified ecosystem registry. No cloud dependency for core learning.",
  keywords: [
    "AGNI",
    "open source",
    "edtech",
    "offline-first",
    "AI tutor",
    "learning app",
    "Firebase AI Logic",
    "IndexedDB",
    "spaced repetition",
    "FSRS",
  ],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdf8f2" },
    { media: "(prefers-color-scheme: dark)", color: "#241d18" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {children}
          <Toaster />
          <Sonner position="top-center" richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
