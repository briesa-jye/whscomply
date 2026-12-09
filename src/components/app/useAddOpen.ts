"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * The open state of a page's "add" form, which can also be opened by a link ending in ?new=1, such as the quick-add
 * sheet's. Closing it takes the ?new=1 off the address so it does not open again.
 */
export function useAddOpen(): [boolean, (open: boolean) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [local, setLocal] = useState(false);
  const fromLink = params.get("new") === "1";
  return [
    local || fromLink,
    (open) => {
      setLocal(open);
      if (!open && fromLink) router.replace(path);
    },
  ];
}
