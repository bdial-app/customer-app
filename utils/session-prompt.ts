/**
 * One pop-up per app session for a business owner. Each prompter (WhatsApp
 * alerts, Boost) asks for the slot before opening; whoever gets it first shows,
 * the rest wait for another day. Session storage, so a fresh app launch resets it.
 */
const KEY = "tijarah_owner_prompt_shown";

/** True if nothing has been shown yet this session (and takes the slot). */
export function claimSessionPrompt(id: string): boolean {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, id);
  } catch {
    /* storage blocked: let it show */
  }
  return true;
}

/** Whether some prompt already showed this session. */
export function sessionPromptTaken(): boolean {
  try {
    return !!sessionStorage.getItem(KEY);
  } catch {
    return false;
  }
}
