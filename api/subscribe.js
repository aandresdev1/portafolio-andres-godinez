// Recibe las suscripciones del gate de /recursos/* y las envía por correo vía SMTP de Hostinger.
// Usa las mismas variables de entorno que api/form-info.js: SMTP_USER, SMTP_PASS (opcionales: SMTP_HOST, SMTP_PORT, MAIL_TO)
const nodemailer = require('nodemailer');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim().replace(/[^a-z0-9-]/gi, '').slice(0, 80) : '';
  if (!isEmail(email)) return res.status(400).json({ ok: false, error: 'Correo inválido' });

  const page = slug ? `https://aandresdev.com/recursos/${slug}` : 'https://aandresdev.com/recursos';
  const fecha = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'medium', timeStyle: 'short' });

  try {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.hostinger.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: `"Recursos aandresdev" <${process.env.SMTP_USER}>`,
      to: process.env.MAIL_TO || 'hello@aandresdev.com',
      replyTo: email,
      subject: `Nuevo suscriptor: ${email}${slug ? ` (${slug})` : ''}`,
      text: `Correo: ${email}\nRecurso: ${slug || '-'}\nPágina: ${page}\nFecha: ${fecha}`,
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;color:#0A0A0A">
<h2 style="margin:0 0 12px">Nuevo suscriptor</h2>
<table style="border-collapse:collapse;font-size:14px">
<tr><td style="padding:6px 12px 6px 0;color:#5C5C5C">Correo</td><td style="padding:6px 0"><a href="mailto:${esc(email)}">${esc(email)}</a></td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#5C5C5C">Recurso</td><td style="padding:6px 0"><a href="${esc(page)}">${esc(slug || '-')}</a></td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#5C5C5C">Fecha</td><td style="padding:6px 0">${esc(fecha)}</td></tr>
</table></div>`,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('subscribe: error enviando correo', e && e.message);
    return res.status(500).json({ ok: false });
  }
};
