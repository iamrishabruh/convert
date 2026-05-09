/**
 * Plain transactional email templates for Con-vrt.
 *
 * Keep templates minimal & inline-styled — many email clients strip <head>
 * and <style> blocks. No external CSS, no web fonts.
 */

export type ZipReadyEmail = {
  recipientName?: string | null;
  presetName: string;
  listingLabel?: string | null;
  outputFileCount: number;
  signedZipUrl: string;
  jobUrl: string;
  expiresInDays: number;
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function zipReadySubject(input: Pick<ZipReadyEmail, 'presetName' | 'listingLabel'>): string {
  const tag = input.listingLabel || input.presetName;
  return `Your Con-vrt pack is ready — ${tag}`;
}

export function zipReadyHtml(input: ZipReadyEmail): string {
  const safePreset = escapeHtml(input.presetName);
  const safeLabel  = input.listingLabel ? escapeHtml(input.listingLabel) : null;
  const labelLine  = safeLabel ? `<p style="margin:4px 0 16px;color:#555;font-size:14px">Listing: <strong>${safeLabel}</strong></p>` : '';
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#F5F2EA;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1F1F1E">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F2EA;padding:32px 16px">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" border="0" style="background:#fff;max-width:560px;width:100%">
        <tr><td style="padding:32px 32px 8px">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.16em;color:#888;text-transform:uppercase">Con-vrt</p>
          <h1 style="margin:8px 0 4px;font-size:24px;line-height:1.25;letter-spacing:-0.02em">Your image pack is ready</h1>
          ${labelLine}
          <p style="margin:0 0 20px;color:#444;font-size:15px;line-height:1.5">
            We finished your <strong>${safePreset}</strong> pack — <strong>${input.outputFileCount}</strong> files are zipped and ready to download.
          </p>
          <p style="margin:0 0 28px">
            <a href="${input.signedZipUrl}" style="display:inline-block;background:#1F1F1E;color:#F5F2EA;padding:14px 22px;text-decoration:none;font-weight:700;letter-spacing:0.04em">Download ZIP →</a>
          </p>
          <p style="margin:0 0 8px;color:#666;font-size:13px;line-height:1.5">
            The download link is valid for <strong>${input.expiresInDays} days</strong>.
            If it expires, you can always grab a fresh link from your job history.
          </p>
          <p style="margin:0;color:#666;font-size:13px">
            <a href="${input.jobUrl}" style="color:#1F1F1E">View this job in Con-vrt →</a>
          </p>
        </td></tr>
        <tr><td style="padding:20px 32px;background:#F5F2EA;border-top:1px solid #e6e1d4;color:#888;font-size:12px;line-height:1.5">
          You're receiving this because you (or a Con-vrt account holder) asked us to email this pack to ${escapeHtml(input.recipientName || 'this address')}.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export function zipReadyText(input: ZipReadyEmail): string {
  const lines = [
    `Your Con-vrt image pack is ready.`,
    ``,
    `Pack: ${input.presetName}`,
  ];
  if (input.listingLabel) lines.push(`Listing: ${input.listingLabel}`);
  lines.push(
    `Files generated: ${input.outputFileCount}`,
    ``,
    `Download (valid ${input.expiresInDays} days):`,
    input.signedZipUrl,
    ``,
    `View this job: ${input.jobUrl}`,
  );
  return lines.join('\n');
}
