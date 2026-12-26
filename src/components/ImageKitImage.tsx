import { Image } from "@imagekit/next";
import NextImage from "next/image";
import { clientEnv } from "@/lib/env";

type Props = Omit<React.ComponentProps<typeof Image>, "urlEndpoint" | "alt"> & {
  alt: string;
};
export default function ImageKitImage(props: Props) {
  const endpoint = clientEnv.imageKitUrlEndpoint;
  if (!endpoint) return <NextImage {...props} alt={props.alt} unoptimized />;
  if (typeof props.src !== "string")
    return <NextImage {...props} alt={props.alt} unoptimized />;
  if (props.src.startsWith("https://lh3.googleusercontent.com/"))
    return <NextImage {...props} alt={props.alt} />;
  if (!props.src.startsWith(endpoint))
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
