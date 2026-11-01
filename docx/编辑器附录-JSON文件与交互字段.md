# 编辑器附录：JSON 文件与交互字段

本文配合[编辑器设计](编辑器设计.md)，记录当前实现中的文件职责、读取方式和数据字段。文档内容格式以[文档格式设计](文档格式设计.md)为依据。

## 文件与数据入口总览

| 文件或数据 | 职责与范围 | 读取方 / 写入方 | 读取与生效时机 |
| --- | --- | --- | --- |
| src-tauri/resources/settings.json | 随应用发布的默认配置，提供本机配置的初始内容、补全来源和结构参照。 | Rust 读取；开发时维护资源。 | 启动检查及每次配置服务调用时读取。发布时随程序打包。 |
| appDataDir()/config/settings.json | 本机当前配置，管理设置值、默认声明、设置表单、侧栏及文件对话框声明。 | Rust 读取及写入；前端通过命令接收快照、提交设置修改。 | 前端启动立即读取；上次读取结束后等待 settingsPollMs 再读取。设置修改后立即接收返回快照。 |
| src/resources/editor-ui.json | 前端显示参数、轮询间隔和产品标识。 | 前端模块导入；开发时维护资源。 | 构建时进入前端包。开发时由 Vite 更新；已发布应用随新构建更新。 |
| src/resources/messages.json | 前端界面文案与可访问性标签。 | messages.ts 查询；开发时维护资源。 | 构建时进入前端包，开发时由 Vite 更新。 |
| 用户选择的 *.feelorder | 用户契约文档，ZIP 根目录包含四份 JSON。 | Rust 读写，前端编辑聚合文档。 | 用户打开、保存或另存为时处理。 |
| src-tauri/resources/adder.feelorder | 内置加法器示例，使用相同的四文件容器。 | Rust 读取，前端编辑其副本。 | 用户点击打开示例时读取，首次保存由用户选择目标。 |
| appDataDir()/logs/*.log | 每行一个 JSON 对象，记录前后端日志。 | Rust 追加，前端通过命令提交。 | 每次启动创建独立日志文件，记录发生时追加并刷新。 |
| Tauri 命令参数与结果 | 跨前后端边界传递配置、文档和操作结果。 | 前端 invoke 与 Rust command。 | 每次命令调用。 |

appDataDir() 由 Rust 的 Tauri 路径接口解析；软件资源根目录由 resource_dir() 解析。用户文档路径由系统文件对话框确定。settings.lock 与 documents.lock 为协调并发使用的锁文件。

package.json、package-lock.json、tsconfig*.json、tauri.conf.json 和 capabilities/default.json 分别服务于依赖管理、编译、应用打包及桌面权限声明，按开发与构建流程更新。本附录逐字段覆盖编辑器运行时的数据文件及交互数据。

## settings.json：本机配置与默认资源

默认资源与本机配置采用相同结构。下表字段路径均从 JSON 根对象开始，[] 表示数组元素，<key> 表示一个设置标识。

### 设置值和默认声明

| 字段 | JSON 类型 | 职责、当前值与读取方 |
| --- | --- | --- |
| values | 对象 | 当前设置值集合，由设置表单提交修改，ThemeProvider 与 DisplaySettingsProvider 使用。 |
| values.theme | 字符串 | system 跟随系统，light 浅色，dark 深色。随发布资源的初始值为 system。 |
| values.resizeStyle | 字符串 | edges 加粗边缘线，handles 控制点；决定节点缩放提示样式。初始值为 edges。 |
| values.<key> | 当前声明使用字符串 | 与 sections[].settings[].key 对应；选中状态由此值与选项 value 比较。 |
| defaults | 对象 | 各设置的默认选项声明，供界面标注及全部恢复使用。 |
| defaults.theme | 字符串 | 主题默认选项，发布资源为 system。 |
| defaults.resizeStyle | 字符串 | 缩放提示默认选项，发布资源为 edges。 |
| defaults.<key> | 当前声明使用字符串 | 对应设置的默认 value，须能在该设置 options 中找到。 |

设置表单按 defaults 判断哪个选项显示默认后缀。恢复全部默认设置将 defaults 中的每一项赋给 values 的同名键；values 中额外的键保留。现有文档及编辑状态保留。

### 设置面板声明

| 字段 | JSON 类型 | 职责及引用关系 |
| --- | --- | --- |
| sections | 数组 | 设置分类列表，数组顺序决定显示顺序。 |
| sections[].id | 字符串 | 分类稳定标识，用于列表身份与配置补全；当前为 appearance、display。 |
| sections[].label | 字符串 | 分类标题，当前为外观、UI 显示。 |
| sections[].settings | 数组 | 此分类内的设置列表，按数组顺序展示。 |
| sections[].settings[].key | 字符串 | 设置标识，连接 values.<key>、defaults.<key> 与界面控件。当前为 theme、resizeStyle。 |
| sections[].settings[].label | 字符串 | 单项设置标题，当前为主题、模块缩放提示。 |
| sections[].settings[].options | 数组 | 单选选项列表，按数组顺序展示。 |
| sections[].settings[].options[].value | 字符串 | 选项保存值，选中后写入 values.<key>。 |
| sections[].settings[].options[].label | 字符串 | 选项原始名称；渲染时按 defaults 追加默认后缀。 |
| labels | 对象 | 设置面板共用文案。 |
| labels.defaultSuffix | 字符串 | 默认选项后缀，当前为“（默认）”。 |
| labels.reset | 字符串 | 总恢复按钮文字，当前为“恢复全部默认设置”。 |

表单通过 ThemeSettings 读取声明，SettingsProvider 将修改传给后端。新增设置行为需提供对应的前端实现，表单负责显示、选择和提交。

### 侧栏声明

| 字段 | JSON 类型 | 职责及当前映射 |
| --- | --- | --- |
| sidebar | 数组 | 活动栏入口列表，按数组顺序生成按钮。 |
| sidebar[].id | 字符串 | 面板注册标识；search 对应搜索组件，settings 对应设置组件。找不到实现时入口禁用。 |
| sidebar[].label | 字符串 | 按钮提示、可访问性名称与展开面板标题。 |
| sidebar[].icon | 字符串 | 图标注册标识；search 为放大镜，settings 为齿轮。找不到图标时显示 label。 |
| sidebar[].placement | 字符串 | bottom 采用底部入口样式；当前顶部搜索使用 top。 |

注册表在 src/editor/SearchSidebar.tsx 中定义，配置通过标识选择已编译的组件。展开状态、查询词和拖动宽度只保存在当前界面内存。

### 文档操作与原生提示

| 字段 | JSON 类型 | 职责及当前值 |
| --- | --- | --- |
| document | 对象 | 原生文件选择与内置示例的读取参数。 |
| document.extension | 字符串 | 文件过滤扩展名，当前为 feelorder，内容不带点。保存路径没有扩展名时使用此值补齐。 |
| document.filterName | 字符串 | 系统文件对话框显示的过滤类型名称，当前为 Feelorder 文档。 |
| document.example | 字符串 | 相对于软件 resources 目录的示例文件名，当前为 adder.feelorder。 |
| dialogs | 对象 | 原生提示框的文案声明。 |
| dialogs.discard | 字符串 | confirm_discard 展示的未保存修改确认内容。 |
| dialogs.title | 字符串 | confirm_discard 的窗口标题，当前为 Feelorder。 |
| dialogs.errorTitle | 字符串 | 资源中现存的错误标题文案，值为“无法完成操作”；当前 show_error 实现尚未读取此键。 |

### 读取、补全与错误行为

1. 后端在配置锁内读取最新本机文件与默认资源。本机文件不存在时以默认资源内容创建。
2. 对象按默认资源的键顺序递归补齐缺项，已有值和额外字段保留。
3. 声明数组按条目的 id、key、value 依次寻找可用身份字段；匹配条目递归补齐，缺少的默认条目追加。
4. 根据默认资源检查结构与字段类型，再检查每项设置的当前值、默认值是否存在于 options。
5. 成功后的内容通过临时文件写入并替换本机配置，返回完整快照。前端缓存最新有效快照。
6. 读取失败时前端显示错误。已有有效快照继续使用；启动尚无快照时显示启动错误。后续轮询继续尝试读取。

## editor-ui.json：前端显示资源

尺寸与位置参数采用逻辑像素；缩放倍率与留白比例为无单位数值。以下为当前资源值。

| 字段 | JSON 类型 / 当前值 | 职责及使用范围 |
| --- | --- | --- |
| node | 对象 | 节点初始尺寸与最小内容尺寸的估算参数。 |
| node.minWidth | 数字 / 220 | 节点宽度的基础下限。 |
| node.titlePadding | 数字 / 48 | 标题文字估算宽度之外预留的横向空间。 |
| node.portsPadding | 数字 / 80 | 左右端口名称总宽度之外预留的横向空间。 |
| node.headerHeight | 数字 / 76 | 计算节点高度时的标题与基础留白高度。 |
| node.rowHeight | 数字 / 40 | 每一端口行所占估算高度。 |
| node.wideChar | 数字 / 14 | 字符编码大于 255 时采用的单字符估算宽度。 |
| node.narrowChar | 数字 / 8 | 其余字符采用的单字符估算宽度。 |
| node.titleHeight | 数字 / 52 | 详细节点标题的实际高度，同时用于端口纵向定位。 |
| node.portPadding | 数字 / 12 | 端口区域上下预留的逻辑像素，与预计算锚点共同使用。 |
| node.borderWidth | 数字 / 1 | 节点边框宽度，端口 DOM 定位与数值坐标使用相同边框偏移。 |
| node.detailMinScreenWidth | 数字 / 120 | 节点屏幕宽度小于此值时切换为简框。 |
| node.detailMinScreenHeight | 数字 / 64 | 节点屏幕高度小于此值时切换为简框；宽或高任意一项低于阈值即简化。 |
| propertyWindow | 对象 | 属性浮窗每次打开时的几何参数。 |
| propertyWindow.preferredWidth | 数字 / 360 | 初次打开的期望宽度，实际宽度受可见工作区限制。 |
| propertyWindow.preferredHeight | 数字 / 560 | 初次打开的期望高度，实际高度受可见工作区限制。 |
| propertyWindow.minWidth | 数字 / 240 | 浮窗手动缩放的期望最小宽度；可用区域更小时按区域收缩。 |
| propertyWindow.minHeight | 数字 / 160 | 浮窗手动缩放的期望最小高度；可用区域更小时按区域收缩。 |
| propertyWindow.gap | 数字 / 12 | 浮窗与工作区可见边界的目标间距，小区域下自动缩小。 |
| sidebar | 对象 | 搜索与设置侧栏的宽度参数。 |
| sidebar.width | 数字 / 260 | 面板初始宽度。 |
| sidebar.minWidth | 数字 / 180 | 手动调节宽度的下限。 |
| sidebar.maxWidth | 数字 / 480 | 手动调节宽度的上限。 |
| sidebar.canvasReserve | 数字 / 400 | 调节侧栏宽度时为其余界面预留的横向空间。 |
| sidebar.step | 数字 / 20 | 左右方向键每次调节的宽度。 |
| canvas | 对象 | 画布视口及网格参数。 |
| canvas.fitPadding | 数字 / 0.18 | 打开文档时 fitView 的留白参数。 |
| canvas.searchPadding | 数字 / 0.8 | 点击搜索结果定位节点时 fitView 的留白参数。 |
| canvas.overviewMaxZoom | 数字 / 1 | 全貌视图计算时的倍率上限；实际最小缩放按完整图边界与画布尺寸动态计算。 |
| canvas.maxZoom | 数字 / 2 | 画布最大缩放倍率。 |
| canvas.gridGap | 数字 / 24 | 背景网格点的间距参数。 |
| canvas.gridSize | 数字 / 1 | 背景网格点的尺寸参数。 |
| canvas.minGridScreenGap | 数字 / 8 | 网格点的屏幕间距下限，低于时停止绘制背景网格。 |
| canvas.connectionRadius | 数字 / 32 | React Flow 连线目标的吸附半径，靠近可连接端口时匹配目标。 |
| port | 对象 | 端口显示几何与交互热区参数。 |
| port.size | 数字 / 12 | 端口圆点直径及预计算 Handle 宽高，两种详细程度共用同一尺寸。 |
| port.hitPadding | 数字 / 8 | 透明命中区在端口圆点四周扩大的距离；保持圆点与连线锚点原有尺寸。 |
| defaultPortColor | 字符串 / #9ca3af | 端口颜色和类型颜色都为空时采用的灰色。 |
| settingsPollMs | 数字 / 1000 | 上次配置读取结束后到下次读取前的等待时间，单位毫秒。 |
| product | 对象 | 前端产品名称和字母标记。 |
| product.name | 字符串 / Feelorder | 工具栏与欢迎页展示的名称。 |
| product.mark | 字符串 / F | 工具栏与欢迎页展示的字母标记。 |

nodeGeometry 使用标题宽度、左右端口名称宽度及端口数量共同计算尺寸。浮窗的实际位置和尺寸在打开时计算，关闭后丢弃。

## messages.json：前端文案资源

根对象每个键对应一个字符串，由 src/resources/messages.ts 的 text(key) 查询。下表列出全部现有键及职责。addPortLabel 的 {direction}、removePortLabel 的 {name} 由调用组件替换；其他条目按原始字符串使用。

| 键 | 当前文案 | 职责 |
| --- | --- | --- |
| message001 | 拖动端口建立连接，点击模块编辑属性。 | 状态栏初始操作提示 |
| message002 | 文档已保存。 | 保存成功反馈 |
| message003 | 类型不匹配 | 不匹配连线上的标签 |
| message004 | 已建立连接。 | 连接成功反馈 |
| message005 | 新模块 | 新增模块的初始名称 |
| message006 | 已添加模块，可在浮窗中定义名称和端口。 | 新增模块后的操作提示 |
| message007 | 已删除模块及其连接。 | 删除模块后的反馈 |
| message008 | 未保存文档 | 没有保存路径时的文档标题 |
| message009 | 打开 | 顶部打开按钮 |
| message010 | 保存 | 顶部保存按钮 |
| message011 | 另存为 | 顶部另存为按钮 |
| message012 | 关闭文档 | 顶部关闭文档按钮 |
| message013 | ＋ 添加模块 | 顶部新增模块按钮 |
| message014 | 契约图 | 画布标题 |
| message015 | 模块接口与连接关系 | 画布副标题 |
| message016 | 设计视图 | 画布视图标记 |
| message017 | 连接未建立：请连接输出与输入，并确保数据类型相同。 | 连接失败提示 |
| message018 | 拖动模块排列 · 从输出端口拖向输入端口 · Delete 删除 | 画布底部操作提示 |
| message019 | 连接属性 | 连接属性浮窗标题 |
| message020 | 已选中一条连接 | 连接选中说明 |
| message021 | 注释 | 注释折叠项标题 |
| message022 | 连接注释 | 连接注释输入标签 |
| message023 | 删除连接 | 删除连接按钮 |
| message024 |  条连接类型不匹配 | 类型不匹配数量后的文字 |
| message025 | 类型匹配正常 | 没有不匹配连线时的状态 |
| message026 | 模块 | 状态栏模块数量单位 |
| message027 | 连接 | 状态栏连接数量单位 |
| message028 | 正在处理… | 文件操作忙碌状态 |
| message029 | 未保存修改 | 文档存在修改时的状态 |
| message030 | 已保存 | 文档已保存状态 |
| message031 | 示例副本 | 尚未保存的示例副本状态 |
| message032 | 用模块与连接描述系统契约 | 欢迎页说明 |
| message033 | 打开文档 | 欢迎页打开文档按钮 |
| message034 | 打开加法器示例 | 欢迎页打开示例按钮 |
| message035 | 每个应用实例独立编辑一个文档 | 欢迎页实例管理说明 |
| message036 | 搜索模块 | 搜索框可访问性名称 |
| message037 | 搜索名称或说明… | 搜索框占位提示 |
| message038 | 输入关键词查找模块 | 查询为空时的引导 |
| message039 | 没有找到匹配的模块 | 查询无结果提示 |
| message040 | 未命名模块 | 无名称搜索结果的替代显示 |
| message041 | 侧边栏 | 活动栏可访问性名称 |
| message042 | 侧边栏宽度 | 侧栏缩放分隔条可访问性名称 |
| message043 | 扩展信息需要是 JSON 对象，例如 {"说明": "内容"}。 | 扩展字段内容不是对象时的错误 |
| message044 | JSON 格式有误，请检查引号、逗号和括号。 | 扩展字段 JSON 解析失败时的错误 |
| message045 | 扩展字段 | 扩展字段折叠标题 |
| message046 | 扩展字段 JSON | 扩展字段编辑框可访问性名称 |
| message047 | 应用扩展字段 | 提交扩展字段按钮 |
| message048 | 模块属性 | 模块属性浮窗内标题 |
| message049 | 已选中 | 选中状态标记 |
| message050 | 模块名称 | 模块名称输入标签 |
| message051 | 契约说明 | 模块注释输入标签 |
| message052 | 模块标识 | 模块标识折叠标题 |
| message053 | 输入端口 | 输入端口分组标题 |
| message054 | 输出端口 | 输出端口分组标题 |
| message055 | 输入 | 添加端口标签中的输入方向名称 |
| message056 | 输出 | 添加端口标签中的输出方向名称 |
| message057 | 端口名称 | 端口名称输入框标签 |
| message058 | 数据类型 | 端口类型选择框标签 |
| message059 | 颜色与注释 | 颜色及注释折叠标题 |
| message060 | 端口注释 | 端口注释输入标签 |
| message061 | 描述端口含义 | 端口注释占位提示 |
| message062 | 端口颜色 | 端口颜色输入标签 |
| message063 | 不指定颜色（使用默认数据类型颜色） | 清除端口覆盖色按钮 |
| message064 | 删除模块及其连接 | 删除模块按钮 |
| message065 | 详细设置 | 属性浮窗标题及可访问性名称 |
| message066 | 关闭详细设置 | 浮窗关闭按钮标签 |
| message067 | 调整浮窗大小 | 浮窗缩放按钮标签 |
| message068 | 拖动调整大小，方向键微调 | 浮窗缩放按钮提示 |
| message069 | 未知类型 | 节点端口找不到类型时的提示 |
| message070 | 未命名 | 节点无名称时的替代显示 |
| message071 | 请通过 npm run tauri dev 启动桌面应用。浏览器预览无法访问本机配置和文档。 | 缺少 Tauri 环境时的启动提示 |
| message072 | 正在加载本机配置… | 配置首次加载提示 |
| message073 | 需要 SettingsProvider | 配置上下文缺失的内部错误 |
| message074 | 需要 ThemeProvider | 主题上下文缺失的内部错误 |
| addPortLabel | 添加{direction}端口 | 添加端口按钮的可访问性名称，direction 替换为输入或输出 |
| noTypesForPort | 文档尚未定义数据类型，暂时无法添加端口。 | 无类型时的新增端口禁用说明及操作层提示。 |
| removePortLabel | 删除端口 {name} | 删除端口按钮的可访问性名称，name 替换为端口名称 |

## .feelorder：容器内部四份 JSON

ZIP 根条目为 modules.json、connections.json、layout.json、types.json，各文件分别以 modules、connections、layout、types 数组为根字段。Rust 读入后聚合，前端编辑后交还 Rust 分拆保存。

打开及保存执行格式检查、引用有效性检查。连接两端 typeId 不一致时保留连接，由界面显示提示。下列字段表与文档格式设计保持一致。

## modules.json 字段

| 字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| modules | 数组 | 文档中的全部模块。每个元素对应一个模块。 |
| modules[].parentId | 字符串 | 所属封装模块 ID，空字符串表示根图。 |
| modules[].subgraph | 布尔值 | true 为封装模块，false 为普通模块。 |
| modules[].id | 字符串 | 模块唯一标识。创建时随机生成并检查不重复，用户不可修改。重命名或移动不改变此标识。 |
| modules[].name | 字符串 | 模块显示名称，例如“加法器”。 |
| modules[].comment | 字符串 | 单独保存的模块注释，用自然语言说明模块用途和行为。 |
| modules[].extensions | 对象 | 模块扩展信息，默认值为 {}，供用户自行添加、编辑和删除字段。 |
| modules[].inputs | 数组 | 输入端口集合，显示在模块左侧；没有输入时为空数组。 |
| modules[].outputs | 数组 | 输出端口集合，显示在模块右侧；没有输出时为空数组。 |

inputs 和 outputs 中每个端口对象使用相同字段。以下路径中的 `*puts` 代表 `inputs` 或 `outputs`：

| 端口字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| modules[].*puts[].id | 字符串 | 端口稳定标识，连接通过它指定端口。 |
| modules[].*puts[].name | 字符串 | 端口显示名称，例如加法器的输入 a、b 和输出 sum。 |
| modules[].*puts[].typeId | 字符串 | 引用 types.json 中某个类型的 id，表示该端口的数据类型。 |
| modules[].*puts[].color | 字符串 | 端口显示颜色；有值时覆盖其数据类型颜色，空字符串时继承类型颜色。 |
| modules[].*puts[].comment | 字符串 | 端口注释，说明此输入或输出的含义。 |
| modules[].*puts[].extensions | 对象 | 端口扩展信息，默认值为 {}，供用户自行添加、编辑和删除字段。 |

输入输出由端口所在数组决定。注释使用 JSON 字符串保存。

## connections.json 字段

| 字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| connections | 数组 | 全部连接，每个元素对应一条连接。 |
| connections[].scopeId | 字符串 | 所属子图 ID，空字符串表示根图。 |
| connections[].id | 字符串 | 此连接的标识，用于区分不同连接。 |
| connections[].from | 对象 | 连接来源，即输出端口所在的一端。 |
| connections[].from.moduleId | 字符串 | 来源模块的 id。 |
| connections[].from.portId | 字符串 | 来源模块 outputs 中被连接端口的 id。 |
| connections[].to | 对象 | 连接目标，即输入端口所在的一端。 |
| connections[].to.moduleId | 字符串 | 目标模块的 id。 |
| connections[].to.portId | 字符串 | 目标模块 inputs 中被连接端口的 id。 |
| connections[].comment | 字符串 | 连接注释，说明这条连接的含义。 |

连接从输出端口指向输入端口。两端 typeId 相同即类型匹配。

## layout.json 字段

| 字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| layout | 数组 | 模块的位置记录集合。 |
| layout[].moduleId | 字符串 | 此位置所属模块的 id，引用 modules.json。 |
| layout[].position | 对象 | 模块在画布上的二维位置。 |
| layout[].position.x | 数字 | 模块在画布坐标系中的横坐标。 |
| layout[].position.y | 数字 | 模块在画布坐标系中的纵坐标。 |

布局只保存模块位置。

## types.json 字段

| 字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| types | 数组 | 文档使用的数据类型集合。 |
| types[].id | 字符串 | 类型标识，端口通过 typeId 引用。类型匹配以此标识为准。 |
| types[].name | 字符串 | 用户定义的类型名称，例如 float、int16、string、Animal。 |
| types[].color | 字符串 | 类型显示颜色；空字符串表示使用默认灰色。 |
| types[].extensions | 对象 | 类型扩展信息，默认值为 {}，供用户自行添加、编辑和删除字段。 |

类型的固定字段为 id、name、color 和 extensions。类型匹配依据为端口的 typeId 相等。extensions 保存用户自定义信息，内部字段均为可选项，用户可自行添加、编辑和删除。

### 类型扩展示例

以计算机基本数据类型 uint8 为例：

```json
{
  "id": "type-uint8",
  "name": "uint8",
  "color": "",
  "extensions": {
    "kind": "integer",
    "bits": 8,
    "signed": false,
    "comment": "0..255"
  }
}
```

该示例的扩展字段含义如下：

| 字段 | JSON 类型 | 具体含义 |
| --- | --- | --- |
| types[].extensions.kind | 字符串 | 示例中的类型分类，integer 表示整数。 |
| types[].extensions.bits | 数字 | 示例中的位宽，8 表示八位。 |
| types[].extensions.signed | 布尔值 | 示例中的符号属性，false 表示无符号。 |
| types[].extensions.comment | 字符串 | 示例中的类型说明，此处记录取值范围。 |

扩展信息供用户描述类型；连接匹配统一使用 typeId。


## 前后端命令与 JSON 载荷

前端使用 invoke(command, args)，参数对象使用下表键名。成功返回 JSON 值；Rust 返回错误字符串时 invoke 拒绝，文件操作经 show_error 显示，设置错误显示在配置界面。

| 命令 | 参数 | 成功结果 | 职责 |
| --- | --- | --- | --- |
| settings_read | 空对象或省略 | 完整 settings.json 对象 | 读取、补齐并验证本机配置。 |
| settings_update | { patch } | 完整 settings.json 对象 | 合并当前设置修改，或恢复默认值。 |
| document_open | { example } | { document, path, warnings } 或 null | 打开用户文件或内置示例。用户取消返回 null。 |
| document_save | { document, saveAs } | { path, warnings } 或 null | 保存当前文档或另存为；用户取消返回 null。 |
| confirm_discard | 空对象或省略 | 布尔值 | 显示放弃未保存修改的确认框。true 表示确认，false 表示取消。 |
| show_error | { message } | null | 记录前端来源错误并显示原生错误框。 |
| log_frontend | { level, message } | null | 由 Rust 将前端日志写入当前实例日志。 |

### 参数字段

| 字段路径 | JSON 类型 | 含义 |
| --- | --- | --- |
| settings_update.patch | 对象 | 设置更新请求，reset 与 values 均须存在。 |
| settings_update.patch.reset | 布尔值 | true 从 defaults 恢复默认值，false 应用 values 中列出的设置修改。 |
| settings_update.patch.values | 对象 | 设置键与字符串值组成的修改内容；恢复默认时传空对象。 |
| settings_update.patch.values.<key> | 字符串 | 写入本地配置 values.<key> 的新选项；示例为 {"patch":{"reset":false,"values":{"theme":"dark"}}}。 |
| document_open.example | 布尔值 | true 读取 document.example 指定资源；false 打开系统文件选择框。 |
| document_save.document | 对象 | 前端当前聚合文档，结构见下表。 |
| document_save.saveAs | 布尔值 | true 打开保存对话框；false 优先使用当前打开路径。当前没有路径时也打开对话框。 |
| show_error.message | 字符串 | 原生错误框正文，同时作为日志消息。 |
| log_frontend.level | 字符串 | 日志级别，当前前端异常使用 error。 |
| log_frontend.message | 字符串 | 错误内容、异常栈或其他待记录文字。 |

### 文档结果与聚合对象

| 字段路径 | JSON 类型 | 含义 |
| --- | --- | --- |
| document_open 结果的 document | 对象 | 通过检查的聚合文档。 |
| document_open 结果的 path | 字符串 | 用户打开文件的完整路径；内置示例返回空字符串，表示副本尚未指定保存位置。 |
| document_save 结果的 path | 字符串 | 本次成功保存的完整路径。 |
| document_open 结果的 warnings | 字符串数组 | 已成功打开文档时的附带诊断；当前记录日志写入失败，正常为空数组。前端仍接收文档与路径。 |
| document_save 结果的 warnings | 字符串数组 | 已成功保存文档时的附带诊断；正常为空数组。前端仍更新保存路径并清除未保存标记。 |
| document_open / document_save 结果的 warnings[] | 字符串 | 一条日志写入错误说明，前端状态栏展示。 |
| document.modules | 数组 | modules.json 的 modules 数组，字段含义见对应文件表。 |
| document.connections | 数组 | connections.json 的 connections 数组。 |
| document.layout | 数组 | layout.json 的 layout 数组。 |
| document.types | 数组 | types.json 的 types 数组。 |
| document.fileRoots | 对象 | 后端随文档携带的根级额外字段集合，四个主数组独立存放，前端整体传回。 |
| document.fileRoots.modules | 对象 | modules.json 根级额外字段对象。读取时移出 modules 主数组，保存时重新填入 document.modules。 |
| document.fileRoots.connections | 对象 | connections.json 根级额外字段对象。读取时移出 connections 主数组，保存时重新填入 document.connections。 |
| document.fileRoots.layout | 对象 | layout.json 根级额外字段对象。读取时移出 layout 主数组，保存时重新填入 document.layout。 |
| document.fileRoots.types | 对象 | types.json 根级额外字段对象。读取时移出 types 主数组，保存时重新填入 document.types。 |

fileRoots 是命令载荷中的保留信息，写入 ZIP 时仍生成四个根文件。前端编辑使用 document 的四个数组；fileRoots 中不重复携带主数组，保存时向各根对象填入当前四个数组。

## 日志 JSON 行字段

日志位于 appDataDir()/logs/。文件扩展名为 .log，内容逐行追加独立 JSON 对象。文件名使用启动时 Unix 纳秒时间戳与进程标识组成，保留每次启动的文件。

| 字段 | JSON 类型 | 职责与实际内容 |
| --- | --- | --- |
| time | 字符串 | 该条记录产生时的 Unix 纳秒时间戳与进程 ID，以连字符连接。 |
| source | 字符串 | 来源标识：frontend 或 backend。 |
| level | 字符串 | 日志级别；当前使用 info、error，前端日志命令按参数传递。 |
| message | 字符串 | 事件内容，如应用启动、文件打开保存路径、异常消息或异常栈。 |

Storage::record 统一写入并刷新。前端未捕获错误与 Promise 拒绝通过 log_frontend 提交；show_error 同时记录错误。log_frontend 的日志写入失败作为命令错误返回。打开和保存中的日志失败放入成功结果的 warnings 数组；show_error 写日志失败时输出诊断并继续展示原始错误。

## 子图层级与显示字段

以下文档字段同时用于 document_open 返回值与 document_save 的 document 参数；具体引用规则见文档格式设计的子图封装部分。

| 字段 | JSON 类型 | 职责与含义 |
| --- | --- | --- |
| document.modules[].parentId | 字符串 | 所属封装模块 ID；空字符串为根图。 |
| document.modules[].subgraph | 布尔值 | true 表示提供内部子图的封装模块。 |
| document.connections[].scopeId | 字符串 | 连线所在子图的封装模块 ID；空字符串为根图。 |
| subgraph | 对象 | editor-ui.json 中的子图视图几何配置。 |
| subgraph.interfaceGap | 数字 | 左右接口与直属模块边界的水平间隔，单位为画布逻辑像素。 |
| subgraph.emptyWidth | 数字 | 空子图安排左右接口时使用的内部区域宽度，单位为画布逻辑像素。 |
| subgraph.emptyHeight | 数字 | 空子图安排接口垂直中心时使用的内部区域高度，单位为画布逻辑像素。 |
| subgraphDefaultName | 字符串 | 新建封装模块的默认显示名称。 |
| wrapSelection | 字符串 | 封装所选操作按钮文案。 |
| unwrapSelection | 字符串 | 解封装操作按钮文案。 |
| enterSubgraph | 字符串 | 子图进入操作的按钮文案及无障碍名称。 |
| subgraphBadge | 字符串 | 封装模块标题中的入口标签。 |
| rootGraph | 字符串 | 根图导航按钮文案和层级导航名称。 |
| subgraphInput | 字符串 | 子图左侧输入接口标题。 |
| subgraphOutput | 字符串 | 子图右侧输出接口标题。 |
| subgraphInterfaces | 字符串 | 编辑当前封装模块接口的按钮文案。 |
| wrappedModules | 字符串 | 封装完成后的状态通知。 |
| unwrappedModules | 字符串 | 解封装完成后的状态通知。 |

层级导航、选择集合、左右接口虚拟身份和计算得到的接口位置仅保存在当前前端会话中。切换层级不修改文档。持久化内容为四个 JSON 数组中的真实模块、连线、坐标和类型。

## 数据类型编辑文案

以下字段属于 src/resources/messages.json，类型均为字符串。类型编辑继续使用现有 types.json 字段及 document_save 命令，引用统计只保存在前端内存中。

| 字段 | JSON 类型 | 职责与含义 |
| --- | --- | --- |
| dataTypes | 字符串 | 工具栏数据类型入口与管理浮窗标题。 |
| addDataType | 字符串 | 新增类型按钮文案。 |
| unnamedDataType | 字符串 | 类型名称为空时的目录显示文字。 |
| emptyDataTypes | 字符串 | 文档类型目录为空时的引导文字。 |
| dataTypeName | 字符串 | 类型名称输入框标签。 |
| dataTypeColor | 字符串 | 类型颜色折叠区标题和颜色输入框无障碍名称。 |
| defaultTypeColor | 字符串 | 清空类型颜色、采用默认灰色的操作文案。 |
| dataTypeId | 字符串 | 类型稳定 ID 的只读展示区标题。 |
| dataTypeUsage | 字符串 | 类型引用数量提示，{count} 替换为整份文档引用此类型的端口数量。 |
| dataTypeInUse | 字符串 | 类型被引用而无法删除时的提示。 |
| deleteDataType | 字符串 | 删除未引用类型的按钮文案。 |
| newDataTypeName | 字符串 | 新建类型的默认显示名称。 |

## 连线绘制与裁剪配置

| 字段 | JSON 类型 | 职责与含义 |
| --- | --- | --- |
| canvas.maxEdgePixelRatio | 数字 | editor-ui.json 中连线位图的设备像素比例上限。实际采用设备比例与此值的较小值，缓冲宽高为窗口逻辑尺寸乘该比例后向上取整。 |

| canvas.edgeClipPadding | 数字 | 曲线裁剪区域在窗口四周扩出的逻辑像素数，实际显示面仍裁剪到窗口边界。 |
| canvas.edgeClipTolerance | 数字 | 边界细分的屏幕坐标容差，单位为逻辑像素。细小边界片段由窗口显示面执行最终裁切。 |
| canvas.edgeClipMaxDepth | 数字 | 单条曲线在边界处细分的最大深度，限制计算量。 |
| canvas.edgeBackwardControlScale | 数字 | 反向水平连接的控制点偏移系数，乘水平反向距离的平方根，保持既有贝塞尔形状。 |
| canvas.edgeHitWidth | 数字 | 详细连线透明命中路径的宽度，单位为窗口逻辑像素。 |
| canvas.edgeStrokeWidth | 数字 | 普通连线在画布坐标中的线宽，显示时乘缩放倍率。 |
| canvas.selectedEdgeStrokeWidth | 数字 | 选中连线在画布坐标中的线宽，同时用于键盘焦点细线的窗口像素线宽。 |
| canvas.edgeLabelSize | 数字 | 类型不匹配连线的提示文字大小，单位为窗口逻辑像素。 |
| connectionHitLabel | 字符串 | messages.json 中连线右键编辑入口的无障碍名称，{id} 替换为连接 ID。 |
