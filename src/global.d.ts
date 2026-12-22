// Lets side-effect CSS imports (e.g. "@fontsource/poppins/400.css") type-check
// when noUncheckedSideEffectImports is on (the default in newer TypeScript).
declare module "*.css";
