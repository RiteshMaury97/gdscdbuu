import "server-only";

const palette = {
  blue: "#4285F4",
  red: "#EA4335",
  yellow: "#FBBC04",
  green: "#34A853",
  ink: "#202124",
  mute: "#5F6368",
};
export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}
export function emailLayout(
  content: string,
  unsubscribeUrl: string,
  archiveUrl?: string,
  footerText = "GDG on Campus DBUU · Dev Bhoomi Uttarakhand University",
) {
  const unsubscribe = escapeHtml(unsubscribeUrl);
  const archive = archiveUrl
    ? `<a href="${escapeHtml(archiveUrl)}" style="color:${palette.blue}">View in browser</a> · `
    : "";
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px;overflow:hidden">
            <tr>
              <td>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td height="5" style="background:${palette.blue}"></td>
                    <td height="5" style="background:${palette.red}"></td>
                    <td height="5" style="background:${palette.yellow}"></td>
                    <td height="5" style="background:${palette.green}"></td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU</td>
            </tr>
            <tr>
              <td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px;border-top:1px solid #dadce0;color:${palette.mute};font-size:12px;line-height:1.6">${escapeHtml(footerText)}<br>${archive}<a href="${unsubscribe}" style="color:${palette.mute}">Unsubscribe</a></td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
export function confirmationTemplate(
  name: string,
  confirmUrl: string,
  unsubscribeUrl: string,
) {
  const safeName = escapeHtml(name || "there");
  const url = escapeHtml(confirmUrl);
  const content = `<h1 style="font-size:24px;line-height:1.25">Confirm your subscription</h1>
<p>Hi ${safeName},</p>
<p>Confirm that you want to receive GDG on Campus DBUU updates.</p>
<p style="margin:28px 0"><a href="${url}" style="background:${palette.blue};color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;display:inline-block">Confirm subscription</a></p>
<p style="font-size:13px;color:${palette.mute}">This link expires in 48 hours. If you didn’t request this, you can ignore this email.</p>`;
  return {
    html: emailLayout(content, unsubscribeUrl),
    text: `Hi ${name || "there"}, confirm your subscription: ${confirmUrl}\nThis link expires in 48 hours.`,
  };
}
export function welcomeTemplate(name: string, unsubscribeUrl: string) {
  const content = `<h1 style="font-size:24px">Welcome to the community</h1><p>Hi ${escapeHtml(name || "there")},</p><p>You’re subscribed to GDG on Campus DBUU updates. We’ll share community news, events and opportunities with you.</p>`;
  return {
    html: emailLayout(content, unsubscribeUrl),
    text: `Hi ${name || "there"}, you’re subscribed to GDG on Campus DBUU updates.`,
  };
}

export function invitationTemplate(
  name: string,
  title: string,
  acceptUrl: string,
  expiresAt: string,
  supportEmail: string,
) {
  const safeName = escapeHtml(name || "there");
  const safeTitle = escapeHtml(title || "GDG member");
  const safeUrl = escapeHtml(acceptUrl);
  const support = escapeHtml(supportEmail);
  const content = `<h1 style="font-size:24px;line-height:1.25">You’re invited to GDG on Campus DBUU</h1>
<p>Hi ${safeName},</p>
<p>You’ve been invited to join GDG on Campus DBUU as <strong>${safeTitle}</strong>.</p>
<p>Use the button below to create or sign in to your account with this email address and finish setting up your profile.</p>
<p style="margin:28px 0"><a href="${safeUrl}" style="background:${palette.blue};color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;display:inline-block">Accept invitation</a></p>
<p>This one-time link expires ${escapeHtml(expiresAt)}. If you weren’t expecting this invitation, you can ignore this message.</p>${support ? `<p style="font-size:13px;color:${palette.mute}">Questions? Reply to this email or contact ${support}.</p>` : ""}`;
  return {
    html: `<!doctype html>
<html>
  <body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px">
            <tr>
              <td style="height:5px;background:${palette.blue}"></td>
            </tr>
            <tr>
              <td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU · Dev Bhoomi Uttarakhand University</td>
            </tr>
            <tr>
              <td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `Hi ${name || "there"},\n\nYou’ve been invited to join GDG on Campus DBUU as ${title || "GDG member"}.\n\nAccept your one-time invitation: ${acceptUrl}\n\nThis link expires ${expiresAt}. If you weren’t expecting this invitation, ignore this message.${supportEmail ? `\n\nQuestions? Contact ${supportEmail}.` : ""}`,
  };
}
export function invitationCodeTemplate(name: string, code: string) {
  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);
  const content = `<h1 style="font-size:24px;line-height:1.25">Verify your invited email</h1>
<p>Hi ${safeName},</p>
<p>Enter this one-time code on the invitation page to verify your email and activate your account:</p>
<p style="margin:24px 0;padding:16px;background:#f8f9fa;border-radius:12px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px">${safeCode}</p>
<p>This code expires in 10 minutes and can be used once. If you didn’t request this, you can ignore this email.</p>`;
  return {
    html: `<!doctype html>
<html>
  <body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px">
            <tr>
              <td style="height:5px;background:${palette.blue}"></td>
            </tr>
            <tr>
              <td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU · Dev Bhoomi Uttarakhand University</td>
            </tr>
            <tr>
              <td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `Hi ${name || "there"},\n\nYour GDG on Campus DBUU email verification code is ${code}. It expires in 10 minutes and can be used once. If you didn’t request this, ignore this email.`,
  };
}
export function offerLetterNotificationTemplate(
  name: string,
  letterNumber: string,
  url: string,
  replacement = false,
  accepted = false,
) {
  const safeName = escapeHtml(name || "there");
  const safeNumber = escapeHtml(letterNumber);
  const safeUrl = escapeHtml(url);
  const title = accepted
    ? "Your offer acceptance was received"
    : replacement
      ? "A replacement offer letter is ready"
      : "Your offer letter is ready";
  const content = `<h1 style="font-size:24px;line-height:1.25">${title}</h1><p>Hi ${safeName},</p><p>Offer letter <strong>${safeNumber}</strong> is available in your GDG member area.</p><p style="margin:24px 0"><a href="${safeUrl}" style="background:${palette.blue};color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;display:inline-block">${accepted ? "View offer letter" : "Review offer letter"}</a></p><p>This message does not contain your private document or acceptance credentials.</p>`;
  return {
    html: `<!doctype html><html><body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px"><tr><td style="height:5px;background:${palette.blue}"></td></tr><tr><td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU · Dev Bhoomi Uttarakhand University</td></tr><tr><td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td></tr></table></td></tr></table></body></html>`,
    text: `Hi ${name || "there"},\n\n${title}. Offer letter ${letterNumber} is available at ${url}.`,
  };
}

export function documentPublishedTemplate(
  name: string,
  title: string,
  url: string,
) {
  const safeName = escapeHtml(name || "there");
  const safeTitle = escapeHtml(title);
  const safeUrl = escapeHtml(url);
  const content = `<h1 style="font-size:24px;line-height:1.25">A team document needs your review</h1><p>Hi ${safeName},</p><p>A new required version of <strong>${safeTitle}</strong> is available. Sign in to review the complete document and record your choice.</p><p style="margin:24px 0"><a href="${safeUrl}" style="background:${palette.blue};color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;display:inline-block">Review document</a></p>`;
  return {
    html: `<!doctype html><html><body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px"><tr><td style="height:5px;background:${palette.blue}"></td></tr><tr><td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU · Dev Bhoomi Uttarakhand University</td></tr><tr><td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td></tr></table></td></tr></table></body></html>`,
    text: `Hi ${name || "there"}, a new required version of ${title} needs your review: ${url}`,
  };
}

export function taskNotificationTemplate(
  name: string,
  title: string,
  message: string,
  url: string,
) {
  const safeName = escapeHtml(name || "there");
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeUrl = escapeHtml(url);
  const content = `<h1 style="font-size:24px;line-height:1.25">Team task update</h1><p>Hi ${safeName},</p><p><strong>${safeTitle}</strong></p><p>${safeMessage}</p><p style="margin:24px 0"><a href="${safeUrl}" style="background:${palette.blue};color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px;display:inline-block">Open task</a></p>`;
  return {
    html: `<!doctype html><html><body style="margin:0;background:#f8f9fa;font-family:Arial,sans-serif;color:${palette.ink}"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f9fa;padding:24px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:16px"><tr><td style="height:5px;background:${palette.blue}"></td></tr><tr><td style="padding:30px 32px 10px;font-size:14px;font-weight:bold">GDG on Campus DBUU · Dev Bhoomi Uttarakhand University</td></tr><tr><td style="padding:12px 32px 32px;line-height:1.65;font-size:16px">${content}</td></tr></table></td></tr></table></body></html>`,
    text: `Hi ${name || "there"},\n\n${title}: ${message}\n\nOpen task: ${url}`,
  };
}
export function newsletterTemplate(
  subject: string,
  bodyHtml: string,
  name: string,
  unsubscribeUrl: string,
  archiveUrl: string,
) {
  const content = `<p style="font-size:13px;color:${palette.mute}">Hi ${escapeHtml(name || "there")},</p>${bodyHtml}`;
  return {
    html: emailLayout(content, unsubscribeUrl, archiveUrl),
    text: `${subject}\n\n${bodyHtml
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()}`,
  };
}
