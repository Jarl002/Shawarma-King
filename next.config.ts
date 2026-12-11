/*
 * NEXT.JS-INDSTILLINGER
 * Hvad: slår funktioner til for hele appen.
 * Vigtigt at vide:
 * - cacheComponents: lader os gemme data med "use cache" (se app/menu/data.ts), så siderne kan
 *   bygges på forhånd og åbne med det samme. Kræver at alt, der venter på data, står i <Suspense>.
 * - partialPrefetching: links henter den statiske del af næste side i forvejen.
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Kun under udvikling: lader en telefon på samme wifi (fx 192.168.1.23:3001) hente appens
  // JavaScript, så vi kan teste på en rigtig telefon. Har ingen betydning for den deployede side.
  allowedDevOrigins: ["192.168.*.*"],
};

export default nextConfig;
