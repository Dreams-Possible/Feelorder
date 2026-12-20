// 设计画布的布局与绘制参数。除倍率和比例外，尺寸以像素为单位。
export const geometry = {
    // 模块尺寸按画布坐标计算，文字和端口与模块一起缩放。
    node: {
        // 没有长名称时的最小宽度。
        minWidth: 152,
        // 标题和两端口列对齐，文字从外框向内留出 12px。
        inset: 12,
        // 双列之间保留最小阅读间隔。
        columnGap: 16,
        // 封装模块额外预留进入子图按钮的位置。
        enterWidth: 24,
        // 标题单独占一行。注释和正文为空时不增加高度。
        titleHeight: 28,
        titleFontSize: 14,
        detailFontSize: 12,
        // 名称模式放大标题，沿用原来的标题栏高度。
        overviewTitleSize: 20,
        commentLineHeight: 17,
        contentLineHeight: 18,
        textPadding: 6,
        // 正文默认容纳约 48 个等宽字符，超过后向下换行，不限制行数。
        contentWidth: 384,
        portCommentWidth: 120,
        // 端口中心距大于 20px 的抓取区域，避免相邻行争抢点击。
        rowHeight: 24,
        portPadding: 4,
        // 节点挂载前估算中英文名称宽度，不依赖 DOM 测量。
        wideChar: 14,
        narrowChar: 8,
        // 定位圆心和计算外高使用相同的边框厚度。
        borderWidth: 1,
        fontSize: 13,
    },

    // 属性浮窗跟随编辑区大小调整，空间不足时优先保证窗口可见。
    propertyWindow: {
        // 首次打开属性窗时的宽度。
        preferredWidth: 320,
        // 手动缩小时保留表单所需的宽度。
        minWidth: 240,
        // 手动缩小时保留标题和部分表单的高度。
        minHeight: 160,
        // 浮窗与编辑区边缘之间的留白。
        gap: 12,
    },

    // 画布缩放、交互和连线绘制参数。
    canvas: {
        // 从大到小依次显示完整内容、模块名称和概览。低于 10% 才合并过小的子模块。
        fullZoom: 0.6,
        titleZoom: 0.3,
        childZoom: 0.1,
        // 远景中至少留出五个汉字的宽度和两倍字高，否则由父模块代表。
        summaryFontSize: 12,
        minChildWidth: 60,
        minChildHeight: 24,
        // 查看全图时在内容周围留出的空间比例。
        fitPadding: 0.18,
        // 手动放大的最高倍率。
        maxZoom: 2,
        // 背景网格间距，连续添加模块时也按此距离错开。
        gridGap: 24,
        // 传给画布背景组件的网格点尺寸。
        gridSize: 1,
        // 拖动连线时查找附近端口的半径。
        connectionRadius: 8,
        // 自动定位时最多放大到原始尺寸。
        overviewMaxZoom: 1,
        // 允许大图缩小到原尺寸的百分之一，避免默认下限裁掉外围模块。
        minZoom: 0.01,
    },

    // 端口定位和连线端点共用同一尺寸。
    port: {
        // 端口圆点的直径。
        size: 10,
    },

    // 子图的输入和输出接口分别放在内容两侧。
    subgraph: {
        // 内嵌模块与边框之间留出端口的接线空间。
        padding: 24,
        // 独立进入时，左右端子与内部模块之间的距离。
        interfaceGap: 180,
        // 空子图为后续模块预留的宽度。
        emptyWidth: 600,
        // 空子图用来确定接口垂直中心的高度。
        emptyHeight: 240,
    },
};
