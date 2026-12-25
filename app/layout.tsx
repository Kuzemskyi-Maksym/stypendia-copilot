import type { Metadata, Viewport } from "next";
import { Golos_Text } from "next/font/google";
import { AppProvider } from "@/components/AppState";
import { Shell } from "@/components/Shell";
import "./globals.css";

const golos = Golos_Text({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-golos" });

export const metadata: Metadata = {
  title: "Stypendia Copilot",
  description: "Додаткові бали до стипендії КПІ: розрахунок за наказом, розбір сертифікатів і готове подання.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Runs before paint so a saved dark theme does not flash white.
const themeScript = `try{var t=localStorage.getItem("stypendia:theme");document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={golos.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
