# 广告过滤器（Loon / YouTube & 闲鱼）

订阅：[AdFilter.plugin](https://raw.githubusercontent.com/Gjf-fff/RejectAD/main/Tool/Loon/Plugin/AdFilter.plugin)

## 当前版本

| 组件 | 版本 | 更新日期 | 说明 |
| --- | --- | --- | --- |
| 插件 `AdFilter.plugin` | **v2026.12.15** | 2026-12-15 | 订阅入口；插件描述行同步标注当前版本 |
| YouTube 脚本 `youtube_ad_filter.js` | **1.0.6** | 2026-12-15 | HAR 328：补充 `456430508 → 45 → 7 → 8 → 1` 应用安装广告徽标路径 |
| YouTube 请求脚本 `youtube_ad_request_block.js` | 1.0.2 | 2026-12-04 | HAR 299 promotedVideo/xml_vast2 窄签名，未变更 |
| 闲鱼脚本 `xianyu_ad_filter.js` | 1.0.0 | 2026-12-14 | HAR 322 开屏/启动弹层响应净化，未变更 |

> 在 Loon 插件页更新订阅后，`#!desc` 行会显示“当前版本 v2026.12.15”，脚本 URL 带 `?v=1.0.6`/`?v=1.0.0` 即为最新。更新后彻底退出目标 App（YouTube / 闲鱼）再打开。

在 Loon 添加并启用插件，开启脚本、复写和 MitM，安装并信任 MitM 证书。协议/逻辑规则需要 Loon 3.1.7+。名称为“广告过滤器”，独立于现有 JM 与知乎插件。

## 处理范围

- **YouTube**：以二进制模式处理 `youtubei.googleapis.com/youtubei/v1/browse|next|player|get_watch` 的成功 Protobuf 响应。
- `player` 只移除已知的顶层 `adPlacements`（7）和 `adSlots`（68）。播放状态、视频流、字幕及未知字段保留。
- `get_watch` 按实证封装结构展开顶层 `1 → 2`（内嵌 `player`）和 `1 → 3`（内嵌 `next`），复用同一套过滤逻辑，其余封装字段与未知字段保持原字节。
- 首页和下一页推荐只在已知列表容器中，根据明确的广告元数据字段路径或 `inline_injection_entrypoint_layout.eml` 渲染类型移除广告卡片。保留普通视频、Shorts、未知渲染器及根字段 777 模板。
- 精确处理抓包中的 `tpc.googlesyndication.com/simgad/` 广告图和 `www.youtube.com/pagead/adview` 展示通知。展示通知拦截不等于移除广告视频。
- 精确拒绝 HAR 302 确认的 `www.google.com/ads/on-device/clicks|conversions` 端上广告点击/转化上报；为此 MitM 增加 `www.google.com`，不封锁该主机的其他路径。
- 仅拒绝核心 API 主机的 QUIC，促使支持回退的连接改用 TCP。没有封锁 Google 视频 CDN、登录、账户、搜索建议或全部统计接口。
- **闲鱼（HAR 322 新增）**：阻断闲鱼明文 HTTP AMDC 调度（仅限定闲鱼 UA 与 `appkey=12431167`）及 `goofish.com` QUIC，拦截阿里妈妈纯视频广告 CDN 与 TanX `/spf3` 开屏投放路径，并在响应层清空 `splash(.async).ads` 开屏素材池、`idleadv.scene.restore` 启动恢复弹层和 `idle.home.welcome` 欢迎广告弹窗；保留首页商品流、搜索、消息、交易与正常商品图片 CDN。

脚本在 Loon 本机处理，没有联网、账号转发、Cookie 读取或持久化存储。出现不支持的数据类型、解析异常、结构越界或超过 8 MiB 的响应时使用原始响应。过滤只重建发生变化的父消息长度；其余字段保留原字节，不重新编码未知字段。

## 与已有 YouTube 插件一起使用

同一响应的改写可能互相冲突。HAR 238 出现 `init-stream.maasea.workers.dev` 请求；这说明抓包环境中还有其他播放处理链，不能把本次全部行为归于本插件。安装本插件时，请停用其他匹配 YouTube `browse/next/player` 的响应脚本，再单独测试；原 JM 和知乎插件可以继续使用。

本插件不包含字幕翻译、后台播放、画中画或第三方播放代理。它不解密或重建加密的 Onesie/SABR 流，不保证覆盖服务器插入广告、所有 Shorts 广告或未来协议变更。

## HAR 244：补充新版赞助商卡片字段（2026-10-23 / 1.0.1）

本次抓包共 40 条请求，包含 4 份 browse 和 1 份 player 响应。其中 3 份 browse 各有 1 张明确标为“赞助商广告”的卡片，旧版 1.0.0 在这 3 份响应中均未识别到广告。

新路径位于原有卡片内容前缀之后：`461080918 → 55 → 7 → 8 → 1`、`491441836 → 19 → 8 → 8 → 1`。只在这些明确的徽标位置匹配完整 UTF-8 广告标识（简/繁中文“赞助商广告”“广告”、英文 Sponsored/Ad/Ads），再移除所在卡片。不会按正文中出现“广告”、整类图片布局或所有未知字段删除内容。

回放实际移除 3 张广告卡片；其他 37 条响应保留。独立解析器生成预期结果并逐字节比对，确认其余卡片、未知字段、分页相关数据及根字段 777 模板保留。播放器响应和 2 次 Google 视频 CDN 初始化连接保留。旧 HAR 238、原有播放器/推荐卡片构造用例、异常数据回退、普通内容及未知渲染器、重复执行检查通过。结果见 [AdFilter_verification_244.json](AdFilter_verification_244.json)。

本次更新脚本及下载参数至 `1.0.1`，图标与订阅地址保留。抓包仍出现 `init-stream.maasea.workers.dev` 请求且返回 404，说明有其他播放处理链；这不能证明其为广告根因。测试本插件时，请停用其他匹配 YouTube browse/next/player 的响应脚本，更新插件后彻底退出 YouTube 再打开。离线验证证明这 3 张卡片可被移除，手机显示效果及其他广告类型仍需实际验证。本次 player 没有旧版可识别的 7/68 广告槽，不能据此承诺贴片广告效果。原始 HAR、请求令牌、签名 URL、观看记录和完整响应不上传仓库。

## HAR 238 的验证与限制

抓包共 93 条记录，其中 8 条命中响应脚本范围（6 条 browse、2 条 player）。这 8 条响应没有出现本插件能够明确识别的广告槽/卡片，因此都保留原字节；其余 85 条响应也不改写。两条请求命中广告图/展示通知规则；广告图原本已返回 404。

两份播放器响应已经没有 7/68 广告槽，不能据此声称成功移除了这次实际贴片。6 条正常 googlevideo 视频/初始化连接均不匹配拦截规则。另用构造的 Protobuf 消息验证播放器广告槽与推荐广告卡片删除，并逐字节检查视频字段、字幕、普通卡片、Shorts、根模板、未知字段和非规范 Varint 保留；还检查了重复执行、截断消息及主机、路径、状态、方法、类型边界。

结果：[AdFilter_verification_238.json](AdFilter_verification_238.json)。尚未在真实 iPhone 验证播放和广告消失效果。抓包中的账号、令牌、签名播放地址、观看数据、完整响应及原始 HAR 不上传仓库。

日志前缀为 `[广告过滤器 1.0.1]`。若仍有广告，请记录广告位置和对应脚本日志，再抓取广告出现前的 player/browse 响应。

## 文件和图标

- `Tool/Loon/Plugin/AdFilter.plugin`：插件。
- `Tool/Loon/JS/youtube_ad_filter.js`：YouTube 本机二进制过滤脚本。
- `Tool/Loon/JS/xianyu_ad_filter.js`：闲鱼开屏与启动弹层响应过滤脚本。
- `Tool/Loon/Icon/AdFilter.png`：512 × 512 插件图标，从本次生成的 1254 × 1254 原图制作应用尺寸版本。

图标使用内置图片生成工具生成，并采用用户最终选择的版本。提示词：白底方形图标，橙红至深红渐变禁止圆圈；斜杠从左下至右上，在字母处断开，断口保留短平面并用小圆角顺滑衔接；居中黑色圆润粗体大写“AD”，笔画在前版基础上减细约 1/8，保持字母大小和位置，无其他文字或装饰。配色与字形风格参考 [Qure Advertising](https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color/Advertising.png)，断开斜杠的构图按用户提供的参考和手绘调整。

## 结构参考

字段路径核对自 [app2smile/rules](https://github.com/app2smile/rules/blob/master/js/youtube.js)（MIT）及 [Maasea/sgmodule](https://github.com/Maasea/sgmodule/blob/master/Script/Youtube/youtube.response.js)（Apache-2.0）的公开消息定义。本仓库使用独立实现的字节保留解析器，不复制上游完整功能包或它们的远程请求流程。

Loon 官方文档：[二进制脚本 API](https://nsloon.app/docs/Script/script_api/)、[脚本旧版配置](https://nsloon.app/docs/Script/)、[协议规则](https://nsloon.app/docs/Rule/protocol_rule/)。

## HAR 298：补充 YouTube pagead 交互请求规则（2026-12-04）

本次 HAR 共 60 条请求。确认出现 1 条独立的 `GET www.youtube.com/pagead/adview`（HTTP 200）；该展示通知路径已由插件原有规则 `pagead/adview` 精确拦截。本次在 1 份 `youtubei/v1/browse` Protobuf 响应中还发现 `www.youtube.com/pagead/interaction/` URL，事件标签为 `youtube_click_duration_end`。因此新增对 `/pagead/interaction/` 的精确路径拦截，作为广告交互遥测过滤；不扩展为封锁整个 `/pagead/` 路径。

本次两份 player 响应的顶层均未出现脚本针对的广告槽字段 7/68；没有证据表明这份 HAR 中的播放器贴片广告已由响应脚本识别并移除。browse 响应中的 Protobuf 字段为二进制数据，本次未据此新增未经确认的卡片字段规则。没有将 `googlevideo.com/videoplayback`、字幕、登录、账户、搜索或普通统计接口加入拦截。

结论：HAR 298 新增的明确规则只有 `www.youtube.com/pagead/interaction/`；原有 `pagead/adview` 规则已覆盖抓包中的独立展示通知。交互请求拦截主要减少广告交互遥测，不应误认为可以单独消除贴片广告。若实际仍看到广告，需要在广告出现时重新抓取对应的 player/browse 响应，再定位具体广告槽或卡片结构。原始 HAR、签名 URL、账号令牌及完整响应不上传仓库。


## HAR 299：针对 iOS promotedVideo 广告播放器请求（2026-12-04 / 1.0.2）

本次 HAR 共 33 条请求。唯一的 `youtubei/v1/player` 请求体为二进制 Protobuf；对请求体 Base64 解码后，确认同一请求中同时出现 `promotedVideo` 和 `output=xml_vast2`。对应响应中还出现广告专用追踪参数 `is_ad=1`、`adformat=15_8`、`ptracking` 的 `pltype=adnohost`，以及广告创意标题“`Hermès | Winter spins a tale`”、品牌和描述。这些字段共同证明该 player 请求用于下发实际广告视频，而不只是普通展示遥测。

新增 `Tool/Loon/JS/youtube_ad_request_block.js`：在请求阶段检查 `youtubei/v1/player` 的二进制请求体，只有同时命中 `promotedVideo` 与 `output=xml_vast2` 两个 HAR 实证标记才调用 `$done()` 中止请求；普通 player 请求、browse/next、视频 CDN、字幕、登录及账户请求均不在此拦截条件内。插件增加对应 `http-request` 规则，使用 `requires-body=true,binary-body-mode=true`。

这是针对本次抓包签名的窄范围实验规则，不代表已在真实设备验证所有广告均消失。若 YouTube 后续更换广告请求结构，规则可能需要更新；如果客户端中止请求后出现播放器错误或无法继续播放，请先关闭该请求脚本并回传新的 HAR。原始 HAR、广告签名 URL、账号令牌和完整响应不上传仓库。


## HAR 302：Google 端上广告点击/转化上报（2026-12-05）

本次 HAR 共 31 条请求（Loon 导出，iOS YouTube 21.47.6）。确认 2 条 `www.google.com/ads/on-device/` 请求：`clicks?api_version=3&oda_eid=0.0.0`（HTTP 200，响应约 53 KB）与 `conversions?api_version=3&oda_eid=0.0.0`（HTTP 200，响应约 5 KB），User-Agent 为 `YouTube/21.47.6 CFNetwork`，属于 Google Mobile Ads SDK 的端上广告点击与转化上报。新增精确路径复写 `^https?:\/\/www\.google\.com\/ads\/on-device\/(?:clicks|conversions)(?:\?|$)` 拒绝这两条请求，并在 MitM 中增加 `www.google.com`；不封锁该主机的其他路径。

同一份 HAR 中还观察到 3 条 `youtubei.googleapis.com/youtubei/v1/att/get`（响应约 21 KB 的客户端配置 Protobuf）。该接口返回登录状态、客户端版本与实验参数等配置，直接拒绝可能影响客户端状态，本次不加入拦截，仅记录为后续观察对象。

3 条 `init-stream.maasea.workers.dev` 请求仍全部返回 404，与 HAR 238、HAR 244 的记录一致，说明抓包环境存在其他播放处理链；本次未将其作为广告根因，也未在插件中引用该 Worker。

1 份 browse 响应中虽出现 “Ads” 字样，但未能定位到明确的新广告卡片字段路径，按既有原则不新增未经验证的卡片规则。`log_event` 与普通统计接口维持不拦截。

离线验证：新规则在 31 条请求中精确命中上述 2 条，对 browse、guide、log_event、att/get、oauth、通知、缩略图等正常请求零误命中；既有 `pagead/adview` 规则回归命中 1 条，`pagead/interaction` 与 `simgad` 命中 0 条。结果见 [AdFilter_verification_302.json](AdFilter_verification_302.json)。尚未在真实 iPhone 验证广告消失效果；原始 HAR、令牌与完整响应不上传仓库。


## HAR 303：确认仍有两段广告播放，但本次未捕获可安全拦截的广告下发请求（2026-12-06）

本次 HAR 共 104 条请求。第 84 条 `s.youtube.com/api/stats/qoe` 的表单数据解码后包含 `ad_playback`：
`0.552:R9rf38Q2P-XgVpNA:15_2_1:1` 和 `114.859:UTKCsSvy3P5cwV0c:15_2_1:2`。第 86、87 条 QoE 请求分别带有 `adformat=15_2_1`，广告视频 docid 分别为 `iLlPzUAB6s0`、`X1sSIT38DW4`。这确认播放会话中存在广告播放记录；QoE/统计请求本身只是播放遥测，不是广告媒体下发接口，拦截它不会阻止广告播放。

本次捕获到 5 条 `youtubei/v1/player` 请求（视频 ID：`l8qbvYZ-4z8`、`Y9ZSPKcW5CY`、`SAo0pFJeuzA`、`7CeIn-tKMDE`、`GyIoVCKjLTQ`）。它们的 Protobuf 请求体均包含 `output=xml_vast2`，但均未出现 `promotedVideo`；因此 `output=xml_vast2` 单独不能作为广告判据，而此前 1.0.2 请求脚本要求两个标记同时出现，在本次这些请求中不会命中。不能将判据放宽为只匹配 `output=xml_vast2`，否则会误拦正常视频的 Player 请求。

5 条 Player 响应的顶层 Protobuf 均未出现旧脚本处理的字段 7 或 68；其中只有 `GyIoVCKjLTQ` 响应额外包含字段 10，但解析其内容看到的是多语言字幕轨道 URL，不是广告字段。HAR 中还包含普通 `googlevideo.com/videoplayback` UMP 媒体流；没有从这些媒体流或对应请求中找到可将广告会话标识可靠映射到具体媒体请求的证据。

因此本次**不新增按 `adformat`、`ad_playback` 或 `output=xml_vast2` 拦截的规则**：前两者是事后统计，后者在正常 Player 请求中也存在。盲目封锁 `googlevideo.com`、全部 Player 请求或 QoE 接口会影响正常播放，却不能证明能阻止广告。当前 1.0.2 规则保留为 HAR 299 的窄签名尝试；本次 HAR 不支持扩展它的匹配条件。

下一轮请在广告实际出现的时刻抓包，并确保 Loon 没有排除 `googlevideo.com`、`youtubei.googleapis.com` 的请求/响应记录；需要保留广告开始前后的完整请求，尤其是与广告播放时间相邻的 Player、媒体初始化及 `videoplayback` 请求。只需分享新的 HAR，不要单独导出 Cookie、Authorization 或账号令牌。原始 HAR、签名媒体 URL、账号令牌和完整响应不上传仓库。


## HAR 310：补充 iOS 广告展示与追踪接口（2026-12-12）

本次 HAR 共 122 条请求。确认出现以下广告专用请求：
- `www.google.com.sg/pagead/1p-user-list/` 与跳转后的 `www.google.com/pagead/1p-user-list/`，参数包含 `el=adunit`、`ptype=f_adview` 或 `ptype=f_view`，属于广告受众/展示关联上报。
- `www.youtube.com/measurement/follow_on/` 与 `googleads.g.doubleclick.net/measurement/follow_on/`，参数包含 `label=followon_view`，属于后续展示/再营销测量。
- `ad.doubleclick.net/ddm/trackimp/`，属于广告 impression 追踪。
- `www.youtube.com/api/stats/ads`，参数包含广告位、广告格式与广告事件信息。

新增以上四组精确 URL 路径规则，覆盖抓包中出现的 `.com` / `.com.sg` Google 页面列表主机及两个 follow_on 主机；不封锁整个 Google、DoubleClick 或 YouTube 域名。原有 `pagead/adview`、`pagead/interaction` 规则继续保留。

**边界说明：** 本次 HAR 同时包含 `s.youtube.com/api/stats/qoe` 中的 `adformat=15_2_1`、`s.youtube.com/api/stats/atr` 中的 `is_ad=1`，这些是共享播放统计接口，属于广告播放的旁证/遥测，并不是广告媒体下发请求；本次不拦截这些共享接口。HAR 还包含 `googlevideo.com/videoplayback` 的 UMP 媒体流，但无法仅凭当前请求确定哪条媒体流对应广告，因此不按 Googlevideo 主机或 UMP 类型封锁，以免误伤正常视频。上述新增规则主要清理广告展示与追踪请求，**不能据此承诺贴片广告视频已被移除**。实际播放效果仍需在 iPhone 上更新插件后验证。

本次未发现 `init-stream.maasea.workers.dev` 请求；不把此前抓包中的 Worker 请求归因到本次 HAR，也不在插件中添加该 Worker。原始 HAR、签名播放 URL、账号令牌和完整响应不上传仓库。


## HAR 311：watch 页 71 秒贴片广告、adhost 播放追踪与广告槽定位（2026-12-12）

本次 HAR 共 49 条请求（Loon 导出，iOS YouTube 21.49.5，iPhone18,2 / iOS 27.0.1）。确认一次 detailpage 的 71 秒 AdSense-Viral 贴片广告（视频 ID `RMczAukLWbk`，`format=15_2_1`，`ad_id=746590486769`）实际播放：`api/stats/ads` 上报 `ad_sys=YT:AdSense-Viral`、`ad_len=71000`，watchtime 上报 `is_ad=1`、`len=71`，播放约 4 秒后退出。

新增规则：精确拦截带 `pltype=ad` 的 `www.youtube.com/ptracking` 广告播放追踪，普通播放追踪不受影响。HAR 310 已覆盖的 `api/stats/ads` 与 `ad.doubleclick.net/ddm/trackimp` 在本次抓包中再次出现，不重复添加；同时为既有规则补齐缺失的 MitM 主机 `www.google.com.sg`、`ad.doubleclick.net` 与 `googleads.g.doubleclick.net`，否则这些复写规则无法解密生效。

**广告槽位置与脚本修复（重要）**：广告视频 ID 与创意信息位于 `youtubei/v1/next` 响应顶层 field 14 → `62960614`：field 2/3 为 Google `aclk` 广告点击 URL 与创意 ID `6739554056`，field 9 为广告视频缩略图。该路径不在已列出的 player `adPlacements`(7)/`adSlots`(68) 或 browse/next 卡片路径 `461080918`/`491441836` 之内，因此 1.0.1 未移除该广告槽，本次 71 秒广告完整播放。脚本更新至 `1.0.2`：在 `next` 响应中移除顶层 field 14，且仅当其含 `https://www.google.com/aclk` 广告点击标记时生效，无标记的 field 14 保持原字节。离线回放确认：两份真实 next 响应各移除 1 个广告槽、其余顶层字段逐字节保留；构造的 player 7/68 用例仍正常移除；browse 与 att/get 响应不受影响。另有 14 组含 `docid=RMczAukLWbk&len=71&adformat=15_2_1` 的播放追踪 URL 模板，位于 field 15/37/42，属于广告遥测模板，本次不处理。

同一份 HAR 中还观察到 6 条带 `adcontext`/`adformat=15_2_1`/`is_ad=1` 的 `s.youtube.com/api/stats/qoe|watchtime|playback` 广告播放遥测。拦截需为 `s.youtube.com` 开启 MitM，本次按既有原则不封锁普通统计接口，仅记录为后续观察对象。4 条 `att/get` 维持观察不拦截。

既有规则回归：`pagead/interaction` 命中 1 条、`pagead/adview` 命中 3 条、`ads/on-device/conversions` 命中 1 条（HAR 302 规则在真实流量中生效）、`simgad` 0 条。离线验证：ptracking 规则在 49 条请求中精确命中 1 条，33 条正常请求零误命中。结果见 [AdFilter_verification_311.json](AdFilter_verification_311.json)。尚未在真实 iPhone 验证广告消失效果；原始 HAR、令牌与完整响应不上传仓库。


## HAR 312：v1.0.2 标记覆盖不全，脚本更新至 1.0.3（2026-12-12）

本次 HAR 共 100 条请求（iOS YouTube，22:16–22:17）。抓包中广告请求的响应体均为 0 字节（`pagead/interaction`、`pagead/adview`、`api/stats/ads`、`measurement/follow_on`、`pagead/1p-user-list`、`ads/on-device/conversions`），说明 HAR 298/302/310 的复写规则已在真实流量中生效。但两份 `next` 响应的顶层 field 14 广告槽仍然存在，其中 [16] 再次出现与 HAR 311 相同的广告视频 `RMczAukLWbk`，说明抓包时 Loon 侧的响应脚本尚未移除该广告槽（可能仍是 1.0.1 脚本，或未刷新订阅）。

用 v1.0.2 离线回放定位到覆盖缺口：[16] 的广告点击 URL 为 `https://www.google.com/aclk?...`，可被 1.0.2 标记命中并移除；[15] 的广告点击 URL 为 `https://www.googleadservices.com/pagead/aclk?...`，1.0.2 只匹配 `https://www.google.com/aclk` 前缀，该广告槽被漏过。脚本更新至 `1.0.3`：标记改为 `aclk?sa=`，同时覆盖 `www.google.com/aclk` 与 `googleadservices.com/pagead/aclk` 等变体；仍仅在 `next` 顶层 field 14 含该标记时移除，无标记保持原字节。

离线回归（v1.0.3）：HAR 311 与 HAR 312 共 4 份真实 `next` 响应各移除 1 个广告槽，其余顶层字段逐字节保留；两份 browse 响应与 att/get 不受影响；构造的 player 7/68 用例正常移除；两种广告点击 URL 变体均可移除，无标记的 field 14 保持原样。结果见 [AdFilter_verification_312.json](AdFilter_verification_312.json)。

本次未新增 URL 规则：`ptracking` 在抓包中返回 204（该接口原始即空响应），无法从状态码区分是否命中，规则保留。`s.youtube.com` 广告遥测维持不拦截。尚未在真实 iPhone 验证广告消失效果；原始 HAR、令牌与完整响应不上传仓库。


## HAR 314：v1.0.3 真实流量验证通过，但出现客户端缓存广告（2026-12-12）

本次 HAR 共 57 条请求（iOS YouTube，22:48:05–22:48:12），抓包时插件已更新至 v1.0.3。**两项关键验证通过：**

1. **广告槽移除生效**：两份 `youtubei/v1/next` 响应的顶层字段为 `[1,13,15,26,37,42,777]`，与 HAR 312 的 `[1,13,14,15,26,37,42,777]` 对比，field 14 已被脚本移除；残留的 field 15/37/42 追踪模板仍引用被移除广告 `OFkPjlC0cm4`（`len=36`），说明广告槽确实存在于响应中并被 v1.0.3 摘除。用 v1.0.3 回放这两份已过滤响应，移除 0 个、原样返回（幂等）。
2. **ptracking 规则生效**：`www.youtube.com/ptracking` 返回 200 空体（该接口原始返回 204），证明 HAR 311 的 `reject-200` 已命中。`pagead/adview`、`api/stats/ads`、`ads/on-device/conversions` 同样返回 0 字节，既有复写规则持续生效。

**但本次仍播放了一条广告**：`s.youtube.com/api/stats/playback` 上报 `docid=VTgBPXznXeQ`、`len=52`、`adformat=15_2_1`，且两条 `videoplayback` 的 `cpn=4Lvw13ZSudWZKvXz` 与该播放统计一致，确认这条 52 秒广告视频实际播放。该广告 ID 在本次抓包的**所有请求 URL、请求头、请求体与响应体中均不存在**——它来自抓包窗口之外的客户端缓存（此前会话缓存的 player 响应），没有经过网络，任何 Loon 规则都无法过滤。

结论与建议：v1.0.3 的网络侧过滤已按设计工作；缓存命中的广告属于已知局限。若要验证完整效果，请先清除 YouTube 客户端缓存（iOS 卸载重装或等待缓存过期），确保打开视频时产生新的 `player` 请求经过 Loon——player 分支会移除顶层 `adPlacements`(7)/`adSlots`(68)。本次不新增规则、不修改脚本；原始 HAR、令牌与完整响应不上传仓库。


## HAR 320：补充新版赞助商卡片字段路径（2026-12-14 / 1.0.4）

本次 HAR 共 72 条请求，包含 4 份 `youtubei/v1/browse` Protobuf 响应。第 23 条 browse 响应中发现明确的“赞助商广告”标识，所在卡片的内容前缀之后，字段路径为 `478840678 → 27 → 7 → 8 → 1`。旧版 1.0.3 的赞助商路径列表未覆盖该分支，因此会漏过该卡片。

脚本更新至 1.0.4，仅增加上述已由 HAR 320 确认的精确徽标路径；原有路径全部保留。命中时仍要求该字段内容与完整“赞助商广告”标识一致，再移除所在卡片，不按普通正文中的“广告”字样删除内容。其他未知字段和正常卡片继续按原字节保留。

本次只确认并补充了 browse 响应中的赞助商卡片路径；尚未在真实 iPhone 上验证更新后的显示效果。请更新插件、彻底退出并重新打开 YouTube，再检查首页及推荐流。若仍有广告，请保留新的 HAR 和脚本日志。原始 HAR、令牌及完整响应不上传仓库。


## Kelee YouTube_remove_ads 补充规则（2026-12-14）

参考 [Kelee YouTube_remove_ads.lpx](https://kelee.one/Tool/Loon/Lpx/YouTube_remove_ads.lpx) 的公开配置，将两项不依赖其远程响应脚本的规则补充到本仓库插件：

- 对 `youtubei.googleapis.com` 和 `*.googlevideo.com` 的 QUIC 连接执行回退保护，便于 Loon 对相关 HTTPS 请求应用 MitM/Rewrite。
- 精确匹配 `*.googlevideo.com/initplayback...&oad`，拒绝带有 `oad` 参数的广告初始化请求；不按主机名拦截普通 `videoplayback` 媒体请求。

为使上述初始化请求规则可工作，MitM 主机列表增加 `*.googlevideo.com`。这会扩大 TLS 解密范围，需在 Loon 中安装并信任 MitM 证书；若出现视频初始化或播放异常，可先临时停用该 initplayback 规则进行对照测试。

没有直接叠加 Kelee 的远程 `YouTube_remove_ads_response.js`：它与本仓库的 browse/next/player 二进制响应脚本处理范围重叠，而且上游实现包含额外的请求/响应处理、持久化配置和 Worker 分支。双重改写同一 Protobuf 响应可能造成冲突。字幕翻译、Shorts/界面调整等功能也未移植，本次只合并可独立识别的广告初始化与 QUIC 回退规则。

以上是规则层面的补充，尚未用新的 iPhone HAR 验证 `&oad` 规则在当前 YouTube 版本中的实际命中情况；不保证它能拦截所有贴片或服务器端广告。


## HAR 321：补充新版 454362329 赞助商卡片路径并支持 `get_watch` 封装（2026-12-14 / 1.0.5）

本次 HAR 共 143 条请求（Loon 导出，iOS YouTube 21.50.4，14:38:48–14:39:13），包含 11 份 `youtubei/v1/browse` 与 3 份 `youtubei/v1/get_watch` Protobuf 响应。

**既有规则真实流量验证：**
- `initplayback.+&oad` 命中 3 条（`[17]`、`[19]`、`[111]`），均返回 200 空体，首次在真实 iPhone 流量中验证生效；正常 `initplayback?...&owc=yes` 与 2 条 `videoplayback` 媒体流未受影响，视频正常播放且本次未记录贴片广告。
- `pagead/adview` 命中 2 条（`[38]`、`[101]`）、`ads/on-device/conversions` 命中 1 条（`[127]`），均返回 200 空体，持续生效。

**定位到 2 张漏网的首页赞助商视频广告卡片：**
- 第 `[47]` 与第 `[109]` 份 `youtubei/v1/browse` 响应的首张卡片均为 `video_display_full_buttoned_layout.eml-fe`（扩展字段 `454362329`，随后分别触发了 `[38]` 和 `[101]` 的 `pagead/adview` 曝光请求）。
- 新版 `454362329` 已将内容迁移至子字段 `32`，不存在旧路径 `454362329 → 8 → 4 → 2`，因此 v1.0.4 在这 11 份 `browse` 响应中均移除 0 个。
- 新版赞助商徽标精确路径位于既有 `contentPrefix` 之后：`454362329 → 32 → 8 → 8 → 1`，值为完整 UTF-8 字符串“赞助商广告”（同节点下伴随“我的广告中心”、`googleadservices.com/pagead/aclk?sa=` 及 `pagead/interaction`）。

**补充 `get_watch` 封装解析：**
- 在拦截 Onesie `initplayback?...&oad` 后，客户端点播视频改走 `youtubei/v1/get_watch`，不再单独发 `player` 与 `next`。3 份真实 `get_watch` 响应确认其顶层为重复的 `field 1`：其中 `1 → 2` 内嵌 `player`、`1 → 3` 内嵌 `next`。本次 3 份 `get_watch` 均不含广告，但在 `schema` 中补充 `get_watch → 1 → 2 (player) / 3 (next)` 映射并同步扩展插件 `http-response` 匹配，使后续在 `get_watch` 中出现的贴片广告槽或推荐广告卡片可复用同一套规则安全过滤。

**边界说明与未修改项：**
- 第 `[126]` 份首页 `browse` 顶层 `field 50` 含 165 字节 `simgad` 预热元数据，不生成可见卡片且图片路径已被 Rewrite 覆盖，维持原字节不修改。
- 普通视频卡片中的 `inline_injection_teaser_*` 与视频详情区的 Premium 下载按钮文案均为正常 UI，不做拦截；`app-analytics-services.com` 归因上报本次不新增泛封规则。

**离线验证（v1.0.5）：**
- 全量 143 条 HAR 回放：脚本精确命中 14 条（11 份 `browse` + 3 份 `get_watch`），在 `[47]`（移除 321,006 B）与 `[109]`（移除 272,259 B）中各移除 1 张赞助商广告卡片，过滤结果与独立 Python Protobuf 解析器输出逐字节完全一致，且二次执行幂等；其余 9 份 `browse`、3 份 `get_watch`（含 627 KB 完整响应及普通 `field 14` 菜单）与 129 条范围外请求零误改。
- 构造用例通过：覆盖全部 4 条 `sponsoredPaths`、中英简繁徽标、正文含“广告”及普通徽标反例、`get_watch` 内嵌 `player`（7/68）与 `next`（广告卡及两种 `aclk` `field 14`）、非规范 Varint 保留及截断/边界回退。结果见 [AdFilter_verification_321.json](AdFilter_verification_321.json)。

插件脚本参数与日志前缀更新至 `1.0.5`。尚未在真实 iPhone 上验证首页赞助商卡片消失效果，请在 Loon 更新插件后彻底退出并重新打开 YouTube 验证。原始 HAR、请求令牌、签名 URL、观看记录和完整响应不上传仓库。


## HAR 322：合并闲鱼 AMDC 调度回退与开屏广告净化（2026-12-14 / xianyu 1.0.0）

本次 HAR 共 660 条请求（Loon 导出，15:55:34–15:56:02，包含闲鱼 iOS `7.29.50` 启动及同期后台/切换产生的其他 App 请求）。

**根因定位（为何闲鱼启动可见广告却抓不到 `goofish.com` 业务接口）：**
- 抓包中域名版 `amdc.m.taobao.com/amdc/mobileDispatch`（`[107]`）与 `amdc.alipay.com/query`（`[647]`）均已被拦截为 404，但闲鱼（UA `%E9%97%B2%E9%B1%BC/60796085`，`appkey=12431167`）绕过域名，直接向明文 HTTP 硬编码 IP 发起 5 次 `/amdc/mobileDispatch`（`[604]`、`[606]`、`[607]`、`[631]`、`[651]`，`59.82.113.219` / `59.82.34.148:80` / `59.82.34.255:80`），全部返回 HTTP 200（`zstd-d`）。
- 上述 5 次调度请求的域名清单覆盖了闲鱼网关 `g-acs.m.goofish.com` / `acs.m.goofish.com` 以及阿里妈妈广告域 `df.tanx.com`、`alimama.cloudvideocdn.taobao.com`、`mamasearchad.cloudvideocdn.taobao.com`；客户端获得 IP 直连与 ANet 通道策略后完全绕过 Loon 的域名 MitM，导致整份 HAR 中未捕获任何 `goofish.com` HTTPS 业务或开屏请求。

**合并到 `AdFilter.plugin` 的处理：**
1. **阻断闲鱼 AMDC 与 QUIC 绕过**（HAR 322 直接实证）：
   - `[Rule]`：`AND,((URL-REGEX,^http://.+/amdc/mobileDispatch),(USER-AGENT,%E9%97%B2%E9%B1%BC*)),REJECT` 与 `AND,((DOMAIN-SUFFIX,goofish.com),(PROTOCOL,QUIC)),REJECT`。
   - `[Rewrite]`：明文 HTTP 精确拦截 `appkey=12431167` 的 `/amdc/mobileDispatch`（不影响淘宝 `appkey=21380790` 或其他阿里 App，无需 MitM）。
2. **拦截闲鱼 AMDC 列表中的阿里妈妈纯视频广告 CDN 与开屏投放/曝光路径**：
   - `[Rule]`：`DOMAIN,alimama.cloudvideocdn.taobao.com,REJECT`、`DOMAIN,mamasearchad.cloudvideocdn.taobao.com,REJECT`（保留 `img.alicdn.com`、`gw.alicdn.com` 等商品图 CDN）。
   - `[Rewrite]`：精确拦截 `(g-)?acs.m.goofish.com/gw/mtop.idle.ad.expose` 与 `df.tanx.com/spf3`，不整域封锁 `tanx.com` 或 `goofish.com`。
3. **新增响应层脚本 `Tool/Loon/JS/xianyu_ad_filter.js`（v1.0.0）**（参考公开社区分析与 `fmz200/wool_scripts`、`ccyykk666/Loon-Plugin`、`RedContritio/RedCognitio-Ads-Rule`）：
   - 对 `mtop.taobao.idlecommerce.splash.ads` 与 `splash.async.ads`：保留 MTOP 响应壳与 `data.requestId`，清空 `adMap`、`cacheAdInfo`、`realTimeAd` 等广告字段，既阻止本次展示又将空广告池写回缓存，避免直接拒绝触发客户端回退本地缓存或拉长启动等待。
   - 对 `mtop.idle.idleadv.scene.restore`：仅将 `stageMatch` 置为 `false` / `"false"`；对 `mtop.taobao.idle.home.welcome`：清空 `data` 对象并保留顶层包壳。
   - `[Mitm]` 追加 `acs.m.goofish.com,g-acs.m.goofish.com,df.tanx.com`。

**边界说明与限制：**
- 本次 HAR 未捕获闲鱼首页信息流（`nextfresh`）与搜索结果正文，按既有原则**不盲目套用社区的首页卡片白名单过滤**，以免导致首页空白；待阻断 AMDC 生效后若首页仍有信息流广告，再基于新 HAR 实证补充。
- 同期抓包中混入的京东、贴吧、淘宝请求未纳入本规则，避免跨 App 误伤。
- 闲鱼本地可能存在此前已落盘的开屏缓存素材（`SplashAdCacheManager` / `MtopCachePrefetch`）。更新插件后建议先清理闲鱼缓存（或多次冷启动等待空池覆写缓存）再验证；若仍有开屏或信息流广告，请开启 Loon 抓包导出新的 HAR（此时应可见 `g-acs.m.goofish.com` 请求与 `[广告过滤器-闲鱼 1.0.0]` 日志）。

**离线验证：**
- 全量 660 条 HAR 322 回放：AMDC Rewrite（`appkey=12431167`）与 AMDC 逻辑规则均精确命中全部 5 条闲鱼 AMDC 请求（`[604]`、`[606]`、`[607]`、`[631]`、`[651]`），对淘宝 8 条 AMDC（`appkey=21380790`）、京东、贴吧及闲鱼其余 23 条请求零误命中。
- 单元测试见 [xianyu_ad_filter.test.cjs](Tests/xianyu_ad_filter.test.cjs)（5 组用例全通过），验证记录见 [AdFilter_verification_322.json](AdFilter_verification_322.json)。尚未在真实 iPhone 验证闲鱼开屏消失效果；原始 HAR、请求令牌、签名 URL 和完整响应不上传仓库。


## HAR 328：补充 456430508 应用安装广告徽标路径（2026-12-15 / 1.0.6）

本次 HAR 共 29 条请求（Loon 导出，iOS YouTube 21.50.4，13:44:43–13:44:49），包含 2 份 `youtubei/v1/browse` 与 1 份 `youtubei/v1/get_watch` Protobuf 响应，抓包时插件为 v1.0.5。

**既有规则真实流量验证：**
- `initplayback.+&oad` 命中 1 条（`[18]`）、`pagead/adview` 命中 1 条（`[23]`）、`ads/on-device/conversions` 命中 1 条（`[11]`），均返回 200 空体，持续生效。
- 第 `[20]` 条 `videoplayback` 媒体流与第 `[09]` 份 `get_watch`（42,963 B）均未受影响，视频正常播放且本次无贴片广告。

**定位到 1 张漏网的应用安装广告卡片：**
- 第 `[06]` 份 `youtubei/v1/browse` 响应（首页推荐流，`10 → 49399797 → 1 → 50195462`）的首张卡片为 `landscape_image_wide_button_layout.eml-fe`，扩展字段 `456430508`，内容是一条 App Store 应用安装广告（“Dungeon Slasher：像素動作RPG”，带“免费 - 下载”按钮与“4.5 星”评分）。
- **为什么 v1.0.5 漏过**：新版 `456430508` 的直接子字段为 `[1, 45, 999]`，原本直接挂在 `456430508` 下的 `7 → 4 → 2` 广告标签已迁入子字段 `45`，旧 `adLabels` 路径 `[456430508,7,4,2]` 不再命中。
- **新版赞助商徽标精确路径**（在既有 `contentPrefix` 之后）：`456430508 → 45 → 7 → 8 → 1`，值为完整 UTF-8 字符串“赞助商广告”；同节点下伴随“我的广告中心”与 `skip_ad_on_block`，与 HAR 244/320/321 的 `sponsoredPaths` 结构同源。

**脚本更新至 1.0.6：** 仅在 `sponsoredPaths` 中追加 `[456430508,45,7,8,1]`，原有 4 条路径与 `adLabels` 全部保留；命中时仍要求该字段内容与完整广告徽标一致才移除所在卡片，不按正文中出现“赞助商广告”“下载”等字样删除普通内容。不新增 URL 复写规则。

**离线验证（v1.0.6）：**
- HAR 328 全量 29 条回放：脚本命中 3 条（2 份 `browse` + 1 份 `get_watch`），v1.0.5 在 `[06]` 移除 0 个（复现漏网），v1.0.6 精确移除 1 张卡片（254,424 B → 200,559 B，移除 53,865 B），过滤结果与独立 Python Protobuf 重建器输出**逐字节完全一致**，二次执行幂等，过滤后零广告标识残留；第 `[20]` 份 `browse`、第 `[09]` 份 `get_watch` 与 26 条范围外请求零误改。
- HAR 321 回归：14 条命中中仍仅在 `[47]`、`[109]` 各移除 1 张，与 v1.0.5 完全一致，无新增误改。
- 合成用例：5 条 `sponsoredPaths` + 旧版 `456430508` 路径共移除 7 张广告卡，普通正文含“赞助商广告”、同路径但值为“会员专享”的假徽标、非规范 Varint 均逐字节保留；截断消息回退通过。结果见 [AdFilter_verification_328.json](AdFilter_verification_328.json)。

插件脚本参数更新至 `?v=1.0.6`，日志前缀为 `[广告过滤器 1.0.6]`。尚未在真实 iPhone 上验证首页应用安装广告消失效果，请在 Loon 更新插件后彻底退出并重新打开 YouTube 验证。原始 HAR、请求令牌、签名 URL、观看记录和完整响应不上传仓库。
