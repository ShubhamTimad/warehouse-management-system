import { Toaster } from "sonner"

export function AppToaster() {
  return (
    <Toaster
      richColors
      position="top-right"
      closeButton
      offset={{ top: "2rem", right: "1rem" }}
      mobileOffset={{ top: "2rem", right: "0.75rem" }}
    />
  )
}
