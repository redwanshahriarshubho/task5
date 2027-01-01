const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');

// note: sends through our Google Apps Script over HTTPS (works on Render free)
async function sendByWebhook(mail) {
  const response = await fetch(process.env.MAIL_WEBHOOK_URL, {
    method: 'POST',
    body: JSON.stringify({ key: process.env.MAIL_WEBHOOK_KEY, ...mail }),
  });
  const result = await response.text();
   if (result !== 'ok') throw new Error(`Mail script said: ${response.status} ${result.slice(0, 100)}`);
}

// note: sends through SMTP when no webhook address is set
function sendBySmtp(mail) {
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport.sendMail({ from: process.env.MAIL_FROM, ...mail });
}

// important: builds a signed link and e-mails it; the caller does not await this
async function sendVerification(user) {
  const token = jwt.sign({ id: user.id }, process.env.SESSION_SECRET, { expiresIn: '7d' });
  const link = `${process.env.BASE_URL}/verify/${token}`;
  const mail = {
    to: user.email,
    subject: 'Confirm your e-mail',
    text: `Open this link to confirm your e-mail: ${link}`,
  };
  await (process.env.MAIL_WEBHOOK_URL ? sendByWebhook(mail) : sendBySmtp(mail));
}

module.exports = { sendVerification };