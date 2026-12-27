# Basalt Radar

[![CI](https://github.com/xuanyuanyixing/dsh-basalt-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/xuanyuanyixing/dsh-basalt-radar/actions/workflows/ci.yml)

DeepSeek Harness（DSH）的本地 Basalt 推理监看插件：底栏药丸常驻显示状态与 Decode 速度，悬停或钉住展开 260px 速览卡，把双速、槽位、KV / 上下文、内存热层与 SSD 会话缓存放在一个视野里。支持配置多个 Basalt 服务（不同模型各占一个端口时逐条添加），药丸保持单枚并带小切换钮，设置页为「监测服务设置」易用性表单。

## 引擎要求

- **Basalt-RTX40 v0.3.17 或更新版本**（推荐，完整功能所需）：内存热层的容量 / 条数与 SSD 磁盘层的容量来自新版引擎在 `/metrics` 中暴露的 `conversation.cache_mib`、`conversation.cache_slots`、`conversation.disk_mib`；磁盘层占用、预算与文件数读取 `conversation.disk_budget`、`disk_counted`、`disk_files` 等字段。其中 `cache_mib`、`cache_slots`、`disk_mib` 是 **v0.3.17 才新增暴露的字段**，更早的引擎拿不到完整读数，对应位置显示「—」。
- **旧版兼容**：仍识别 v0.3.12 等旧引擎的 `engine.conversation_cache_mib / engine.conversation_cache_slots`，可回退显示部分缓存数据，缺失字段严格显示「—」、不伪造 0。要完整看到热层与磁盘层，请升级到 **Basalt-RTX40 v0.3.17+**。

## DSH 兼容性

- 插件已在 **DSH 0.3.0-rc.4** 上实机验证。`package.json` 声明 `engines.dsh: ">=0.3.0-rc.4 <0.6.0-0"`：接受 0.3.0-rc.4 起的 0.3.x、0.4.x 与 0.5.x，以提高跨版本安装兼容率；0.6 及以后尚未开放。
- 0.4.x / 0.5.x 尚未逐版本实机验证，按当前使用的 webServer 路由、`configForms` 设置页与 `ModuleLoader` 前端接口判断兼容；如遇到宿主接口变化请反馈。DSH 在安装和 profile 启动时会检查 `engines.dsh`，低于 0.3.0-rc.4 或高于 0.5.x 的运行版本会被拒绝加载。

![Basalt Radar 速览卡图例](docs/guide.png)

> 图中模型名与数值均为示例数据，用来指引如何读卡，不代表你的部署配置。干净样张见 [docs/screenshot.png](docs/screenshot.png)，设置页示意如下。

![Basalt Radar 设置页示意](docs/settings.png)

## 功能

- **状态头**：空闲 / 生成中 / 预填充 / 加载中 / 休眠 / 模型未加载 / 离线两态 / 故障红点；缺省字段显示「—」，不伪造 0。
- **双速**：Decode 实时值与保留均值；Prefill 实时值与上一次值；首 token、最佳值与实时进度条。
- **槽位**：按引擎 `slots` 自适应单槽 / 双槽；双槽并行时用聚焦槽折角框展示 KV 命中率、上下文占用与请求进度，点标签切槽，框随焦点移动；会话缓存不跟槽。
- **会话缓存**：内存热层（容量 / 已占 / 条数，按会话条目计）与 SSD 磁盘层（容量 / 已占 / 存储会话数 / 突出显示的赎回时间），以及同源累计的 SSD 记录（写入直写、读取流读、赎回、逐出、丢弃、拒写）。
- **卸载与离线**：模型未加载 / 加载中两态；离线未配置 / 不可达两态，保留陈旧读数并标注。
- **多监测服务**：同一端口通过 Basalt 多模型 lazy 路由提供多个模型时一条即可；不同模型各自起进程、占用不同端口时逐条添加。宿主并行探测所有目标的 `/health`，只对当前目标读取 `/v1/status`、`/metrics`、`/slots`。药丸仍是原来大小的一枚，多目标时尾部出现小切换钮循环切换，不把不同模型的速度合在一起。默认跟随第一个应答的目标；手动选定后若掉线，明确显示该目标离线，不静默跳到别的服务。
- **交互**：药丸对齐 `dsh-strata-radar`（约 21px 高）；悬停预览、点击钉住、Esc 收起；钉住后底栏提示 `已钉住 · 拖动`，支持窗口内自由拖动、位置记忆、双击复位。
- **监测服务设置页**：`plugins.bundle.config` 槽位，顶部吸顶保存区（状态 / 撤销更改 / 保存更改）+ 监测服务卡片列表 + 采样间隔面板。每个服务可设为当前、展开编辑名称 / 地址 / 密封 API 密钥 / 折叠的高级项（密钥环境变量名）、测试连接或移除（带确认与提示条撤销）；支持显式修改、显示隐藏、清除已保存密钥；采样间隔支持 0.5 / 1 / 2 / 5 秒预设与自定义毫秒。
- **主题**：黑白双主题令牌跟随 DSH，`prefers-reduced-motion` 下关闭动效。

## 安装

要求：DSH `>=0.3.0-rc.4 <0.6.0-0`、Node.js ≥ 22.19（DSH 桌面端自带 24.x 运行时）、**Basalt-RTX40 v0.3.17+**（完整缓存读数所需）。

### 从 GitHub 安装（推荐）

在 DSH 的「插件」页选择从 GitHub / URL 安装，填入：

```text
https://github.com/xuanyuanyixing/dsh-basalt-radar
```

或使用命令行（把 `desktop` 换成你实际使用的 profile 名）：

```bash
dsh plugin --profile desktop add github:xuanyuanyixing/dsh-basalt-radar
```

插件是纯 JavaScript，没有 `prepare` 或安装脚本，不需要批准构建脚本。安装后如果未自动启用，在插件页启用并重启 DSH；底栏会出现 Basalt Radar 药丸，在「插件 → Basalt Radar → 设置」中配置服务地址与密钥。

### 本地开发连接（可选）

如果是在本机修改插件源码，可以继续用 `link:` 把目录接入 profile：

1. 把插件目录放在 `~/.dsh/plugins/dsh-basalt-radar`。
2. 在 DSH profile（如 `~/.dsh/profiles/desktop/package.json`）中登记链接依赖并加入 bundle 列表：

   ```json
   {
     "dependencies": {
       "dsh-basalt-radar": "link:C:/Users/<you>/.dsh/plugins/dsh-basalt-radar"
     },
     "dsh": {
       "profile": {
         "bundles": ["dsh-basalt-radar"]
       }
     }
   }
   ```

   让 profile 的 `node_modules/dsh-basalt-radar` 指向该目录（junction / symlink），然后重启 DSH。

默认插入配置（`cordis.patch.yml`）：

```yaml
- insert:
    - id: basalt-radar
      name: 'dsh-basalt-radar'
      config:
        targets:
          - id: basalt
            name: basalt
            url: 'http://127.0.0.1:8088'
            apiKey: ''
            apiKeyEnv: 'BASALT_API_KEY'
        url: ''
        apiKey: ''
        apiKeyEnv: 'BASALT_API_KEY'
        pollMs: 1000
```

## 设置页

![设置页](docs/settings.png)

- **多目标列表**：每个服务一张卡片，显示名称、地址、`当前监测` 徽标与状态（`在线` / `离线` / `未探测`），并提供「设为当前 / 编辑 / 收起 / 移除」。同一时间只展开一张卡片，新添加的服务自动命名并递增避让端口。名称必填且不能重复，地址需以 `http://` / `https://` 开头，保存时去掉末尾 `/`。
- **设为当前**：「设为当前」把监测目标写入浏览器 `localStorage`（`dsh-basalt-radar.target`）并通知同窗口的药丸立即同步，不写回 profile 配置；未探测的新服务需先测试或保存后才可设为当前。
- **移除与撤销**：点「移除」先弹出确认层；确认后从草稿删除并可点提示条「撤销」恢复。所有未保存改动都可用顶部「撤销更改」恢复到上次保存的配置。
- **密钥**：API 密钥已配置时只显示「已配置 ·••••末四位」（仅回传末四位提示，完整密钥不下发到页面）。点「修改」进入空的密码输入框，可切换显示 / 隐藏或取消（取消保留原值），输入新密钥并保存才写入该目标 `apiKey`。点「清除」显示待保存提示，保存后把 `apiKey` 置空；来自环境变量且没有本地密钥时不提供清除。`apiKeyEnv` 在 `apiKey` 为空时生效，默认 `BASALT_API_KEY`，折叠在「高级设置」中。
- **每行独立测试**：向宿主 `/basalt/radar/probe` 发送 POST（草稿地址 + 草稿密钥 + 环境变量名 + 目标 id）。草稿地址仍等于已保存地址时，留空密钥会复用该目标已保存的密钥；改成新地址时不会偷偷把旧密钥发给新主机。宿主先探 `/health` 再探 `/metrics`，区分：
  - `连接正常 · N ms · /metrics 鉴权通过`
  - `连接正常 · N ms；API 密钥未通过认证（/metrics HTTP 401/403）`（站点在线、密钥问题）
  - `连接失败：…`（地址不可达）
- **采样间隔**：500–10000 ms，可点 0.5 / 1 / 2 / 5 秒预设或填自定义毫秒；非法或越界会在输入框下方标红并阻止保存、聚焦输入框，不再静默夹回边界。
- **保存状态**：`已保存 · 即时生效` / `有未保存更改` / `正在保存…` / `请先修正标红的字段再保存` / `保存被拒：版本冲突，请重试` / `保存失败：…` / `表单未加载`。顶部保存区吸顶；保存通过 `revision` 乐观并发控制，写入 `targets`、`pollMs` 并清空旧 `url`、`apiKey`，成功后热更新配置并重新拉取实时状态。
- **旧版单服务配置兼容**：旧 profile 里只有 `url/apiKey/apiKeyEnv` 时仍按一条名为 `basalt` 的目标工作；打开设置页会带出这一行，保存一次后写入 `targets` 数组并清空旧 `url`，配置了 `targets` 但全部移除时保存后保持为空（不会回退到旧地址）。
- **空快照回退**：宿主配置表单快照为空时，表单用宿主生效的目标列表、轮询间隔初始化并展示浅蓝说明；密钥仍保持密封。

多目标配置文件示例：

```yaml
- insert:
    - id: basalt-radar
      name: 'dsh-basalt-radar'
      config:
        targets:
          - id: model-a
            name: model-a
            url: 'http://127.0.0.1:8088'
            apiKey: ''              # 直接填写密钥；留空则读取环境变量
            apiKeyEnv: 'BASALT_API_KEY'
          - id: model-b
            name: model-b
            url: 'http://127.0.0.1:9088'
            apiKey: ''
            apiKeyEnv: 'BASALT_API_KEY'
        url: ''                     # 旧版单地址字段留空
        apiKey: ''
        apiKeyEnv: 'BASALT_API_KEY'
        pollMs: 1000
```

## 数据来源

宿主插件读取当前目标的四个端点并聚合：`/health`（免鉴权，加载中允许 503 JSON）、`/v1/status`、`/metrics`、`/slots`（后三者为 Bearer 鉴权）。多目标时每轮先并行探活所有目标的 `/health`，只对当前目标读取后三个富端点；四个子请求独立容错，任一失败只让对应字段为 `null`。药丸可通过 `?target=<id|name>` 固定查看某个目标；不带参数时跟随第一个应答的目标，全部离线时回退到最近一次在线（或第一个）目标并显示离线。已适配 Basalt-RTX40 v0.3.17（`conversation.cache_mib / cache_slots / disk_mib`）并兼容旧版 `engine.conversation_cache_*` 字段。

## 已知限制

- 卡片只能拖动并限制在 DSH 窗口可视区内。DSH 桌面端当前不向插件开放跨窗口置顶能力：`documentPictureInPicture.requestWindow()` 在 Electron 内报 `Internal error: no window`，`window.open()` 被拦截返回 `null`，`dshPlatform` 只服务 DSH 平台账户 / 充值页。跨窗口悬浮需要宿主新增辅助置顶窗口接口，或另起独立伴侣窗口进程。
- 药丸上手选的目标与设置页「设为当前」共用浏览器 `localStorage`（`dsh-basalt-radar.target`），不写回 profile；清除站点数据会恢复自动选择。
- 多目标列表暂未提供拖拽排序；「设为当前」只在当前窗口生效，不跨设备同步。
- 设置页「清除」只清除保存到 profile 的本地 `apiKey`；若密钥仅来自环境变量（`keySource=env` 且没有本地值）则不显示「清除」，可改环境变量或输入新密钥覆盖。
- 更多实现与口径见 [docs/DETAIL.md](docs/DETAIL.md)。

## 开发与测试

```bash
npm install --no-audit --no-fund --legacy-peer-deps
npm test
```

后端 18 项测试覆盖快照聚合、路由代理、同源校验、连接探测与鉴权提示、多目标并行探活 / 固定与离线回退、v0.3.12 实测夹具与 v0.3.17 字段。前端 mock harness（设计工作区）97 项断言覆盖卡片、药丸切换与监测服务设置页全流程。

## English

Basalt Radar is a DeepSeek Harness plugin that watches local Basalt inference servers from the composer. **Supports DSH `>=0.3.0-rc.4 <0.6.0-0`** (tested on DSH 0.3.0-rc.4; 0.4.x and 0.5.x are accepted for compatibility but not individually validated; 0.6+ is rejected by `engines.dsh`), **Node.js ≥ 22.19**, and **Basalt-RTX40 v0.3.17+ for full cache-capacity and slot readings**. The engine exposes `conversation.cache_mib`, `conversation.cache_slots` and `conversation.disk_mib` in `/metrics`; older engines fall back to partial `engine.conversation_cache_*` data and missing fields show an em dash rather than a fake zero. Install from the DSH Plugins page with the GitHub / URL `https://github.com/xuanyuanyixing/dsh-basalt-radar`, or run `dsh plugin --profile desktop add github:xuanyuanyixing/dsh-basalt-radar`; the plugin ships plain JavaScript and has no build step to approve. A compact dock pill shows engine state and Decode speed; hover or pin it to open a 260px card with Decode / Prefill speeds, slot tabs with focused KV and context readings, RAM / SSD conversation-cache usage, and cumulative SSD write / restore / eviction records. Multiple servers (for example one model per port) can be configured on a usability-first "Monitored services" settings page: a sticky save bar, service cards with active badge and "Set current", explicit API-key modify / show / clear, per-row connection tests, folded env-var fallback, poll presets with blocking validation, remove confirmation with undo toast, and double-theme semantic tokens. The pill stays one compact control with a small target cycler and stays in sync with the settings page. The host probes every `/health` in parallel and fetches the rich endpoints only for the selected target; pinning a target to an offline server shows it offline instead of silently switching. Pinning enables in-window drag with saved position and double-click reset. The card is currently limited to the DSH window; out-of-window always-on-top floating requires host support or a separate companion window. See [docs/DETAIL.md](docs/DETAIL.md) for details.

## License

[MIT](LICENSE)