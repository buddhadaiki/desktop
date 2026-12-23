/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

ChromeUtils.defineESModuleGetters(this, {
  UrlbarTestUtils: "resource://testing-common/UrlbarTestUtils.sys.mjs",
});

add_task(async function test_Private_Window_Selected_Row_Is_Neutral() {
  const win = await BrowserTestUtils.openNewBrowserWindow({ private: true });
  await win.gZenWorkspaces.promiseInitialized;

  // Without a shade of its own the row would use the system accent color, which
  // may happen to be gray on the machine running this.
  Assert.notEqual(
    win
      .getComputedStyle(win.document.documentElement)
      .getPropertyValue("--zen-theme-shaded-dark"),
    "",
    "Private windows should define their own shaded color"
  );

  await UrlbarTestUtils.promiseAutocompleteResultPopup({
    window: win,
    waitForFocus: SimpleTest.waitForFocus,
    value: "hello world",
  });

  const row = UrlbarTestUtils.getSelectedRow(win);
  ok(row, "The first result should be selected");

  const { backgroundColor } = win.getComputedStyle(row);
  const { r, g, b } = InspectorUtils.colorToRGBA(backgroundColor);
  Assert.less(
    Math.max(r, g, b) - Math.min(r, g, b),
    5,
    `The selected row should be a neutral gray, got ${backgroundColor}`
  );

  await UrlbarTestUtils.promisePopupClose(win);
  await BrowserTestUtils.closeWindow(win);
});
