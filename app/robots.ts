import type { MetadataRoute } from "next";

// Laver /robots.txt, der beder søgemaskiner om ikke at indeksere siden, så ingen forveksler
// studieprojektet med den rigtige restaurant. (Sammen med robots: noindex i layout.tsx.)
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
