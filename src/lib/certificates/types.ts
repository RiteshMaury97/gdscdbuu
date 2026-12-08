
export type CertificateField = {
  id: string;
  type: "text" | "qr" | "image";
  token?: string;
  imageUrl?: string;
  image?: StoredImage;
  x: number;
  y: number;
  w: number;
  h: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  color: string;
  align: "left" | "center" | "right";
  letterSpacing: number;
  lineHeight: number;
  textTransform: "none" | "uppercase" | "capitalize";
  opacity: number;
  rotation: number;
  autoFit: boolean;
  locked: boolean;
  zIndex: number;
  qrErrorCorrection?: "L" | "M" | "Q" | "H";
  qrForeground?: string;
  qrTransparent?: boolean;
  qrRadius?: number;
  qrCaption?: boolean;
  qrPrintCertId?: boolean;
  qrBracketsLogo?: boolean;
};

export type CertificateTemplate = {
  id: string;
  name: string;
  imageUrl: string;
  image?: StoredImage;
  width: number;
  height: number;
  fields: CertificateField[];
  isDefault: boolean;
  createdBy: string;
  issuer?: string;
  customFonts?: { family: string; url: string; storedImage?: StoredImage }[];
  publicFields?: string[];
};

export type IssuedCertificate = {
  certId: string;
  templateId: string;
  recipientName: string;
  recipientUid?: string;
  recipientEmail?: string;
  enrollmentNo?: string;
  course?: string;
  college: string;
  event: string;
  role: string;
  date: string;
  issuer: string;
  status: "valid" | "revoked";
  issuedBy: string;
  imageUrl?: string;
  image?: StoredImage;
  createdAt?: unknown;
  token?: string;
  recipient?: {
    uid?: string;
    name: string;
    email?: string;
    enrollmentNo?: string;
    course?: string;
    branch?: string;
    year?: number;
    college: string;
  };
  eventRecord?: {
    id?: string;
    title: string;
    type?: string;
    date: string;
    endDate?: string;
    venue?: string;
    organizer: string;
  };
  achievement?: string;
  issuerRecord?: { name: string; designation: string };
  issuedAt?: unknown;
  templateSnapshot?: {
    imageUrl: string;
    image?: StoredImage;
    width: number;
    height: number;
    fields: CertificateField[];
  };
  publicFields?: string[];
  stats?: { scans: number; lastScannedAt?: unknown };
  version?: number;
  revokedAt?: unknown;
  revokedBy?: string;
  revokeReason?: string;
  supersedes?: string;
  replacedBy?: string;
};

export type CertificateValues = Record<string, string>;

export const FONT_OPTIONS = [
  "Outfit",
  "Playfair Display",
  "Cormorant Garamond",
  "Great Vibes",
  "Dancing Script",
  "Montserrat",
  "Poppins",
  "Lora",
  "Roboto",
  "Merriweather",
  "Cinzel",
  "Pacifico",
];

export function createTextField(
  token = "{{name}}",
  index = 0,
): CertificateField {
  return {
    id: `field-${Date.now()}-${index}`,
    type: "text",
    token,
    x: 20,
    y: 40 + index * 10,
    w: 60,
    h: 10,
    fontFamily: "Outfit",
    fontSize: 42,
    fontWeight: 600,
    italic: false,
    underline: false,
    color: "#202124",
    align: "center",
    letterSpacing: 0,
    lineHeight: 1.2,
    textTransform: "none",
    opacity: 1,
    rotation: 0,
    autoFit: true,
    locked: false,
    zIndex: index + 1,
  };
}

export function createQrField(index = 0): CertificateField {
  return {
    ...createTextField("", index),
    id: `qr-${Date.now()}-${index}`,
    type: "qr",
    x: 44,
    y: 76,
    w: 12,
    h: 12,
    fontSize: 12,
    fontWeight: 500,
    qrErrorCorrection: "Q",
    qrForeground: "#202124",
    qrTransparent: false,
    qrRadius: 4,
    qrCaption: true,
    qrPrintCertId: true,
    qrBracketsLogo: false,
  };
}
import type { StoredImage } from "@/lib/imagekit/types";
