/*
 * 广告过滤器（闲鱼开屏与启动弹层） / Loon HTTP Response Script
 * Version: 1.0.0 (2026-12-14)
 *
 * 依据 HAR 322（闲鱼 iOS 7.29.50）拦截明文 HTTP AMDC 后，在响应层净化已知闲鱼启动广告接口：
 * - mtop.taobao.idlecommerce.splash(.async).ads：保留 MTOP 包壳与 data.requestId，
 *   清空 adMap / cacheAdInfo / realTimeAd，避免直接拒绝触发客户端回退本地缓存素材。
 * - mtop.idle.idleadv.scene.restore：将 data.trackParams.stageMatch 置为 false/"false"。
 * - mtop.taobao.idle.home.welcome：清空欢迎弹窗 data 对象，保留顶层 MTOP 包壳。
 * 不触碰首页商品流、搜索、消息、交易、登录与普通配置接口。
 * 本脚本无需联网、Cookie、持久化存储或定时任务。
 */
(function () {
  "use strict";
  var TAG = "[广告过滤器-闲鱼 1.0.0]";
  var result = {};

  function isObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  try {
    var url = typeof $request !== "undefined" && $request ? String($request.url || "") : "";
    var hasResponse = typeof $response !== "undefined" && $response;
    var status = hasResponse ? Number($response.status) : 0;
    var body = hasResponse ? $response.body : null;
    var okBody = status >= 200 && status < 300 && typeof body === "string" && body.length > 0;
    if (!okBody) return $done(result);

    if (/^https?:\/\/(?:g-)?acs\.m\.goofish\.com\/gw\/mtop\.taobao\.idlecommerce\.splash(?:\.async)?\.ads(?:\/|\?|$)/i.test(url)) {
      var splash = JSON.parse(body);
      if (isObject(splash) && isObject(splash.data)) {
        var data = splash.data;
        var changed = false;
        if (isObject(data.adMap) && Object.keys(data.adMap).length > 0) {
          data.adMap = {};
          changed = true;
        }
        if (hasOwn(data, "cacheAdInfo") && data.cacheAdInfo !== null) {
          data.cacheAdInfo = null;
          changed = true;
        }
        if (hasOwn(data, "realTimeAd") && data.realTimeAd !== null) {
          data.realTimeAd = null;
          changed = true;
        }
        ["adList", "ads", "splashAds"].forEach(function (key) {
          if (Array.isArray(data[key]) && data[key].length > 0) {
            data[key] = [];
            changed = true;
          }
        });
        if (changed) {
          result = { body: JSON.stringify(splash) };
          console.log(TAG + " splash 清空开屏广告素材池");
        } else {
          console.log(TAG + " splash 命中，本次无开屏广告素材");
        }
      }
    } else if (/^https?:\/\/(?:g-)?acs\.m\.goofish\.com\/gw\/mtop\.idle\.idleadv\.scene\.restore(?:\/|\?|$)/i.test(url)) {
      var restore = JSON.parse(body);
      if (isObject(restore) && isObject(restore.data)) {
        var restoreChanged = false;
        if (isObject(restore.data.trackParams) && hasOwn(restore.data.trackParams, "stageMatch")) {
          var v = restore.data.trackParams.stageMatch;
          if (v === true) { restore.data.trackParams.stageMatch = false; restoreChanged = true; }
          else if (v === "true") { restore.data.trackParams.stageMatch = "false"; restoreChanged = true; }
        }
        if (hasOwn(restore.data, "stageMatch")) {
          var dv = restore.data.stageMatch;
          if (dv === true) { restore.data.stageMatch = false; restoreChanged = true; }
          else if (dv === "true") { restore.data.stageMatch = "false"; restoreChanged = true; }
        }
        if (restoreChanged) {
          result = { body: JSON.stringify(restore) };
          console.log(TAG + " scene.restore 关闭启动恢复弹层");
        } else {
          console.log(TAG + " scene.restore 命中，无需修改");
        }
      }
    } else if (/^https?:\/\/(?:g-)?acs\.m\.goofish\.com\/gw\/mtop\.taobao\.idle\.home\.welcome(?:\/|\?|$)/i.test(url)) {
      var welcome = JSON.parse(body);
      if (isObject(welcome) && isObject(welcome.data) && Object.keys(welcome.data).length > 0) {
        welcome.data = {};
        result = { body: JSON.stringify(welcome) };
        console.log(TAG + " home.welcome 清空欢迎广告弹窗数据");
      }
    }
  } catch (error) {
    result = {};
    console.log(TAG + " 响应格式不符合预期，保留原始响应");
  }
  $done(result);
})();
