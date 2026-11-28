/**
 * Dispatch & Email Notification Service
 * - Uses Nodemailer with Ethereal test accounts for local zero-config verifiable delivery.
 * - Supports swappable SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS).
 * - Dispatches initial reports to municipal departments.
 * - Sends escalation alerts when report counts surge.
 * - Sends automated resolution notifications to all citizen reporters in reporterIds.
 */

const nodemailer = require('nodemailer');
const axios = require('axios');
const User = require('../models/User');

let transporter = null;
let etherealAccount = null;

/**
 * Helper to send email via Brevo (Sendinblue) REST API (HTTPS Port 443 - Never blocked on cloud hosts)
 */
async function sendViaBrevo(mailOptions) {
  try {
    let senderEmail = process.env.BREVO_SENDER || 'shivharshtiwari86017@gmail.com';
    // Ensure exact match with the verified Brevo sender address
    if (senderEmail === 'shivharsh86017@gmail.com' || senderEmail.includes('shivharsh86017')) {
      senderEmail = 'shivharshtiwari86017@gmail.com';
    }
    const senderName = process.env.BREVO_SENDER_NAME || 'Urban EYE';
    const recipients = (typeof mailOptions.to === 'string' ? [mailOptions.to] : mailOptions.to).map(email => ({ email }));

    const response = await axios.post('https://api.brevo.com/v3/smtp/email', {
      sender: {
        name: senderName,
        email: senderEmail
      },
      to: recipients,
      replyTo: {
        name: senderName,
        email: senderEmail
      },
      subject: mailOptions.subject,
      htmlContent: mailOptions.html,
      textContent: mailOptions.text
    }, {
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });
    console.log('[DispatchService] Email successfully sent via Brevo API!');
    return { messageId: response.data?.messageId || 'brevo-id' };
  } catch (err) {
    console.error('[DispatchService ERROR] Brevo API failed:', err.response?.data || err.message);
    throw err;
  }
}

/**
 * Helper to send email via Resend REST API (Bypasses Render SMTP Blocks)
 */
async function sendViaResend(mailOptions) {
  try {
    const fromAddress = process.env.RESEND_FROM || 'Urban EYE <onboarding@resend.dev>';
    const response = await axios.post('https://api.resend.com/emails', {
      from: fromAddress,
      to: typeof mailOptions.to === 'string' ? [mailOptions.to] : mailOptions.to,
      subject: mailOptions.subject,
      text: mailOptions.text,
      html: mailOptions.html
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    console.log('[DispatchService] Email successfully sent via Resend API!');
    return { messageId: response.data.id || 'resend-id' };
  } catch (err) {
    console.error('[DispatchService ERROR] Resend API failed:', err.response?.data || err.message);
    throw err;
  }
}

/**
 * Initializes or returns the cached Nodemailer transporter
 */
async function getTransporter() {
  if (transporter) return transporter;

  const hasSmtpConfig = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;
  const hasGmailConfig = process.env.GMAIL_USER && process.env.GMAIL_PASS;

  if (hasGmailConfig) {
    console.log('[DispatchService] Using custom Gmail configuration:', process.env.GMAIL_USER);
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS
      },
      connectionTimeout: 15000,
      socketTimeout: 15000
    });
    
    // Verify connection to help with debugging
    transporter.verify().then(() => {
      console.log('[DispatchService] Gmail SMTP connection verified successfully!');
    }).catch(err => {
      console.error('[DispatchService ERROR] Failed to verify Gmail SMTP connection:', err.message);
    });

  } else if (hasSmtpConfig) {
    console.log('[DispatchService] Using custom SMTP configuration:', process.env.SMTP_HOST);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  } else {
    try {
      console.log('[DispatchService] Creating Nodemailer Ethereal test account for verifiable local delivery...');
      // Use Promise.race to timeout after 5 seconds in case Ethereal hangs
      etherealAccount = await Promise.race([
        nodemailer.createTestAccount(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Ethereal account creation timed out')), 5000))
      ]);
      console.log(`[DispatchService] Ethereal account ready: ${etherealAccount.user}`);

      transporter = nodemailer.createTransport({
        host: etherealAccount.smtp.host,
        port: etherealAccount.smtp.port,
        secure: etherealAccount.smtp.secure,
        auth: {
          user: etherealAccount.user,
          pass: etherealAccount.pass
        },
        connectionTimeout: 5000,
        socketTimeout: 5000
      });
    } catch (err) {
      console.warn('[DispatchService WARNING] Failed to create Ethereal account, falling back to mock transporter:', err.message);
      // Fallback in-memory transport if network is offline
      transporter = nodemailer.createTransport({
        jsonTransport: true
      });
    }
  }

  return transporter;
}

