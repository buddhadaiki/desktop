/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

function moveMouse(x, y) {
  EventUtils.synthesizeMouseAtPoint(x, y, { type: "mousemove" });
}

async function testLeavingFullscreen() {
  const root = document.documentElement;
  const sidebar = gZenCompactModeManager.sidebar;
  const middle = window.innerWidth / 2;
  const y = window.innerHeight / 2;
  const x = gZenCompactModeManager.sidebarIsOnRight
    ? window.innerWidth - 100
    : 100;

  moveMouse(middle, y);
  await TestUtils.waitForCondition(() => {
    const { left, right } = sidebar.getBoundingClientRect();
    return (
      !root.hasAttribute("zen-compact-animating") &&
      !sidebar.hasAttribute("zen-has-hover") &&
      (x < left || x > right) &&
      !sidebar.getAnimations().length
    );
  }, "The sidebar starts hidden");

  let mouseovers = 0;
  const onMouseOver = () => mouseovers++;
  sidebar.addEventListener("mouseover", onMouseOver);
  // The styles and the hover handling only depend on this attribute.
  root.setAttribute("inDOMFullscreen", "true");
  try {
    moveMouse(x, y);
    await new Promise(resolve => requestAnimationFrame(resolve));

    root.removeAttribute("inDOMFullscreen");
    const { left, right } = sidebar.getBoundingClientRect();
    ok(x < left || x > right, "The sidebar isn't under the cursor");

    // Wait for the sidebar to settle.
    await Promise.allSettled(
      sidebar.getAnimations().map(({ finished }) => finished)
    );
    // eslint-disable-next-line mozilla/no-arbitrary-setTimeout
    await new Promise(resolve => setTimeout(resolve, 500));
    is(mouseovers, 0, "The sidebar never got under the cursor");
    ok(!sidebar.hasAttribute("zen-has-hover"), "The sidebar stays hidden");
  } finally {
    root.removeAttribute("inDOMFullscreen");
    sidebar.removeEventListener("mouseover", onMouseOver);
    moveMouse(middle, y);
  }
}

add_setup(async function () {
  await SimpleTest.promiseFocus(window);
  // The sidebar is always shown while the empty tab is selected.
  const tab = await BrowserTestUtils.openNewForegroundTab(
    gBrowser,
    "https://example.com/"
  );
  const layoutUpdated = BrowserTestUtils.waitForEvent(
    window,
    "ZenCompactMode:LayoutUpdate"
  );
  gZenCompactModeManager.preference = true;
  await layoutUpdated;
  registerCleanupFunction(() => {
    gZenCompactModeManager.preference = false;
    BrowserTestUtils.removeTab(tab);
  });
});

add_task(async function test_sidebar_stays_hidden_after_fullscreen() {
  await testLeavingFullscreen();
});

add_task(async function test_right_sidebar_stays_hidden_after_fullscreen() {
  await SpecialPowers.pushPrefEnv({
    set: [["zen.tabs.vertical.right-side", true]],
  });
  await TestUtils.waitForCondition(
    () => gNavToolbox.hasAttribute("zen-right-side"),
    "The sidebar is on the right"
  );
  await testLeavingFullscreen();
  await SpecialPowers.popPrefEnv();
});
