import { Image } from "@imagekit/next";
import NextImage from "next/image";

type Props = Omit<React.ComponentProps<typeof Image>, "urlEndpoint" | "alt"> & {
  alt: string;
};
export default function ImageKitImage(props: Props) {
  const endpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT;
  if (!endpoint) return <NextImage {...props} alt={props.alt} unoptimized />;
  if (typeof props.src !== "string" || !props.src.startsWith(endpoint))
    return <NextImage {...props} alt={props.alt} unoptimized />;
  return (
    <Image
      {...props}
      alt={props.alt}
      src={props.src.slice(endpoint.length)}
      urlEndpoint={endpoint}
    />
  );
}
