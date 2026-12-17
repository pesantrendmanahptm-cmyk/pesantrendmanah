import { cn } from "@/lib/utils/cn";

const BADGE_VARIANTS = {
  default: "bg-[#f6f5f2] text-[#62675d]",
  yellow: "bg-[#fff4c5] text-[#6b5111]",
  yellowSolid: "bg-[#ffda42] text-[#1d221e]",
  orange: "bg-[#fce8db] text-[#b54814]",
  green: "bg-[#e7f3e9] text-[#226247]",
  red: "bg-[#fbe9e8] text-[#a83332]",
  dark: "bg-[#222923] text-[#ffda42]",
};

export function Badge({ children, variant = "default", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-[10px] font-extrabold tracking-wide whitespace-nowrap",
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
