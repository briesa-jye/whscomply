/** Who uses it, by job title. Deliberately roles and not named people, so nothing reads as a customer quote. */
const ROLES: [string, string, string][] = [
  ["SM", "Site manager", "Sees who is on site and what is still unsigned."],
  ["FM", "Foreman", "Clears the crew before high risk work starts."],
  ["WC", "WHS coordinator", "Keeps every site's records in one register."],
  ["SC", "Subcontractor", "Uploads insurances once. Free to use."],
  ["DR", "Director", "Can show what was done, and when."],
  ["WK", "Worker", "Signs on and reports from their own phone."],
];

export function RoleBand() {
  return (
    <section
      aria-label="Who WHSCOMPLY is for"
      className="relative z-10 -mt-10 overflow-hidden rounded-t-[1.75rem] bg-accent text-ink"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <h2 className="max-w-md text-balance font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-extrabold leading-[1.08] tracking-tight">
          Every crew runs differently. The paperwork shouldn&rsquo;t live in the
          ute.
        </h2>
        <div className="overflow-hidden border-l border-ink/25 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
          <ul className="marquee flex w-max">
            {[0, 1].flatMap((copy) =>
              ROLES.map(([initials, role, line]) => (
                <li
                  key={`${copy}-${role}`}
                  aria-hidden={copy > 0}
                  className="flex w-72 shrink-0 items-center gap-4 border-r border-ink/20 px-6"
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/80 font-bold">
                    {initials}
                  </span>
                  <div>
                    <p className="font-display text-lg font-extrabold leading-tight">
                      {role}
                    </p>
                    <p className="mt-1 text-sm font-medium leading-snug">
                      {line}
                    </p>
                  </div>
                </li>
              )),
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
