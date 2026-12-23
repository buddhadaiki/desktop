/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

let timer;

function handleRequest(request, response) {
  if (request.queryString === "final") {
    response.setHeader("Content-Type", "text/html", false);
    response.write("<title>final</title>");
    return;
  }
  response.processAsync();
  timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
  timer.initWithCallback(
    () => {
      response.setStatusLine(request.httpVersion, 302, "Found");
      response.setHeader("Location", "slow_redirect.sjs?final", false);
      response.finish();
    },
    2000,
    Ci.nsITimer.TYPE_ONE_SHOT
  );
}
