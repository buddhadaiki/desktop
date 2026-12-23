/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

ChromeUtils.defineESModuleGetters(this, {
  UrlbarTestUtils: "resource://testing-common/UrlbarTestUtils.sys.mjs",
});

const PAGE_URL = "https://example.com/";
const OTHER_URL = "https://example.org/";
const SLOW_URL = `${getRootDirectory(gTestPath).replace(
  "chrome://mochitests/content",
  "https://example.com"
)}slow_redirect.sjs`;
const TYPED_VALUE = "typed in the first tab";

async function typeIntoUrlbar(value) {
  await UrlbarTestUtils.promiseAutocompleteResultPopup({
    window,
    value,
    fireInputEvent: true,
  });
}

async function openNewTabUrlbar() {
  await UrlbarTestUtils.promisePopupOpen(window, () => {
    ok(
      gZenUIManager.handleNewTab(false, false, "tab", true),
      "The urlbar session should have opened"
    );
  });
}

async function closeNewTabUrlbar(callback) {
  const closed = BrowserTestUtils.waitForEvent(window, "ZenURLBarClosed");
  const result = await callback();
  await closed;
  await TestUtils.waitForCondition(
    () => !gURLBar.hasAttribute("zen-newtab") && !gURLBar.view.isOpen,
    "Waiting for the urlbar session to close"
  );
  return result;
}

function assertTypedValue(tab, expected) {
  is(gBrowser.selectedTab, tab, "The expected tab is selected");
  is(tab.linkedBrowser.userTypedValue, expected, "The tab's typed value");
  if (expected) {
    is(gURLBar.value, expected, "The typed value is shown");
  } else {
    is(
      gURLBar.untrimmedValue,
      tab.linkedBrowser.currentURI.spec,
      "The page URL is shown"
    );
  }
}

async function withTabs(callback) {
  await SimpleTest.promiseFocus(window);
  await BrowserTestUtils.withNewTab(OTHER_URL, async otherBrowser => {
    await BrowserTestUtils.withNewTab(PAGE_URL, async browser => {
      await callback(
        gBrowser.getTabForBrowser(browser),
        gBrowser.getTabForBrowser(otherBrowser)
      );
      gBrowser.userTypedValue = null;
    });
  });
}

add_task(async function test_typed_value_survives_opening_a_page() {
  await withTabs(async tab => {
    await typeIntoUrlbar(TYPED_VALUE);
    await openNewTabUrlbar();
    await typeIntoUrlbar(OTHER_URL);
    const newTab = await closeNewTabUrlbar(() => {
      const opened = BrowserTestUtils.waitForNewTab(gBrowser, OTHER_URL);
      EventUtils.synthesizeKey("KEY_Enter");
      return opened;
    });
    await BrowserTestUtils.switchTab(gBrowser, tab);
    assertTypedValue(tab, TYPED_VALUE);
    BrowserTestUtils.removeTab(newTab);
  });
});

add_task(async function test_typed_value_survives_switching_tabs() {
  await withTabs(async (tab, otherTab) => {
    await typeIntoUrlbar(TYPED_VALUE);
    await openNewTabUrlbar();
    await typeIntoUrlbar("typed in the new tab");
    await closeNewTabUrlbar(() =>
      BrowserTestUtils.switchTab(gBrowser, otherTab)
    );
    assertTypedValue(otherTab, null);
    await BrowserTestUtils.switchTab(gBrowser, tab);
    assertTypedValue(tab, TYPED_VALUE);
  });
});

add_task(async function test_typed_value_survives_closing_the_urlbar() {
  await withTabs(async tab => {
    await typeIntoUrlbar(TYPED_VALUE);
    await openNewTabUrlbar();
    await closeNewTabUrlbar(() => gURLBar._zenHandleUrlbarClose());
    assertTypedValue(tab, TYPED_VALUE);
  });
});

add_task(async function test_new_tab_text_does_not_leak() {
  await withTabs(async (tab, otherTab) => {
    await openNewTabUrlbar();
    await typeIntoUrlbar("typed in the new tab");
    await closeNewTabUrlbar(() =>
      BrowserTestUtils.switchTab(gBrowser, otherTab)
    );
    await BrowserTestUtils.switchTab(gBrowser, tab);
    assertTypedValue(tab, null);
  });
});

add_task(async function test_address_being_loaded_is_not_kept() {
  await withTabs(async tab => {
    const loaded = BrowserTestUtils.browserLoaded(
      tab.linkedBrowser,
      false,
      `${SLOW_URL}?final`
    );
    await typeIntoUrlbar(SLOW_URL);
    EventUtils.synthesizeKey("KEY_Enter");
    await TestUtils.waitForCondition(
      () => tab.linkedBrowser.didStartLoadSinceLastUserTyping(),
      "Waiting for the slow page to start loading"
    );
    await openNewTabUrlbar();
    await loaded;
    await closeNewTabUrlbar(() => gURLBar._zenHandleUrlbarClose());
    assertTypedValue(tab, null);
  });
});
