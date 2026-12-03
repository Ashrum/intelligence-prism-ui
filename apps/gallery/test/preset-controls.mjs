export async function openPresetControls(host) {
  const settings = host.locator('[data-slot="sandbox-controls"]').first();
  await settings.waitFor({ state: "attached" });
  if (await settings.evaluate((element) => element.matches("details:not([open])"))) {
    await settings.locator(":scope > summary").press("Enter");
  }
}
