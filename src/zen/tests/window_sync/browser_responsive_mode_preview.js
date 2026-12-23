/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

const { require } = ChromeUtils.importESModule(
  "resource://devtools/shared/loader/Loader.sys.mjs"
);
const ResponsiveUIManager = require("resource://devtools/client/responsive/manager.js");

function assertPreviewCoversBrowser(preview, browser, message) {
  const previewRect = preview.getBoundingClientRect();
  const browserRect = browser.getBoundingClientRect();
  for (const side of ["left", "top", "width", "height"]) {
    Assert.less(
      Math.abs(previewRect[side] - browserRect[side]),
      1,
      `${message}: ${side} matches the browser`
    );
  }
}

add_task(async function test_preview_keeps_responsive_viewport_size() {
  await withNewTabAndWindow(async (tab, win) => {
    await SimpleTest.promiseFocus(window);
    await BrowserTestUtils.switchTab(gBrowser, tab);
    await ResponsiveUIManager.openIfNeeded(window, tab, { trigger: "test" });

    const browser = tab.linkedBrowser;
    const stack = browser.closest(".browserStack");
    const container = stack.closest(".browserContainer");
    try {
      Assert.greater(
        stack.getBoundingClientRect().width,
        browser.getBoundingClientRect().width,
        "The responsive viewport is smaller than the area around it"
      );

      // Show the same tab in the other window, which takes its contents.
      await SimpleTest.promiseFocus(win);
      win.gBrowser.selectedTab = gZenWindowSync.getItemFromWindow(win, tab.id);
      const preview = await TestUtils.waitForCondition(
        () => stack.querySelector(".zen-pseudo-browser-image"),
        "The first window shows a preview of the tab"
      );
      assertPreviewCoversBrowser(preview, browser, "Centered");

      stack.style.setProperty("--rdm-zoom", 1.5);
      assertPreviewCoversBrowser(preview, browser, "Zoomed");

      container.classList.add("left-aligned");
      assertPreviewCoversBrowser(preview, browser, "Zoomed and left-aligned");

      container.classList.remove("responsive-mode", "left-aligned");
      assertPreviewCoversBrowser(preview, stack, "Without responsive mode");
      container.classList.add("responsive-mode");
    } finally {
      await SimpleTest.promiseFocus(window);
      await ResponsiveUIManager.closeIfNeeded(window, tab);
    }
  });
});
