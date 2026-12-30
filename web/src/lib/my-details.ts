// A reader's name and email, remembered in this browser only after they send
// one of our forms, so the next form is already filled in. Never sent anywhere
// by itself; cleared by "Not you?" on the form and when they sign out.
const KEY = "hl_my_details";

export type MyDetails = { firstName: string; lastName: string; email: string; insider?: boolean };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function myDetails(): MyDetails | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    const email = text(d?.email, 254);
    if (!email.includes("@")) return null;
    return { firstName: text(d.firstName, 60), lastName: text(d.lastName, 60), email, insider: d.insider === true };
  } catch {
    return null; // storage blocked or damaged: an empty form, as before
  }
}

// `name` is for forms with one name box: the first word is the first name.
export function rememberMe(d: { firstName?: unknown; lastName?: unknown; name?: unknown; email?: unknown; insider?: boolean }) {
  try {
    const email = text(d.email, 254);
    if (!email.includes("@")) return;
    const [first = "", ...rest] = text(d.name, 120).split(/\s+/);
    const old = myDetails();
    const same = old?.email.toLowerCase() === email.toLowerCase() ? old : null;
    localStorage.setItem(
      KEY,
      JSON.stringify({
        firstName: text(d.firstName, 60) || first.slice(0, 60) || same?.firstName || "",
        lastName: text(d.lastName, 60) || rest.join(" ").slice(0, 60) || same?.lastName || "",
        email,
        insider: d.insider === true || same?.insider === true,
      }),
    );
  } catch {}
}

export function forgetMe() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

// The name and email inside the token Google hands the page after the reader
// taps its button. Only used to fill in the boxes, which the reader can change
// before sending, so it is read here and not checked as proof of who they are.
export function fromGoogle(credential: string): MyDetails | null {
  try {
    const part = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0))));
    const email = text(c.email, 254);
    return email.includes("@") ? { firstName: text(c.given_name, 60), lastName: text(c.family_name, 60), email } : null;
  } catch {
    return null;
  }
}
