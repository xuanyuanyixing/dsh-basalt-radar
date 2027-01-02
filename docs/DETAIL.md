# Basalt Radar 详情

Basalt Radar（`dsh-basalt-radar`）是 DeepSeek Harness（DSH）的会话区监测插件：底栏一枚药丸显示引擎当前状态与 Decode 速度，悬停或钉住后展开 260px 速览卡，把本地 Basalt 推理服务的双速、槽位、KV / 上下文与会话缓存放在一个视野里。

![Basalt Radar 速览卡图例](guide.png)

> 文档图片中的模型名、缓存数值与密钥显示均为示例，用来指引领读，不代表任何真实部署或真实密钥。干净样张见 [screenshot.png](screenshot.png)，药丸见 [screenshot-pill.png](screenshot-pill.png)，设置页示意见 [settings.png](settings.png)。

![Basalt Radar 药丸](screenshot-pill.png)

![Basalt Radar 设置页](settings.png)

## 看什么

### 状态头

按优先级判断：`休眠` → `加载中`（模型或引擎读权重，显示进度与消息）→ `模型未加载`（`/health` 可达但 `loaded=false`）→ `离线`（服务不可达或未配置）→ `空闲` / `生成中` / `预填充`。HTTP 或解析失败时给出红色故障点和「读取失败」，旧读数标为「数据陈旧」。

### Decode / Prefill 双速

- Decode 实时值取实时速度，保留值取本轮均值；Prefill 在前台预填充时显示实时值（按相邻两次采样新增的 token 计算，避免引擎累计均值长时间不动），生成阶段保留上一次值。
- 空闲时显示本轮均值或「—」；无数据不伪造 0。
- 速度下方给出首 token 耗时与最佳值，以及本轮预填充最佳值。

### 槽位与聚焦槽

- 槽位数量来自 `/v1/status.models[].basalt.slots`，回退到实时槽位或引擎 `batch_slots`；单槽时不显示槽位标签，双槽时自动出现。
- 双槽并行时卡片内只展开当前聚焦槽的读数：KV 命中率（本请求 / 累计）、上下文占用（当前 token 数以 K 结尾紧凑显示，例如 `94.2K`；下方进度条仍按占用比例显示，右侧保留 KV 池占比）、请求进行条与预填充进度。槽位标签可点击切换，切换时折角框跟随焦点移动。
- 会话缓存区不随槽位聚焦切换。

### 会话缓存两层

- **内存热层**：容量、已占用百分比与 GiB、已用条数（按会话条目计数，不是等分块，例如 `2/8 条` 表示内存里放了 2 条会话、共 8 个条目容量）。热层实际使用往往很低，未命中或超额的数据直接落到 SSD。
- **SSD 磁盘层**：总容量、已占用量与百分比、存储会话条数，以及突出显示的赎回时间（从 SSD 恢复上下文所需秒数）。
- **SSD 记录**：与事件同源、只累计真实增量的长期记录，不是瞬时事件：
  - 写入：直写次数 / 写入 GiB
  - 读取：流读次数 / 读回 GiB / 赎回次数
  - 流失：逐出、丢弃、拒写次数
  - 热层 → 磁盘层的实时事件（如 `逐出 · 1 条`）和本段记录共享同一数据源，避免两份口径打架。

### 卸载与离线

- **模型卸载两态**：`模型未加载`（服务在线、模型未装）与 `加载中`（显示权重读取阶段、百分比、消息）。卸载态不展示假槽位与假 KV，缓存容量仍显示，占用与记录用「—」。
- **离线两态**：`未配置服务` 与 `离线·服务不可达`；离线时保留最近一次已知读数并标注「数据陈旧」，不抹成 0。

## 数据来源

宿主插件按当前选择的目标读取四个端点并聚合（单目标默认 `http://127.0.0.1:8088`，多目标见设置页）：

