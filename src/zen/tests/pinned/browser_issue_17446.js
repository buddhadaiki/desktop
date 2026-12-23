/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

const { TabStateFlusher } = ChromeUtils.importESModule(
  "moz-src:///browser/components/sessionstore/TabStateFlusher.sys.mjs"
);

const URLS = ["a", "b", "c"].map(name => `https://example.com/?${name}`);

async function openPinnedTabs() {
  const tabs = [];
  for (const url of URLS) {
    const tab = await BrowserTestUtils.openNewForegroundTab(gBrowser, url);
    gBrowser.pinTab(tab);
    tabs.push(tab);
  }
  return tabs;
}

async function closeTab(tab) {
  await TabStateFlusher.flush(tab.linkedBrowser);
  const sessionUpdated = BrowserTestUtils.waitForSessionStoreUpdate(tab);
  BrowserTestUtils.removeTab(tab);
  await sessionUpdated;
}

async function reopenTab() {
  const restored = BrowserTestUtils.waitForEvent(
    gBrowser.tabContainer,
    "SSTabRestored"
  );
  SessionWindowUI.restoreLastClosedTabOrWindowOrSession(window);
  await restored;
  return gBrowser.selectedTab;
}

function assertInPinnedSection(tab) {
  const container = gZenWorkspaces.pinnedTabsContainer;
  const separator = container.querySelector(".pinned-tabs-container-separator");
  ok(tab.pinned, "The tab is pinned");
  ok(container.contains(tab), "The tab is in the pinned section");
  ok(
    tab.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING,
    "The tab is above the separator"
  );
}

function removeTabs(tabs) {
  for (const tab of tabs) {
    BrowserTestUtils.removeTab(tab);
  }
}

add_task(async function test_Reopen_Keeps_Position() {
  const tabs = await openPinnedTabs();
  for (let i = 0; i < tabs.length; i++) {
    await closeTab(tabs[i]);
    tabs[i] = await reopenTab();
    assertInPinnedSection(tabs[i]);
    Assert.deepEqual(
      gBrowser.tabs.filter(tab => tabs.includes(tab)),
      tabs,
      `Tab ${i} returned to its original position`
    );
  }
  removeTabs(tabs);
});

add_task(async function test_Reopen_After_Closing_All_Pinned() {
  const tabs = await openPinnedTabs();
  for (const tab of tabs) {
    await closeTab(tab);
  }
  for (let i = tabs.length - 1; i >= 0; i--) {
    tabs[i] = await reopenTab();
    assertInPinnedSection(tabs[i]);
  }
  Assert.deepEqual(
    gBrowser.tabs.filter(tab => tabs.includes(tab)),
    tabs,
    "The tabs are back in their original order"
  );
  removeTabs(tabs);
});

add_task(async function test_Add_Pinned_Without_Position() {
  const tabs = [];
  for (let i = 0; i < 2; i++) {
    const tab = gBrowser.addTrustedTab("about:blank", { pinned: true });
    tabs.push(tab);
    assertInPinnedSection(tab);
  }
  Assert.deepEqual(
    gBrowser.tabs.filter(tab => tabs.includes(tab)),
    tabs,
    "Tabs without a position are added at the end of the section"
  );
  removeTabs(tabs);
});

add_task(async function test_Reopen_In_Folder() {
  const tabs = await openPinnedTabs();
  const folder = await gZenFolders.createFolder(tabs.slice(0, 2), {
    renameFolder: false,
  });
  await closeTab(tabs[0]);
  tabs[0] = await reopenTab();
  assertInPinnedSection(tabs[0]);
  is(tabs[0].group, folder, "The tab is back in its folder");
  Assert.deepEqual(
    folder.tabs.filter(tab => tabs.includes(tab)),
    tabs.slice(0, 2),
    "The tab is back at its position in the folder"
  );
  await folder.delete();
  BrowserTestUtils.removeTab(tabs[2]);
});
