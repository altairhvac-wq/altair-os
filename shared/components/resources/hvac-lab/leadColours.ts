/**
 * The meter leads' colour for each tool (LeadLayer draws them). Every tool a kit offers must be here: a missing one
 * once took the whole page down (2026-12-21), and scripts/verify-hvac-lab-kits.mjs now checks every kit's tools.
 *
 * Pure module.
 */
export const LEAD_COLOUR: Readonly<Record<string, { readonly body: string; readonly cable: string }>> = {
  volts: { body: "#d8402e", cable: "#c93524" },
  ohms: { body: "#d8402e", cable: "#c93524" },
  microfarads: { body: "#d8402e", cable: "#c93524" },
  vdc: { body: "#d8402e", cable: "#c93524" },
  dcVolts: { body: "#d8402e", cable: "#c93524" },
  microamps: { body: "#e0a233", cable: "#c98a1d" },
  amps: { body: "#e0762f", cable: "#b9581a" },
  pressure: { body: "#4d93bf", cable: "#5aa9d6" },
  gas: { body: "#4d93bf", cable: "#5aa9d6" },
  static: { body: "#4d93bf", cable: "#5aa9d6" },
  temperature: { body: "#8f9aa3", cable: "#a9b4bd" },
  rh: { body: "#8f9aa3", cable: "#a9b4bd" },
  code: { body: "#8f9aa3", cable: "#a9b4bd" },
  look: { body: "#8f9aa3", cable: "#a9b4bd" },
};
/** A tool the table doesn't know still draws. */
export const PLAIN_LEAD = LEAD_COLOUR.look;
