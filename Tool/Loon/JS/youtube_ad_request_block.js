/* YouTube iOS promoted-video ad player request blocker / 1.0.2
 * Only aborts the exact ad-player request signature observed in HAR 299.
 * Does not block normal player requests or googlevideo media hosts.
 */
(function () {
  "use strict";
  try {
    var req = typeof $request === "undefined" ? null : $request;
    if (!req || req.method !== "POST" ||
        !/^https:\/\/youtubei\.googleapis\.com\/youtubei\/v1\/player(?:\?|$)/i.test(req.url || "")) {
      return $done({});
    }
    var body = req.body;
    if (!(body instanceof Uint8Array) || body.length === 0 || body.length > 2097152) {
      return $done({});
    }
    function hasAscii(needle) {
      for (var i = 0; i <= body.length - needle.length; i++) {
        var matched = true;
        for (var j = 0; j < needle.length; j++) {
          if (body[i + j] !== needle.charCodeAt(j)) { matched = false; break; }
        }
        if (matched) return true;
      }
      return false;
    }
    // HAR 299: the ad-player request contains BOTH markers in its binary Protobuf payload.
    // Requiring both avoids aborting ordinary video player requests.
    if (hasAscii("promotedVideo") && hasAscii("output=xml_vast2")) {
      console.log("[广告过滤器 1.0.2] 命中 HAR 299 的 promotedVideo / xml_vast2 广告播放器请求，已中止");
      return $done();
    }
  } catch (error) {
    console.log("[广告过滤器 1.0.2] 请求解析异常，放行原请求");
  }
  $done({});
})();
