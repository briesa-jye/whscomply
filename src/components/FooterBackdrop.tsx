/* eslint-disable @next/next/no-img-element */
/**
 * The footer's artwork, supplied by the company (public/art/footer-backdrop.webp).
 * Its black background drops out against the dark footer with a screen blend.
 */
export function FooterBackdrop() {
  return (
    <img
      src="/art/footer-backdrop.webp"
      alt=""
      aria-hidden="true"
      width={2000}
      height={667}
      loading="lazy"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-auto w-full opacity-80 mix-blend-screen"
    />
  );
}
