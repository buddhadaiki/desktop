/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

const { TabStateFlusher } = ChromeUtils.importESModule(
  "moz-src:///browser/components/sessionstore/TabStateFlusher.sys.mjs"
);

const { gZenSpaceRoutingManager } = ChromeUtils.importESModule(
  "resource:///modules/zen/spacerouting/ZenSpaceRoutingManager.sys.mjs"
);

const TEST_URL = "https://example.com/";
const LINK_URL = "https://example.com/?external";
const UNSYNCED_LINK_PREF = "zen.window-sync.open-link-in-new-unsynced-window";

async function openExternalLinkInNewWindow() {
  const opened = BrowserTestUtils.waitForNewWindow();
  window.browserDOMWindow.openURI(
    Services.io.newURI(LINK_URL),
    null,
    Ci.nsIBrowserDOMWindow.OPEN_NEWWINDOW,
    Ci.nsIBrowserDOMWindow.OPEN_EXTERNAL,
    Services.scriptSecurityManager.createNullPrincipal({})
  );
  const win = await opened;
  await win.gZenWorkspaces.promiseInitialized;
  await TestUtils.waitForCondition(
    () =>
      win.gBrowser.tabs.some(
        tab => tab.linkedBrowser.currentURI.spec === LINK_URL
      ),
    "The link is loaded in the new window"
  );
  return win;
}

async function withExistingTab(action) {
  await gZenWorkspaces.promiseInitialized;
  const tab = gBrowser.addTrustedTab(TEST_URL, { inBackground: true });
  await BrowserTestUtils.browserLoaded(tab.linkedBrowser);
  // Only tabs with a saved state are copied into new windows.
  await TabStateFlusher.flush(tab.linkedBrowser);
  await TestUtils.waitForCondition(() => tab.id, "The tab has a sync id");
  await action(tab);
  BrowserTestUtils.removeTab(tab);
}

add_task(async function test_External_Link_Opens_In_Unsynced_Window() {
  await SpecialPowers.pushPrefEnv({ set: [[UNSYNCED_LINK_PREF, true]] });
  await withExistingTab(async tab => {
    const win = await openExternalLinkInNewWindow();
    ok(
      win.document.documentElement.hasAttribute("zen-unsynced-window"),
      "The new window is not synced"
    );
    ok(!win.gZenWindowSync, "Window sync is not set up in the new window");
    ok(
      !gZenWindowSync.getItemFromWindow(win, tab.id),
      "The existing tab is not copied into the new window"
    );
    const tabs = win.gBrowser.tabs.filter(
      t => !t.hasAttribute("zen-empty-tab")
    );
    is(tabs.length, 1, "The new window only has the link");
    await BrowserTestUtils.closeWindow(win);
  });
  await SpecialPowers.popPrefEnv();
});

add_task(async function test_External_Link_Follows_The_Pref() {
  await SpecialPowers.pushPrefEnv({ set: [[UNSYNCED_LINK_PREF, false]] });
  await withExistingTab(async tab => {
    const win = await openExternalLinkInNewWindow();
    ok(
      !win.document.documentElement.hasAttribute("zen-unsynced-window"),
      "The new window is synced"
    );
    await TestUtils.waitForCondition(
      () => gZenWindowSync.getItemFromWindow(win, tab.id),
      "The existing tab is mirrored into the new window"
    );
    await BrowserTestUtils.closeWindow(win);
  });
  await SpecialPowers.popPrefEnv();
});

add_task(async function test_Routed_External_Link_Opens_In_Its_Space() {
  await SpecialPowers.pushPrefEnv({ set: [[UNSYNCED_LINK_PREF, true]] });
  await gZenWorkspaces.promiseInitialized;
  const originalSpace = gZenWorkspaces.getActiveWorkspace();
  const targetSpace = await gZenWorkspaces.createAndSaveWorkspace("gh-17170");
  await gZenWorkspaces.changeWorkspace(originalSpace);

  const route = gZenSpaceRoutingManager.createNewRoute();
  route.reference = LINK_URL;
  route.matchType = "contains";
  route.openIn = targetSpace.uuid;
  gZenSpaceRoutingManager.updateRoute(route);

  const win = await openExternalLinkInNewWindow();
  ok(
    !win.document.documentElement.hasAttribute("zen-unsynced-window"),
    "The new window is synced, so that it has the target space"
  );
  await TestUtils.waitForCondition(
    () =>
      win.gBrowser.tabs
        .find(tab => tab.linkedBrowser.currentURI.spec === LINK_URL)
        ?.getAttribute("zen-workspace-id") === targetSpace.uuid,
    "The link is moved to the target space"
  );
  await BrowserTestUtils.closeWindow(win);

  gZenSpaceRoutingManager.removeRoute(route.id);
  await gZenWorkspaces.removeWorkspace(targetSpace.uuid);
  await SpecialPowers.popPrefEnv();
});
