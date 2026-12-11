import LoadingScreen from "./loading-screen";

// loading.tsx er en Next.js-konvention: vises automatisk, mens en side i samme mappe (og under) hentes.
// Denne gælder for alle sider, undtagen menuen, som har sin egen med teksten "Indlæser menuen".
export default function Loading() {
  return <LoadingScreen />;
}
