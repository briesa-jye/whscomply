/**
 * Named demo logins, for people invited to try the software and give feedback.
 * There is no server account: this only opens a sample workspace under their name, in their own browser.
 * The repository is public, so the email and password are kept as hashes.
 */
export type DemoUser = { name: string; initials: string; email: string };

const ACCOUNTS = [
  {
    name: "Brian Rooney",
    initials: "BR",
    email: "9d880af659d37ab9cd67e6cb654299d23982ea6b597befcb65dac2a643cb2682",
    password: "ec2395cfd1ecd3aacaea2e50cda8773de795b3e96af14d54adbbda0d747afeb2",
  },
];

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`whscomply:${text}`))), (b) => b.toString(16).padStart(2, "0")).join("");

/** null for anyone else, "wrong-password" for a demo email with the wrong password. */
export async function demoLogin(email: string, password: string): Promise<DemoUser | "wrong-password" | null> {
  const address = email.trim().toLowerCase();
  const id = await hash(address);
  const account = ACCOUNTS.find((a) => a.email === id);
  if (!account) return null;
  if ((await hash(`${address}:${password}`)) !== account.password) return "wrong-password";
  return { name: account.name, initials: account.initials, email: address };
}
