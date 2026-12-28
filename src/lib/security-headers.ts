export function contentSecurityPolicy(options: {
  nonce?: string;
  imageKitOrigin?: string;
  firebaseAuthOrigin?: string;
  development?: boolean;
}) {
  const imageKit = options.imageKitOrigin || "https://ik.imagekit.io";
  const firebaseAuth = options.firebaseAuthOrigin
    ? ` ${options.firebaseAuthOrigin}`
    : "";
  const nonce = options.nonce ? ` 'nonce-${options.nonce}'` : "";
  const development = options.development ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self'${nonce} 'strict-dynamic'${development} https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `img-src 'self' data: blob: ${imageKit} https://lh3.googleusercontent.com https://*.googleusercontent.com`,
    `font-src 'self' data: ${imageKit} https://fonts.gstatic.com`,
    `connect-src 'self' ${imageKit}${firebaseAuth} https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://firebaseinstallations.googleapis.com https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://www.google.com https://www.recaptcha.net`,
    `frame-src 'self'${firebaseAuth} https://accounts.google.com https://www.google.com https://recaptcha.google.com https://www.recaptcha.net`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(options?: {
  imageKitOrigin?: string;
  firebaseAuthOrigin?: string;
  production?: boolean;
}) {
  return [
    {
      key: "Content-Security-Policy",
      value: contentSecurityPolicy({
        imageKitOrigin: options?.imageKitOrigin,
        firebaseAuthOrigin: options?.firebaseAuthOrigin,
        development: !options?.production,
      }),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    ...(options?.production
      ? [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
        ]
      : []),
  ];
}
