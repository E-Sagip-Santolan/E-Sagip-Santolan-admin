import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import PortalCmsLayer from "@/components/PortalCmsLayer";
import SeasonalAmbient from "@/components/SeasonalAmbient";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata = {
  title: "E-Sagip | Admin Portal",
  description: "E-Sagip Santolan administration portal",
  icons: {
    icon: [
      { url: "/e-sagip-logo.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/e-sagip-logo.svg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <SeasonalAmbient />
          <PortalCmsLayer />
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
