/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

/**
 * Runs an action on a glance twice: once while it is still opening, where it
 * has to be ignored, and once after it opened, where it has to work.
 *
 * @param {Function} action - Expands or splits the current glance.
 * @param {Function} [check] - Extra checks to run after the second action.
 */
async function runWhileAndAfterOpening(action, check = () => {}) {
  const parentTab = await BrowserTestUtils.openNewForegroundTab(
    gBrowser,
    "https://example.com/"
  );
  const parentContainer = parentTab.linkedBrowser.closest(
    ".browserSidebarContainer"
  );

  const opened = gZenGlanceManager.openGlance({
    url: "https://example.com",
    clientX: 0,
    clientY: 0,
    width: 0,
    height: 0,
    triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
  });
  ok(gZenGlanceManager.animatingOpen, "The glance is still opening");
  await action();

  const glanceTab = await opened;
  ok(
    glanceTab.hasAttribute("zen-glance-tab"),
    "The tab should still be a glance after acting on it while opening"
  );
  ok(!gZenGlanceManager.animatingOpen, "The glance finished opening");

  await action();
  ok(
    !glanceTab.hasAttribute("zen-glance-tab"),
    "The tab should no longer be a glance after acting on it once opened"
  );
  Assert.equal(
    parentContainer.style.opacity,
    "",
    "The parent page should not stay dimmed"
  );
  Assert.equal(
    parentContainer.style.transform,
    "",
    "The parent page should not stay scaled down"
  );
  check(parentTab, glanceTab);

  BrowserTestUtils.removeTab(glanceTab);
  BrowserTestUtils.removeTab(parentTab);
}

add_task(async function test_Glance_Expand_While_Opening() {
  await runWhileAndAfterOpening(() => gZenGlanceManager.fullyOpenGlance());
});

add_task(async function test_Glance_Split_While_Opening() {
  await runWhileAndAfterOpening(
    () => gZenGlanceManager.splitGlance(),
    (parentTab, glanceTab) => {
      ok(parentTab.splitView, "The parent tab should be in a split view");
      Assert.equal(
        parentTab.group,
        glanceTab.group,
        "Both tabs should be in the same split group"
      );
    }
  );
});

add_task(async function test_Glance_Expand_After_Leaving_While_Opening() {
  const otherTab = gBrowser.selectedTab;
  const parentTab = await BrowserTestUtils.openNewForegroundTab(
    gBrowser,
    "https://example.com/"
  );

  // With a size, a preview of the element is captured before animating.
  const opened = gZenGlanceManager.openGlance({
    url: "https://example.com",
    clientX: 10,
    clientY: 10,
    width: 10,
    height: 10,
    triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
  });
  const glanceTab = gBrowser.selectedTab;
  ok(glanceTab.hasAttribute("zen-glance-tab"), "The glance tab is selected");
  gBrowser.selectedTab = otherTab;
  await opened;
  ok(
    !gZenGlanceManager.animatingOpen,
    "The glance should not be left opening after switching to another tab"
  );

  gBrowser.selectedTab = parentTab;
  await gZenGlanceManager.fullyOpenGlance();
  ok(
    !glanceTab.hasAttribute("zen-glance-tab"),
    "The glance can still be expanded after coming back to it"
  );
  Assert.equal(
    glanceTab.linkedBrowser.closest(".browserStack").style.opacity,
    "",
    "The expanded page should be visible"
  );

  BrowserTestUtils.removeTab(glanceTab);
  BrowserTestUtils.removeTab(parentTab);
});