| 端点 | 鉴权 | 用途 |
| --- | --- | --- |
| `/health` | 无需 | 可达性、模型名、`loaded`、`loading`、加载进度；加载中允许 HTTP 503 的 JSON。多目标时每轮对**所有**目标并行探活 |
| `/v1/status` | Bearer | 模型状态、槽位配置、休眠 / 交换标志（仅当前目标） |
| `/metrics` | Bearer | 双速、实时槽位、KV、上下文、会话缓存 `conversation.cache_mib / cache_slots / disk_mib`（兼容旧版 `engine.conversation_cache_*`）、SSD 记录与事件（仅当前目标） |
| `/slots` | Bearer | 每槽位生成 / 预填充进度（仅当前目标） |

- 当前目标：请求带 `?target=<id 或 name>` 时固定该目标；不带时跟随第一个 `/health` 应答的目标。手动固定但该目标不可达时，返回该目标的离线快照（`selectedReason: "pinned"`），不会静默改看别的在线目标。全部离线时回退到最近一次在线（或列表第一个）目标。
- 响应 meta 附带 `targets: [{ id, name, url, alive, keySource, keyHint, apiKeyEnv, model }]` 供设置页状态芯与药丸切换使用；不包含任何完整密钥。
- 四个富端点在当前目标上用 `Promise.allSettled` 独立容错，任一失败只让对应字段为 `null`，界面显示「—」。
- **完整功能要求 Basalt-RTX40 v0.3.17+**：新版引擎在 `/metrics` 中暴露 `conversation.cache_mib / cache_slots / disk_mib`（以及磁盘层 `disk_budget / disk_counted / disk_files` 等字段）；这些容量与条数字段是 v0.3.17 才新增的。插件兼容旧版 `engine.conversation_cache_mib / conversation_cache_slots`，旧版缺失字段显示「—」、不伪造 0；v0.3.12 实测快照裁剪为回归夹具保留在 `test/fixtures/`。
- 不发送遥测，不访问配置之外的地址。

## 安装

1. 把本目录放到 `~/.dsh/plugins/dsh-basalt-radar`（或克隆仓库到该位置）。
2. 在 DSH profile 的 `package.json` 中登记链接依赖并加入 `dsh.profile.bundles`：
   ```json
   {
     "dependencies": {
       "dsh-basalt-radar": "link:C:/Users/<you>/.dsh/plugins/dsh-basalt-radar"
     },
     "dsh": {
       "profile": {
         "bundles": ["dsh-strata-radar", "dsh-basalt-radar"]
       }
     }
   }
   ```
   同时确保 profile 的 `node_modules/dsh-basalt-radar` 指向插件目录（junction / symlink）。
3. 插件自带 `cordis.patch.yml` 会插入 `basalt-radar` 默认配置；也可在 profile 的 `cordis.patch.yml` 中追加同 id 配置覆盖。
4. 重启 DSH。之后在「插件 → Basalt Radar → 设置」中维护配置，无需再手改 YAML。

## 配置与设置页

设置页注册在 `plugins.bundle.config` 槽位，采用易用性优先的 **v3「监测服务设置」表单**（取代早期装饰性的雷达控制台）：顶部吸顶保存区（保存状态 + 撤销更改 + 保存更改）、监测服务卡片列表与采样间隔面板；没有装饰性侧轨、雷达球或遥测条。页面颜色全部走语义令牌（`light-dark()` 跟随 DSH 明暗），状态色（绿 / 琥珀 / 红 / 雷达蓝）在双主题下保持固定语义、不随宿主强调色漂移；不提供额外主题开关。`prefers-reduced-motion` 下关闭过渡动画。

