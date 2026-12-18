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
      className="pointer-events-none absolute bottom-[3.6rem] right-0 hidden h-auto w-[62%] opacity-75 mix-blend-screen [mask-image:linear-gradient(to_right,transparent,#000_30%)] md:block"
    />
  );
}
