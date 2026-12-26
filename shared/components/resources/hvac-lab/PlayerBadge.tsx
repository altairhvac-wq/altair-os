"use client";

import { Fan, Flame, Gauge, ShieldCheck, Snowflake, Wind, Wrench, Zap } from "lucide-react";
import { useSyncExternalStore } from "react";
import { type BadgeId, COLORS, type Player, noPlayer, readPlayer, subscribePlayer } from "@/shared/lib/hvac-lab/player";

/** The player's badge and their card as a hook: small, so anything can show who a player is without loading their card's screen. */

export const BADGE_ICON: Readonly<Record<BadgeId, typeof Wrench>> = { wrench: Wrench, flame: Flame, snow: Snowflake, bolt: Zap, gauge: Gauge, fan: Fan, shield: ShieldCheck, wind: Wind };

export const usePlayer = (): Player => useSyncExternalStore(subscribePlayer, readPlayer, noPlayer);

/** The player's badge in their color. */
export function PlayerBadge({ player, size = 36 }: { readonly player: Pick<Player, "badge" | "color">; readonly size?: number }) {
  const Icon = BADGE_ICON[player.badge];
  const color = COLORS[player.color];
  return (
    <span aria-hidden="true" className="inline-grid shrink-0 place-items-center rounded-full border-2" style={{ width: size, height: size, borderColor: color, backgroundColor: `${color}29`, color }}>
      <Icon style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2.1} />
    </span>
  );
}