- **多目标**：`targets` 数组每条包含 `id`、`name`、`url`、`apiKey`、`apiKeyEnv`。同一端口通过 Basalt 多模型 lazy 路由提供多个模型时一条即可；不同模型各自起进程 / 占不同端口时逐条添加。每个服务一张卡片，行头显示名称、地址、`当前监测` 徽标与状态（`在线` / `离线` / `未探测`），提供「设为当前 / 编辑 / 收起 / 移除」；同一时间只展开一张卡片（手风琴）。「＋ 添加服务」自动生成 `service-N` 并递增避让端口，新卡片展开且聚焦名称。
- **设为当前与移除撤销**：点「设为当前」写入 `localStorage`（`dsh-basalt-radar.target`），派发 `dsh-basalt-radar:target-change` 事件让药丸同步，并立即刷新实时状态；未探测的新服务禁止设为当前。「移除」先弹出确认层，确认后删除草稿并显示带「撤销」的提示条；「撤销更改」恢复已保存快照，并清除密钥编辑、清除待保存、高级展开与测试结果。多目标列表暂不支持拖拽排序。
- **校验**：名称必填且不能重复（重复时标红后出现的那一行）；服务地址需以 `http://` 或 `https://` 开头，保存时去掉末尾 `/`；环境变量名校验 `^[A-Za-z_][A-Za-z0-9_]*$`，留空默认 `BASALT_API_KEY`；轮询间隔 500–10000 ms，非法或越界会在输入框下方标红并阻止保存（不再静默夹回边界）。保存前若校验失败，会展开并聚焦第一个标红字段，且不发送变更。
- **API 密钥**：已配置时以虚线密封框显示「已配置 ·••••末四位」，完整密钥不下发到页面。点「修改」打开空的密码输入框（支持显示 / 隐藏与取消；取消保留原值），输入新密钥并保存才写入该目标 `apiKey`；点「清除」显示待保存提示，保存时把该目标 `apiKey` 写为空串（保存前可撤销清除）。若密钥仅来自环境变量且没有本地配置值，则不提供「清除」。前端把快照中的密钥保存在不渲染的 `storedKey` 字段里，保存 `targets` 时原样带回，避免增删其他行时丢密钥。
- **每行测试连接**：向宿主 `/basalt/radar/probe` 发送 POST `{ url, apiKey, apiKeyEnv, targetId }`（同源校验）。草稿地址仍等于已保存目标地址时，留空密钥复用该目标已保存密钥；地址改成新主机时不会发送旧密钥；也可用环境变量名回退。宿主先探 `/health` 再探 `/metrics`，区分：
  - `连接正常 · N ms · /metrics 鉴权通过`
  - `连接正常 · N ms；API 密钥未通过认证（/metrics HTTP 401/403）`（站点在线、密钥问题）
  - `连接失败：…`（地址不可达）
- **采样间隔**：0.5 / 1 / 2 / 5 秒预设或自定义毫秒输入，范围 500–10000 ms；只对当前监测的服务读取完整指标，其余仅做轻量可达性探测。
- **保存状态**：`已保存 · 即时生效` / `有未保存更改` / `正在保存…` / `请先修正标红的字段再保存` / `保存被拒：版本冲突，请重试` / `保存失败：…` / `表单未加载`。保存通过 `revision` 做乐观并发控制，写入 `targets`、`pollMs` 并清空旧 `url`、`apiKey`；成功后热更新配置并重新拉取实时状态。
- **旧配置兼容**：旧 profile 只有 `url/apiKey/apiKeyEnv` 时，宿主把它当作 `id=basalt, name=basalt` 的一条目标；设置页也以此一行呈现，保存后迁入 `targets`。一旦配置了 `targets`（即使空数组）就不再回退旧字段；若存在旧 `apiKey` 备份且某目标配置密钥无法带入（例如表单快照只给掩码），保存时保留旧 `apiKey` 作为兜底。
- **空快照回退**：宿主配置表单快照为空时，用宿主生效的 `targets` / 轮询间隔初始化并展示浅蓝说明；密钥仍保持密封。宿主未提供表单时顶部显示琥珀色告警并禁用保存、撤销、添加与输入。

配置文件示例（多目标）：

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
        url: ''
        apiKey: ''
        apiKeyEnv: 'BASALT_API_KEY'
        pollMs: 1000
