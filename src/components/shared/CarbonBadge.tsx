/**
 * WEBSITE CARBON LINK
 *
 * A plain link to websitecarbon.com. It used to be their badge, which loaded a
 * script from unpkg, called their API and kept the result in localStorage. The
 * privacy page says the public sites store nothing on a visitor's device, so do
 * not put the script back without changing that page.
 *
 * USAGE:
 *   <CarbonBadge theme="dark" />   // light text, for dark footers
 *   <CarbonBadge theme="light" />  // dark text, for light footers
 */

interface CarbonBadgeProps {
  theme?: "dark" | "light";
  className?: string;
}

export default function CarbonBadge({ theme = "dark", className = "" }: CarbonBadgeProps) {
  const colour = theme === "dark" ? "text-white/70 hover:text-white" : "text-black/70 hover:text-black";
  return (
    <a href="https://www.websitecarbon.com/" className={`text-sm underline decoration-current/40 underline-offset-4 transition-colors ${colour} ${className}`}>
      Website Carbon
    </a>
  );
}
