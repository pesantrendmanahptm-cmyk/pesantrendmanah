import { cn } from "@/lib/utils/cn";

export function Input({ className, type = "text", error, ...props }) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-[42px] w-full rounded-[9px] border bg-[#f6f5f2] px-3 text-[13px] font-semibold text-[#1d221e] placeholder:font-medium placeholder:text-[#62675d] focus:bg-[#ffffff] focus:outline-none focus:ring-2 focus:ring-[#ffda42] disabled:cursor-not-allowed disabled:opacity-60",
        error ? "border-[#a83332]" : "border-[#e7e6e0]",
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, error, children, ...props }) {
  return (
    <select
      className={cn(
        "flex h-[42px] w-full rounded-[9px] border bg-[#f6f5f2] px-3 text-[13px] font-bold text-[#1d221e] focus:bg-[#ffffff] focus:outline-none focus:ring-2 focus:ring-[#ffda42] disabled:cursor-not-allowed disabled:opacity-60",
        error ? "border-[#a83332]" : "border-[#e7e6e0]",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, error, ...props }) {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-[9px] border bg-[#f6f5f2] p-3 text-[13px] font-medium text-[#1d221e] placeholder:text-[#62675d] focus:bg-[#ffffff] focus:outline-none focus:ring-2 focus:ring-[#ffda42] disabled:cursor-not-allowed disabled:opacity-60",
        error ? "border-[#a83332]" : "border-[#e7e6e0]",
        className
      )}
      {...props}
    />
  );
}