```

## 交互

- 药丸悬停预览，移开即收起；点击钉住，不再自动消失；Esc 收起并取消钉住。
- **多目标切换**：配置多于一个目标时，药丸尾部出现小切换钮（显示当前目标名，过长省略），点击循环切换下一个目标并把选择记入 `localStorage`（`dsh-basalt-radar.target`），不会触发钉住或改变钉住状态。设置页「设为当前」与药丸共用同一个 `localStorage` 键并通过 `dsh-basalt-radar:target-change` 事件双向同步。始终只有一枚药丸，不按端口复制多枚；不把不同模型的速度合计。若记忆的目标已被删除或改名，下一次轮询自动回到宿主自动选择并清除记忆。
- **单目标尺寸**：药丸约 21px 高，与 `dsh-strata-radar` 对齐；多目标时切换钮也控制在同一行高度内，不放大药丸。
- 钉住后按住卡片空白处拖动（槽位标签等可点击区域保持点击），位置记入 `localStorage`（`dsh-basalt-radar.drag`），跨会话保留；双击空白处复位并清除记忆；拖动限制在 DSH 窗口可视区内 4px 边距。
- 切换目标时清空上一目标的旧读数缓存与事件基线，避免把 A 的速度或事件显示到 B 上；固定目标掉线时保留该目标自己的最后已知读数并标注陈旧。

### 窗口外悬浮限制

DSH 桌面端当前没有向插件开放的跨窗口置顶能力：

- `documentPictureInPicture.requestWindow()` 在 DSH Electron 内抛 `InvalidStateError: Internal error: no window`；
- `window.open(..., 'popup=1')` 被拦截返回 `null`；
- `dshPlatform` 的窗口方法仅用于 DSH 平台账户 / 充值页。

所以卡片只能停留在 DSH 窗口内。需要跨应用悬浮时，需 DSH 宿主提供辅助无边框置顶 `BrowserWindow` 接口，或另起独立伴侣窗口进程读取同一 `/basalt/radar`。

## 权限与边界

- 宿主路由 `/basalt/radar` 与 `/basalt/radar/probe` 仅允许 GET / HEAD（探针另允许 POST），并校验同源（`Origin` / `Sec-Fetch-Site`）；跨源请求返回 403。
- 密钥只在宿主进程读取并放入 `Authorization: Bearer`；页面只拿到末四位提示与来源（`config` / `env` / `none`），`targets` 探针数组不包含完整密钥。设置页在 `targets` 保存中回传 `storedKey` 以保留未改动密钥，该值只存在于 DSH 页面内存与同源配置提交中，不显示在输入框或文本中。
- 未配置服务或服务不可达时返回 HTTP 200 + 离线快照，不抛 500。
- 设置页的「清除」只清除保存到 profile 的本地 `apiKey`（保存为 `apiKey: ''`，保存前可撤销清除）；若密钥仅来自环境变量（`keySource=env` 且没有本地值）则不提供清除，可改环境变量或输入新密钥覆盖。

## 开发与测试

```bash
npm install --no-audit --no-fund --legacy-peer-deps
npm test
```

- 后端 18 项：`test/summary.test.js`（快照聚合、缺省 `null`、加载 / 休眠 / 卸载 / 离线、v0.3.12 实测夹具、v0.3.17 `conversation` 字段）+ `test/host.test.js`（路由代理、同源校验、探测与鉴权提示、多目标并行探活、按 id / 名称固定、固定目标离线不静默切换、空目标列表、按目标复用密钥）。
- 前端 mock harness（位于设计工作区，不在本仓库）：97 项断言覆盖黑白主题、悬停 / 钉住 / 拖动 / 双击复位、双槽并行、预填充、卸载、离线、四类事件、药丸多目标切换与监测服务设置页全流程（初始状态 / 旧配置迁移 / 校验与阻止非法采样 / 密钥修改显示隐藏清除与撤销 / 独立探针成功警告失败 / 添加重名校验 / 手风琴 / 设为当前同步 / 移除确认与提示条撤销 / 撤销更改 / 保存 / 冲突 / 空快照回退 / 表单缺失 / 双主题语义令牌）。

## License

[MIT](LICENSE)