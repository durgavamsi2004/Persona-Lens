/** True when the OS asks for reduced motion. Animated surfaces render a still pose instead. */
export const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
