import { useSyncExternalStore } from "react";

/** The iPhone and Android apps add this to the browser's name. */
export const isAppAgent = (agent: string) => /WHSCOMPLY(Android|iOS)\//.test(agent);

const never = () => () => {};

/**
 * Whether the page is open inside one of our apps. The app stores do not allow selling a subscription there, so prices and
 * buttons to pay are left out. False on the server and until the page is running.
 */
export const useInApp = () => useSyncExternalStore(never, () => isAppAgent(navigator.userAgent), () => false);

/** What an app says instead of anything to do with paying. It must not send people elsewhere to pay. */
export const NO_PLANS_IN_APP = "Plans cannot be bought or changed in the app.";
