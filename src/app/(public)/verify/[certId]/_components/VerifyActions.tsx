"use client";

export default function VerifyActions({
  certId,
  event,
  allowDownload,
}: {
  certId: string;
  event: string;
  allowDownload: boolean;
}) {
  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
  }
  function addToLinkedIn() {
    const url = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(event)}&certId=${encodeURIComponent(certId)}&certUrl=${encodeURIComponent(window.location.href)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="button" onClick={() => void copyLink()} className="rounded-full border border-border px-4 py-2 text-sm">Copy link</button>
      <button type="button" onClick={() => { if (navigator.share) void navigator.share({ title: "Verified certificate", url: window.location.href }); else void copyLink(); }} className="rounded-full border border-border px-4 py-2 text-sm">Share</button>
      <button type="button" onClick={addToLinkedIn} className="rounded-full border border-border px-4 py-2 text-sm">Add to LinkedIn</button>
      {allowDownload && <a href={`/certificates/${encodeURIComponent(certId)}`} className="rounded-full border border-border px-4 py-2 text-sm">Download certificate</a>}
    </div>
  );
}
