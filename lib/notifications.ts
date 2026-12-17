import { createElement } from "react";
import { toast } from "sonner";
// Financial-write failures stay visible until explicitly dismissed.
export function notifyError(message: string) {
  return toast.error(createElement("span", { role: "alert" }, message), {
    duration: Infinity,
  });
}
