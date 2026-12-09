// Recibe el formulario /form-info/web y lo envía por correo vía SMTP de Hostinger.
// Variables de entorno en Vercel: SMTP_USER, SMTP_PASS (opcionales: SMTP_HOST, SMTP_PORT, MAIL_TO)
const nodemailer = require('nodemailer');

const SECTIONS = [
  ['Contacto', [['nombre', 'Nombre'], ['cargo', 'Cargo'], ['correo', 'Correo'], ['whatsapp', 'WhatsApp'], ['medio', 'Medio preferido']]],
  ['Empresa', [['empresa', 'Nombre comercial'], ['rubro', 'Rubro'], ['razon_social', 'Razón social'], ['direccion', 'Dirección'], ['ciudad', 'Ciudad / país'], ['descripcion', 'Negocio y clientes']]],
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v) => (typeof v === 'string' ? v.trim().slice(0, 3000) : '');
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }

  // Honeypot: los bots lo llenan; respondemos OK sin enviar nada
  if (clean(body._hp)) return res.status(200).json({ ok: true });

  const d = {};
  SECTIONS.forEach(([, fields]) => fields.forEach(([k]) => { d[k] = clean(body[k]); }));

  if (!d.nombre || !d.whatsapp || !d.empresa || !isEmail(d.correo)) {
    return res.status(400).json({ ok: false, error: 'Faltan campos obligatorios' });
  }

  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:640px;color:#0A0A0A">
<h2 style="margin:0 0 4px">Datos de cliente: ${esc(d.empresa)}</h2>
<p style="margin:0 0 20px;color:#5C5C5C">Enviado desde aandresdev.com/form-info/web</p>
${SECTIONS.map(([title, fields]) => {
    const rows = fields.filter(([k]) => d[k]).map(([k, label]) =>
      `<tr><td style="padding:8px 12px;border-bottom:1px solid #E7E5E4;color:#5C5C5C;width:180px;vertical-align:top">${esc(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #E7E5E4;white-space:pre-wrap">${esc(d[k])}</td></tr>`).join('');
    return rows ? `<h3 style="margin:20px 0 6px;font-size:15px">${esc(title)}</h3><table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>` : '';
  }).join('')}
</div>`;

  const text = SECTIONS.map(([title, fields]) => {
    const lines = fields.filter(([k]) => d[k]).map(([k, label]) => `${label}: ${d[k]}`);
    return lines.length ? `== ${title} ==\n${lines.join('\n')}` : '';
  }).filter(Boolean).join('\n\n');

  try {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.hostinger.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: `"Datos de cliente" <${process.env.SMTP_USER}>`,
      to: process.env.MAIL_TO || 'hello@aandresdev.com',
      replyTo: `"${d.nombre.replace(/"/g, '')}" <${d.correo}>`,
      subject: `Datos de cliente: ${d.empresa}`,
      text,
      html,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('form-info: error enviando correo', e && e.message);
    return res.status(500).json({ ok: false });
  }
};
