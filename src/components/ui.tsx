import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const inputClassName =
  "mt-1.5 w-full min-h-11 rounded-lg border border-[var(--border)] bg-surface px-3 py-2.5 text-base text-foreground shadow-sm";

export function Button({
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const variant = props.variant ?? "primary";
  const base =
    "inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-semibold transition disabled:opacity-50";
  const styles = {
    primary: "bg-brand text-white hover:bg-[#001a7a] shadow-sm",
    ghost:
      "border-2 border-brand bg-surface text-brand hover:bg-[#f0f4ff]",
    danger: "bg-red-700 text-white hover:bg-red-800",
  };
  const { variant: _variantProp, ...rest } = props;
  return <button className={cn(base, styles[variant], className)} {...rest} />;
}