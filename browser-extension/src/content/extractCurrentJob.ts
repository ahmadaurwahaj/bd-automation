import { buildPageSnapshot } from "./snapshot/pageSnapshot";

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "JOBOS_PAGE_SNAPSHOT"
  ) {
    sendResponse(buildPageSnapshot());
    return true;
  }

  return false;
});
