import { useDrawerChannel } from "@ole/ui";

export function FixtureDrawerViewport() {
  const { state } = useDrawerChannel();
  return state.views.length ? <span hidden data-gallery-embedded-viewport="" /> : null;
}
