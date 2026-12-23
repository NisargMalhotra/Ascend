import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";

const inter = localFont({
  src: "../fonts/inter-latin-variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "../fonts/space-grotesk-latin-variable.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../fonts/jetbrains-mono-latin-variable.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

// Blocking pre-paint script prevents flash of wrong theme on reload.
// Login/register routes default to abyssal_aether per product spec.
const NO_FLASH_THEME_SCRIPT = `
(function(){
  try {
    var valid = {
      abyssal_aether: 1, crimson_eclipse: 1, jade_tempest: 1,
      ivory_cobalt_crest: 1, astral_airy_blue: 1,
      iron_bastion_lava: 1, petal_horizon_sakura: 1
    };
    var p = location.pathname;
    var isAuth = (p === '/login' || p === '/register' || p === '/login/register');
    var stored = localStorage.getItem('ascend_theme');
    var t = (!isAuth && stored && valid[stored]) ? stored : 'abyssal_aether';
    document.documentElement.dataset.theme = t;
  } catch (e) {
    document.documentElement.dataset.theme = 'abyssal_aether';
  }
})();
`;

export const metadata: Metadata = {
  title: "ASCEND",
  description: "Turn your real life into character progression.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="abyssal_aether"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col antialiased">
        <AuthProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
