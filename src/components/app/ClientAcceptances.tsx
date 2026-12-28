"use client";

import { useEffect } from "react";
import { useStore } from "./DemoStore";
import { useSales } from "./QuotesUi";

/** A client who accepted from their link is noted on the quote by the server. This moves the job on, as recording it by hand does. */
export function ClientAcceptances() {
  const s = useStore();
  const { acceptQuote } = useSales();
  const next = s.cloud ? s.quotes.find((q) => q.status === "Sent" && q.clientAccepted) : undefined;
  useEffect(() => {
    if (next?.clientAccepted) acceptQuote(next, next.clientAccepted.by, "link");
    // one at a time: the next is picked up once this one is marked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next?.id]);
  return null;
}
