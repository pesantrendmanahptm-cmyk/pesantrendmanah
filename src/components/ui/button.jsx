import { cn } from "@/lib/utils/cn";

const VARIANT_CLASSES = {
  primary:
    "bg-[#ffda42] text-[#1d221e] hover:bg-[#ffd11a] border border-[#ffda42]",
  dark:
    "bg-[#1d221e] text-[#ffffff] hover:bg-[#222923] border border-[#1d221e]",
  forestMuted:
    "bg-[#404840] text-[#ffffff] hover:bg-[#313831] border border-[#404840]",
  secondary:
    "bg-[#ffffff] text-[#1d221e] hover:bg-[#f7f6f3] border border-[#e7e6e0]",
  subtle:
    "bg-[#f6f5f2] text-[#1d221e] hover:bg-[#eceae3] border border-[#e7e6e0]",
  danger:
    "bg-[#fbe9e8] text-[#a83332] hover:bg-[#f7d8d6] border border-[#f5ccc9]",
  dangerSolid:
    "bg-[#d03c3c] text-[#ffffff] hover:opacity-95 border border-[#d03c3c]",
  ghost:
    "bg-transparent text-[#62675d] hover:text-[#1d221e] hover:bg-[#f6f5f2] border border-transparent",
};

const SIZE_CLASSES = {
  sm: "h-9 px-3 text-[12px] rounded-[9px]",
  md: "h-10 px-4 text-[13px] rounded-[10px]",
  lg: "h-11 px-4 text-[13px] rounded-[10px]",
  icon: "h-9 w-9 rounded-[9px]",
};

/**
 * Tombol reusable sesuai gaya komponen Figma PesanTrendManah.
 * @param {object} props
 */
export function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  className,
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-bold transition-all duration-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffda42] disabled:pointer-events-none disabled:opacity-50 cursor-pointer whitespace-nowrap",
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
