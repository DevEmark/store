import Image from "next/image";

/**
 * The E-MARK mark — blue oval, white wordmark.
 *
 * `height` is derived from `width` against the asset's true 2272×832, so the
 * two props alone size the image at the right ratio. There is deliberately no
 * inline `style` doing the sizing as well: pinning width in CSS while leaving
 * height auto is what made Next warn on every page load that the image "has
 * either width or height modified, but not the other".
 */
export default function Logo({
  className = "",
  width = 116,
  priority = false,
}: {
  className?: string;
  width?: number;
  priority?: boolean;
}) {
  return (
    <Image
      src="/brand/emark-logo.png"
      alt="E-MARK"
      width={width}
      height={Math.round((width * 832) / 2272)}
      priority={priority}
      className={className}
    />
  );
}