/**
 * Dispatches an automated incident report to the assigned department
 * @returns {Promise<{ messageId: string, previewUrl: string | null }>}
 */
async function dispatchIncidentReport({ detection, departmentEmail, departmentName, reportText }) {
  const mailer = await getTransporter();

  const mailOptions = {
    from: '"Urban EYE Dispatcher" <dispatch@urbaneye.city.local>',
    to: departmentEmail,
    subject: `[URGENT ${detection.severity.toUpperCase()}] New Incident #${detection.id || detection._id} Dispatched to ${departmentName}`,
    text: reportText,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <div style="background: #0f172a; color: #ffffff; padding: 15px; border-radius: 6px; text-align: center;">
          <h2 style="margin: 0; color: #38bdf8;">Urban EYE Dispatch Notification</h2>
          <p style="margin: 5px 0 0 0; font-size: 13px; color: #94a3b8;">Automated Municipal Work Order</p>
        </div>
        <div style="padding: 20px 0;">
          <p><strong>Incident Ref:</strong> #${detection.id || detection._id}</p>
          <p><strong>Department:</strong> ${departmentName}</p>
          <p><strong>Issue Type:</strong> <span style="text-transform: capitalize;">${detection.type}</span></p>
          <p><strong>Urgency:</strong> <span style="color: ${detection.severity === 'high' ? '#ef4444' : detection.severity === 'medium' ? '#f59e0b' : '#10b981'}; font-weight: bold; text-transform: uppercase;">${detection.severity}</span></p>
          <p><strong>Location:</strong> ${detection.address || `${detection.lat}, ${detection.lng}`}</p>
          <div style="background: #f8fafc; padding: 12px; border-left: 4px solid #38bdf8; margin: 15px 0; font-family: monospace; white-space: pre-wrap; font-size: 12px;">${reportText}</div>
          ${detection.imageUrl ? `<p><strong>Attached Evidence:</strong><br><img src="${detection.imageUrl}" alt="Evidence" style="max-width: 100%; border-radius: 6px; margin-top: 8px;" /></p>` : ''}
        </div>
        <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 11px; color: #64748b; text-align: center;">
          Sent automatically via Urban EYE Intelligent Smart-City Surveillance.
        </div>
      </div>
    `
  };

  let info;
  try {
    if (process.env.RESEND_API_KEY) {
      info = await sendViaResend(mailOptions);
    } else {
      info = await mailer.sendMail(mailOptions);
    }
  } catch (err) {
    console.error('[DispatchService WARNING] Failed to send email (timeout or network error):', err.message);
    info = { messageId: 'mock-id-timeout' };
  }
  const previewUrl = nodemailer.getTestMessageUrl(info) || null;

  if (previewUrl) {
    console.log(`[DispatchService] Municipal dispatch email sent! Verifiable Ethereal preview: ${previewUrl}`);
  }

  return {
    messageId: info.messageId,
    previewUrl
  };
}

/**
 * Dispatches an escalation notice to the assigned department
 */
async function dispatchEscalationAlert({ detection, departmentEmail, departmentName, escalationText }) {
  const mailer = await getTransporter();

  const mailOptions = {
    from: '"Urban EYE Dispatcher" <dispatch@urbaneye.city.local>',
    to: departmentEmail,
    subject: `[ESCALATED - ${detection.severity.toUpperCase()}] Incident #${detection.id || detection._id} Surge (${detection.reportCount} Citizen Reports)`,
    text: escalationText,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h3 style="color: #dc2626;">Urban EYE Escalation Notice</h3>
        <p>Incident <strong>#${detection.id || detection._id}</strong> (${detection.type}) has been escalated to <strong>${detection.severity.toUpperCase()}</strong> due to multiple citizens reporting this issue.</p>
        <pre style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 10px;">${escalationText}</pre>
      </div>
    `
  };

  let info;
  try {
    if (process.env.RESEND_API_KEY) {
      info = await sendViaResend(mailOptions);
    } else {
      info = await mailer.sendMail(mailOptions);
    }
  } catch (err) {
    console.error('[DispatchService WARNING] Failed to send escalation alert:', err.message);
    info = { messageId: 'mock-id-timeout' };
  }
  const previewUrl = nodemailer.getTestMessageUrl(info) || null;
  return { messageId: info.messageId, previewUrl };
}

/**
 * Sends resolution emails to ALL citizen reporters who submitted this issue
 */
async function sendResolutionNotifications({ detection }) {
  const mailer = await getTransporter();
  const reporterIds = detection.reporterIds || (detection.submittedBy ? [detection.submittedBy] : []);
  
  if (reporterIds.length === 0) return [];

  const results = [];

  for (const userId of reporterIds) {
    const user = await User.findById(userId);
    if (!user || !user.email) continue;

    const mailOptions = {
      from: '"Urban EYE City Helpdesk" <notifications@urbaneye.city.local>',
      to: user.email,
      subject: `[Issue Resolved] Your report #${detection.id || detection._id} (${detection.type}) has been fixed!`,
      text: `Hello ${user.name || 'Citizen'},\n\nGreat news! The municipal infrastructure issue you reported (#${detection.id || detection._id} - ${detection.type} at ${detection.address || 'your reported location'}) has been resolved by our field crews.\n\nThank you for helping keep our city clean, safe, and efficient!\n\nBest regards,\nUrban EYE City Operations`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #10b981; border-radius: 8px;">
          <div style="background: #10b981; color: white; padding: 12px; border-radius: 6px; text-align: center;">
            <h3 style="margin: 0;">Issue Successfully Resolved!</h3>
          </div>
          <div style="padding: 15px 0;">
            <p>Hello <strong>${user.name || 'Citizen'}</strong>,</p>
            <p>The municipal team has inspected and resolved the <strong>${detection.type}</strong> issue you reported at <em>${detection.address || `${detection.lat}, ${detection.lng}`}</em>.</p>
            <p style="background: #ecfdf5; padding: 10px; border-left: 4px solid #10b981; font-size: 13px;">
              <strong>Incident Ref:</strong> #${detection.id || detection._id}<br>
              <strong>Status:</strong> RESOLVED<br>
              <strong>Department:</strong> ${detection.assignedDepartment || 'Municipal Works'}<br>
              <strong>Total Citizen Reports:</strong> ${detection.reportCount || 1}
            </p>
            <p>Thank you for your active civic participation!</p>
          </div>
        </div>
      `
    };

    try {
        let info;
        if (process.env.RESEND_API_KEY) {
          info = await sendViaResend(mailOptions);
        } else {
          info = await mailer.sendMail(mailOptions);
        }
      const previewUrl = nodemailer.getTestMessageUrl(info) || null;
      if (previewUrl) {
        console.log(`[DispatchService] Resolution email sent to citizen (${user.email})! Preview: ${previewUrl}`);
      }
      results.push({ userId, email: user.email, messageId: info.messageId, previewUrl });
    } catch (err) {
      console.error(`[DispatchService] Failed to send resolution email to ${user.email}:`, err.message);
    }
  }

  return results;
}

/**
 * Send an Email Verification OTP to verify a user's Google email address
 */
async function sendVerificationOtpEmail(toEmail, otp, name = 'Citizen') {
  const mailer = await getTransporter();
  const fromAddress = process.env.GMAIL_USER 
    ? `"Urban EYE" <${process.env.GMAIL_USER}>` 
    : '"Urban EYE Smart City" <no-reply@urbaneye.city>';

  const mailOptions = {
    from: fromAddress,
    to: toEmail,
    subject: `Urban EYE — Your Verification Code: ${otp}`,
    text: `Hello ${name},\n\nYour 6-digit Google email verification code is: ${otp}\n\nThis code will expire in 10 minutes.\n\n— Urban EYE Team`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b0f19; color: #f1f5f9; padding: 40px 20px; text-align: center;">
        <div style="max-width: 480px; margin: 0 auto; background: #111827; border: 1px solid #1f2937; border-radius: 20px; padding: 36px 28px; box-shadow: 0 20px 40px rgba(0,0,0,0.5);">
          
          <div style="display: inline-block; background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.3); border-radius: 16px; padding: 12px; margin-bottom: 20px;">
            <span style="font-size: 28px;">👁️</span>
          </div>

          <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0 0 8px 0; letter-spacing: -0.5px;">Urban EYE Email Verification</h2>
          <p style="color: #94a3b8; font-size: 14px; margin: 0 0 24px 0; line-height: 1.5;">
            Hello <strong>${name}</strong>,<br/>
            Please enter the 6-digit verification code below to verify your Google email address and complete your citizen account registration:
          </p>

          <div style="background: #030712; border: 1px dashed #06b6d4; border-radius: 14px; padding: 18px 24px; margin: 24px 0;">
            <span style="font-family: 'Courier New', monospace; font-size: 34px; font-weight: 900; letter-spacing: 8px; color: #22d3ee; display: block;">
              ${otp}
            </span>
          </div>

          <p style="color: #64748b; font-size: 12px; margin: 16px 0 0 0;">
            ⏱️ This code will expire in <strong>10 minutes</strong>.<br/>
            If you did not request this verification, please safely disregard this email.
          </p>

          <hr style="border: none; border-top: 1px solid #1e293b; margin: 28px 0 20px 0;" />
          <p style="color: #475569; font-size: 11px; margin: 0;">
            Urban EYE Municipal Infrastructure & Civic Incident Grid • Powered by AI
          </p>
        </div>
      </div>
    `
  };

  let info;
  let dispatchError = null;

  // 1. If Brevo HTTPS API key is present, use it first (HTTPS Port 443 - 100% reliable on Render, never times out)
  if (process.env.BREVO_API_KEY) {
    try {
      console.log(`[DispatchService] Sending OTP to ${toEmail} via Brevo HTTPS API...`);
      info = await sendViaBrevo(mailOptions);
      console.log('[DispatchService] OTP sent successfully via Brevo API!');
    } catch (brevoErr) {
      console.warn('[DispatchService] Brevo API failed, trying fallbacks:', brevoErr.message);
      dispatchError = brevoErr;
    }
  }

  // 2. If Gmail configuration exists, try Gmail SMTP
  if (!info && process.env.GMAIL_USER && process.env.GMAIL_PASS) {
    try {
      console.log(`[DispatchService] Sending OTP to ${toEmail} via Gmail (${process.env.GMAIL_USER})...`);
      info = await mailer.sendMail(mailOptions);
      console.log('[DispatchService] OTP sent successfully via Gmail SMTP!');
      dispatchError = null;
    } catch (gmailErr) {
      console.warn('[DispatchService] Gmail dispatch failed, trying fallbacks:', gmailErr.message);
      if (!dispatchError) dispatchError = gmailErr;
    }
  }

  // 3. If not delivered yet and Resend API key is present, try Resend
  if (!info && process.env.RESEND_API_KEY) {
    try {
      info = await sendViaResend(mailOptions);
      console.log('[DispatchService] OTP sent successfully via Resend API!');
      dispatchError = null;
    } catch (resendErr) {
      console.warn('[DispatchService] Resend API failed:', resendErr.message);
      if (!dispatchError) dispatchError = resendErr;
    }
  }

  // 4. Fallback to default mailer if not sent
  if (!info) {
    try {
      info = await mailer.sendMail(mailOptions);
    } catch (finalErr) {
      throw dispatchError || finalErr;
    }
  }

  const previewUrl = nodemailer.getTestMessageUrl(info) || null;
  return { messageId: info?.messageId, previewUrl };
}

module.exports = {
  dispatchIncidentReport,
  dispatchEscalationAlert,
  sendResolutionNotifications,
  sendVerificationOtpEmail,
  getTransporter
};
