# The ship's hall is the cockpit

**Why:** the fade from the ship interior to a separate cockpit feels like two places. It should be one room.

**Goals:** fly in and stop in the hall; 17 wall bays, one per project; scrolling turns the ring once through them, then the hard stop (Keep Scrolling always available); Lock & Jump opens the walls into windows on space and warps through the centre.
**Non-goals:** endless looping; changes below the hard stop.
**Anti-goals:** a visible cut at the handover; phones too slow to scroll.

## Approaches
1. **Hall moves into the cockpit scene (chosen).** Shared `Hall` component; the fly-in ends on the same pose. Skip, return and reduced motion land in the room.
2. One scene for everything: truly continuous, but reworks fly-in, warp and fallbacks together.
3. Crossfade two scenes: quick, but walls can't open convincingly.

## Decisions
- Selected project floats in front of the power rod (its bay is hidden behind it).
- Radar, system gauges and canopy struts are removed; arrows, name panel and nav stay.
- Auto-cycling is removed: scroll owns the selection; arrows and tape move the scroll position.
