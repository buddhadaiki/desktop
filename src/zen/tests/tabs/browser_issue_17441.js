/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

const { ContextualIdentityService } = ChromeUtils.importESModule(
  "moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs"
);

const LINK_PAGE = "data:text/html,<a href='https://example.com/'>link</a>";
const UNKNOWN_CONTAINER_ID = 987;

async function withLinkContextMenu(userContextId, action) {
  const tab = await addTab(LINK_PAGE, { userContextId });
  await BrowserTestUtils.switchTab(gBrowser, tab);

  const menu = document.getElementById("contentAreaContextMenu");
  const shown = BrowserTestUtils.waitForPopupEvent(menu, "shown");
  await BrowserTestUtils.synthesizeMouseAtCenter(
    "a",
    { type: "contextmenu", button: 2 },
    tab.linkedBrowser
  );
  await shown;

  await action(document.getElementById("context-openlinkincontainertab"));

  await closeContextMenu(menu);
  BrowserTestUtils.removeTab(tab);
}

add_task(async function test_Link_Item_Without_Container_Name() {
  is(
    ContextualIdentityService.getUserContextLabel(UNKNOWN_CONTAINER_ID),
    "",
    "The container does not exist"
  );
  const newTabItem = document.getElementById("context-openlinkintab");

  await withLinkContextMenu(UNKNOWN_CONTAINER_ID, async item => {
    ok(!item.hidden, "The container item is shown");
    await TestUtils.waitForCondition(
      () => item.label && item.label === newTabItem.label,
      "The item reads like the one of a tab without a container"
    );
    is(
      item.getAttribute("data-usercontextid"),
      String(UNKNOWN_CONTAINER_ID),
      "The link still opens in the same container"
    );
  });
});

add_task(async function test_Link_Item_With_Container_Name() {
  const name = "Named";
  const { userContextId } = ContextualIdentityService.create(
    name,
    "fingerprint",
    "blue"
  );
  registerCleanupFunction(() =>
    ContextualIdentityService.remove(userContextId)
  );

  await withLinkContextMenu(userContextId, async item => {
    ok(!item.hidden, "The container item is shown");
    await TestUtils.waitForCondition(
      () => item.label.includes(name),
      "The item shows the name of the container"
    );
  });
});
