const axios = require('axios');

async function sendPasswordResetEmail({ to, resetUrl }) {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'NutriTrack <onboarding@resend.dev>').trim();

  if (resendKey) {
    await axios.post(
      'https://api.resend.com/emails',
      {
        from,
        to: [to],
        subject: 'Reset your NutriTrack password',
        text: `You requested a password reset for NutriTrack. Open this link within 30 minutes to set a new password:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      },
      {
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    return { sent: true, provider: 'resend' };
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[NutriTrack Password Reset Dev Link] ${to} -> ${resetUrl}`);
  }
  return { sent: false, provider: 'dev_console' };
}

module.exports = { sendPasswordResetEmail };
