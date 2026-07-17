import { AppBrandMark } from "@/components/layout/app-brand-mark";

export function AuthBrandMark({
  className,
  showSubtitle = false,
  size = "md",
  onDark = false,
}) {
  return (
    <AppBrandMark
      className={className}
      showSubtitle={showSubtitle}
      size={size}
      onDark={onDark}
    />
  );
}
