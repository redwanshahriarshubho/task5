const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// note: builds a signed link and e-mails it; the caller does not await this
async function sendVerification(user) {
  const token = jwt.sign({ id: user.id }, process.env.SESSION_SECRET, { expiresIn: '7d' });

  const link = `${process.env.BASE_URL}/verify/${token}`;
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: user.email,
    subject: 'Confirm your e-mail',
    text: `Open this link to confirm your e-mail: ${link}`,
  });
}

module.exports = { sendVerification };
