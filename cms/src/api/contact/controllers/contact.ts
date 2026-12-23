import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';
import { esc, sendMail } from '../../../directory';

// Contact Us messages go to the office by email; replying answers the reader.
// Nothing is kept here, so if the email can't be sent the reader is told.
const TO = () => process.env.CONTACT_TO || 'office@harnesslink.com';
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
const HOUR = 3_600_000;
const PER_PERSON = 5;
const EVERYONE = 60;
let recent: { at: number; email: string }[] = [];

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  // POST /api/contact/submit
  async submit(ctx: Context) {
    const b = (ctx.request.body || {}) as Record<string, unknown>;
    const s = (k: string, max: number) => (typeof b[k] === 'string' ? (b[k] as string) : '').replace(k === 'message' ? /\r/g : /[\r\n]+/g, k === 'message' ? '' : ' ').trim().slice(0, max);
    const refuse = (status: number, error: string) => { ctx.status = status; ctx.body = { error }; };
    const done = () => { ctx.status = 201; ctx.body = { ok: true }; };
    if (s('website', 200)) return done(); // a field people never see; only bots fill it in
    const name = s('name', 120);
    const email = s('email', 200);
    const subject = s('subject', 150);
    const message = s('message', 5000);
    if (!name || !EMAIL.test(email)) return refuse(422, 'Please give your name and a valid email address.');
    if (message.length < 5) return refuse(422, 'Please add a message.');

    const now = Date.now();
    recent = recent.filter((r) => now - r.at < HOUR);
    if (recent.length >= EVERYONE || recent.filter((r) => r.email === email.toLowerCase()).length >= PER_PERSON) {
      return refuse(429, `We’ve had a lot of messages in the last hour. Please email ${TO()} instead.`);
    }
    const mine = { at: now, email: email.toLowerCase() };
    recent.push(mine);
    const sent = await sendMail(
      strapi,
      TO(),
      `Contact us: ${subject || name}`,
      `<p>A message from the Contact Us page.</p>
<p><b>${esc(name)}</b><br><a href="mailto:${esc(email)}">${esc(email)}</a>${subject ? `<br>Subject: ${esc(subject)}` : ''}</p>
<p style="white-space:pre-line;border-left:3px solid #00205E;padding-left:14px">${esc(message)}</p>
<p>Reply to this email to answer ${esc(name)} directly.</p>`,
      email
    );
    if (!sent) {
      recent = recent.filter((r) => r !== mine); // they may try again
      return refuse(502, `Your message didn’t send. Please email ${TO()} instead.`);
    }
    done();
  },
});
