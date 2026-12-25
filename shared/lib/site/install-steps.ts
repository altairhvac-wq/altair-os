/**
 * The steps for putting one of Altair's apps on each kind of device. Pure words: the install pages (server) build
 * the list and the cards (client) draw it.
 */
export type InstallDevice = "windows" | "mac" | "iphone" | "android" | "other";

export type DeviceSteps = { readonly id: InstallDevice; readonly title: string; readonly needs: string; readonly steps: readonly string[]; readonly note?: string; readonly link?: { readonly href: string; readonly label: string } };

/**
 * The steps for each device, written for one app. `button` is the words on that app's install button, and `opens`
 * is what it is called once installed.
 */
export function deviceSteps(button: string, opens: string, pictures?: { readonly href: string; readonly label: string }): readonly DeviceSteps[] {
  return [
    {
      id: "windows",
      title: "Windows or Chromebook",
      needs: "Chrome or Edge",
      steps: [`Press ${button} at the top of this page.`, "Press Install in the small box your browser shows.", `${opens} opens in its own window. Pin it to your taskbar so it is one click away.`],
      note: "No Install button? Look for an install icon at the right end of the address bar, or open the browser's menu and choose its Install or Apps item.",
    },
    {
      id: "mac",
      title: "Mac",
      needs: "Chrome, Edge or Safari",
      steps: [`In Chrome or Edge, press ${button} at the top of this page, then Install.`, "In Safari, open the File menu and choose Add to Dock.", `Open ${opens} from the Dock or from Launchpad.`],
      note: "Add to Dock needs macOS Sonoma or newer.",
    },
    {
      id: "iphone",
      title: "iPhone or iPad",
      needs: "Safari",
      steps: ["Open this page in Safari.", "Tap Share. On newer iPhones, tap the three dots beside the address bar first.", "Scroll down, tap Add to Home Screen, then tap Add."],
      note: "Apple does not let a website install with one tap, so this takes about 20 seconds. The Home Screen app keeps its own progress, apart from Safari.",
      link: pictures,
    },
    {
      id: "android",
      title: "Android phone or tablet",
      needs: "Chrome",
      steps: [`Press ${button} at the top of this page.`, "Tap Install.", `Open ${opens} from your home screen.`],
      note: "No Install button? Tap the three dots in Chrome and choose Install app or Add to Home screen.",
    },
  ];
}
