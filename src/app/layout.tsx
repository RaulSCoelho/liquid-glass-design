import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteBar } from "@/components/composites/site-bar";
import { SiteFooter } from "@/components/composites/site-footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Liquid Glass Design", template: "%s · Liquid Glass Design" },
  description:
    "An open-source agent skill that gives your AI coding agent a real refraction engine for the web: pixels displaced through Snell's law, not blurred.",
};

// Runs before first paint: stored choice, else the system preference. The engine reads data-theme too.
const themeScript = `try{document.documentElement.dataset.theme=localStorage.getItem("lgd-theme")??(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){}`;

// Inline the checked-in wordmark so its first paint needs no separate request.
const wordmark = readFileSync("public/brand/horizontal-color.svg", "utf8").replaceAll('fill="#0E1116"', 'fill="currentColor"');

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="fixed top-2 left-2 z-50 -translate-y-24 rounded-md bg-ink px-4 py-2 text-paper focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        <SiteBar>
          <span aria-hidden className="block h-[22px] w-full text-ink dark:text-paper [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: wordmark }} />
        </SiteBar>
        <main id="main" className="pt-26 max-nav:pt-22">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
