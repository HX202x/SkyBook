
import type { Metadata } from "next";
import { Suspense } from "react";

import Navbar from "@/components/Navbar";

import Providers from "@/components/Providers";

import "./globals.css";


// ==========================================
// 1. Website Metadata
// ==========================================

export const metadata: Metadata = {
  title: {
    default: "SkyBook | Your Journey Starts Here",
    template: "%s | SkyBook",
  },

  description:
    "Discover flights, explore destinations, and manage your travel bookings with SkyBook.",

  applicationName: "SkyBook",

  keywords: [
    "SkyBook",
    "Flight Booking",
    "Flight Search",
    "Airline Reservations",
    "Travel",
    "International Flights",
    "Travel Management",
  ],

  authors: [
    {
      name: "SkyBook",
    },
  ],

  creator: "SkyBook",

  openGraph: {
    title: "SkyBook | Your Journey Starts Here",

    description:
      "Discover flights, explore destinations, and manage your travel bookings.",

    siteName: "SkyBook",

    locale: "en_US",

    type: "website",
  },

  robots: {
    index: false,
    follow: false,
  },
};


// ==========================================
// 2. Root Layout
// ==========================================

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">

      <body className="min-h-screen antialiased">

        {/* Accessibility: Skip Navigation */}

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-primary"
        >
          Skip to main content
        </a>


        {/* Global Application Providers */}

        <Providers>

          <div className="flex min-h-screen flex-col">


            {/* Global Navigation */}

            <Suspense fallback={null}><Navbar /></Suspense>


            {/* Main Page Content */}

            <main
              id="main-content"
              className="flex-1"
            >
              {children}
            </main>


            {/* Global Footer */}

            <footer className="border-t border-border bg-white">

              <div className="container-custom py-6">

                <div className="flex flex-col items-center justify-between gap-3 text-center md:flex-row md:text-left">

                  <div>

                    <p className="font-bold text-navy">
                      SkyBook
                    </p>

                    <p className="text-sm text-muted">
                      Your journey starts here.
                    </p>

                  </div>

                  <div className="text-sm text-muted">
                    © 2026 SkyBook. All rights reserved.
                  </div>

                </div>


                {/* Portfolio Demonstration Notice */}

                <div className="mt-5 border-t border-border pt-4 text-center text-xs text-muted">

                  Portfolio demonstration project.
                  Flight reservations use Duffel test mode.
                  No real payments or ticket issuance.

                </div>

              </div>

            </footer>

          </div>

        </Providers>

      </body>

    </html>
  );
}
