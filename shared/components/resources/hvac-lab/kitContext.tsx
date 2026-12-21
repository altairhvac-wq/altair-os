"use client";

import { createContext, useContext } from "react";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { FURNACE_KIT } from "@/shared/lib/hvac-lab/kits/furnace";

/** The unit on the bench. Every part of the bench reads its kit from here. */
export const KitContext = createContext<AnyKit>(FURNACE_KIT);
export const useKit = () => useContext(KitContext);
