/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

// The thickness of a line that isn't a whole number of device pixels depends on
// where it is painted, which made the unload button thinner in compact mode.
add_task(async function test_Unload_Line_Is_Whole_Device_Pixels() {
  const tab = await BrowserTestUtils.openNewForegroundTab(
    gBrowser,
    "https://example.com/1"
  );
  gBrowser.pinTab(tab);
  const button = tab.querySelector(".tab-reset-button");

  for (const scale of ["1", "1.25", "1.5"]) {
    await SpecialPowers.pushPrefEnv({
      set: [["layout.css.devPixelsPerPx", scale]],
    });
    await BrowserTestUtils.waitForCondition(
      () => window.devicePixelRatio == scale,
      `The window should be scaled by ${scale}`
    );

    for (const pseudo of ["::before", "::after"]) {
      const { height, borderTopWidth } = getComputedStyle(button, pseudo);
      const thickness =
        (parseFloat(height) + parseFloat(borderTopWidth)) * scale;
      Assert.less(
        Math.abs(thickness - 2),
        0.01,
        `${pseudo} should be 2 device pixels thick at a scale of ${scale}, got ${thickness}`
      );
    }
    await SpecialPowers.popPrefEnv();
  }

  BrowserTestUtils.removeTab(tab);
});
