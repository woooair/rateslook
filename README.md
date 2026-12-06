# RatesLook — Cloudflare Pages 静态站部署包

汇率 / 费率参考工具与比价门户，纯静态、无后端、无 CDN 依赖，可直接部署到 Cloudflare Pages。

## 一、目录结构

```
rateslook-site/
├── index.html                     # 首页（换算器 + 货币对 + 工具/长文卡片 + FAQ）
├── converter.html                 # 货币换算器（双向兑换 + 逆汇率，可用）
├── rates.html                     # 80 种货币对 USD 参考汇率表（含逆汇率）
├── transfer-calculator.html       # 汇款成本计算器（费用/边际/到账额/总成本%，可用）
├── margin-calculator.html         # 汇率边际分析器（报价 vs 参考价差额，可用）
├── budget-converter.html          # 旅行预算换算与分类拆分（可用）
├── tip-calculator.html            # 小费与账单分账（可用）
├── purchasing-power.html          # 购买力/通胀侵蚀计算器（可用）
├── salary-converter.html          # 薪资换汇 + 生活成本比（可用）
├── daily-budget.html              # 每日/每人旅行预算拆分（可用）
├── recurring-transfer.html        # 定期汇款年度成本规划（可用）
├── savings-interest.html           # 存款复利利息估算（可用）
├── provider-comparison.html      # 两家汇款方到账额对比（可用）
├── cash-card-comparison.html      # 境外现金 vs 卡片费用估算（可用）
├── atm-withdrawal-planner.html    # ATM 取现次数与手续费规划（可用）
├── spread-calculator.html         # 两报价价差与更优报价对比（可用）
├── allocation-splitter.html       # 总额分三桶百分比拆分换算（可用）
├── annual-savings.html             # 两家提供方年度费用/节省对比（可用）
├── card-fee-breakdown.html        # 境外卡 FX/固定/ATM 费拆分（可用）
├── money-transfer.html            # 国际汇款成本对比页
├── best-remittance-services.html # 汇款渠道测评长文
├── send-money-abroad-guide.html   # 跨境汇款八步指南长文
├── travel-money-guide.html        # 境外用卡/现金/ATM 指南长文
├── how-exchange-rates-work.html   # 汇率原理科普长文
├── remittance-corridors.html      # 分区域汇款渠道/成本/到账方式长文
├── read-a-transfer-quote.html     # 如何读懂汇款报价长文
├── money-transfer-scams.html     # 汇款诈骗与红旗信号长文
├── cards-cash-abroad.html         # 旅行卡/借记卡/现金/ATM 对比长文
├── send-money-family-guide.html  # 给家人汇款实操指南长文
├── currency-by-region.html        # 按区域浏览世界币种索引页
├── mid-market-rate.html           # 中间价含义与报价对比长文
├── cheapest-way-to-send-money.html# 最便宜汇款方式对比长文
├── foreign-transaction-fees.html  # 境外手续费类型与降本指南长文
├── travel-currency-tips.html      # 首次出境现金/卡/ATM 建议长文
├── interest-rates.html            # 利率与汇率关系指南页
├── glossary.html                  # 外汇与汇款术语表（38 条）
├── guides.html                    # 币种指南索引
├── guide-*.html                   # 22 个币种旅行与资金指南页
├── 174 个币种兑换页                # usd-eur、inr-usd、aud-eur、eur-pln 等 SEO 落地页
├── about / contact / privacy / terms / disclaimer / 404.html
├── assets/
│   ├── css/style.css
│   ├── js/rates.js                # 80 种货币基准汇率（内嵌兜底，改这里同步 build_site.py）
│   ├── js/main.js                 # 换算器与 16 个工具、实时拉取/回退、表格渲染逻辑
│   └── favicon.svg
├── ads.txt                        # AdSense 广告商校验文件（过审后填发布商 ID）
├── _redirects                     # Cloudflare Pages 重定向规则
├── robots.txt
└── sitemap.xml
```

共 **239 个页面**、**80 种货币**、**16 个可用工具**、**13 篇长文/指南**（174 个币种兑换页、22 个币种指南页、38 条术语）。生成脚本在上级目录 `build_site.py`，新增币种/工具/页面后运行 `python3 build_site.py` 即可重建全站。所有工具均为纯前端真实计算，输入即出结果，无后端依赖。

### SEO 与结构化数据
- 每个页面注入 `<title>`、meta description、canonical、`og:url`、Open Graph 与 Twitter summary card、`robots index,follow`、`theme-color`。
- JSON-LD 按页面类型生成：首页 `WebSite` + `Organization`；工具页 `WebApplication` + `Offer`；文章页 `Article`；正文 `<details>` FAQ 自动抽取为 `FAQPage`。
- `sitemap.xml` 含每页 `<loc>`、`<lastmod>`（当天日期）与 `changefreq weekly`；`robots.txt` 放行抓取并指向站点地图。

### 实时汇率与自动回退
- 页面加载时，`main.js` 会从公开接口 `https://open.er-api.com/v6/latest/USD` 拉取以美元为基准的参考汇率；成功后换算器、热门对表、全量汇率表同步刷新。
- 接口失败、超时（6 秒）或返回无效值时，自动回退到 `rates.js` 内嵌的基准汇率表，页面不会报错或留空；页眉状态条会标注当前是“实时来源”还是“基准参考汇率”。
- 只采纳本站已收录、有限且为正的币种；接口缺失的币种继续使用基准值。这些仍是参考信息，不是交易报价。

## 二、部署到 Cloudflare Pages（两种方式）

### 方式 A：Dashboard 直接上传（最快，无需 Git）
1. 登录 Cloudflare Dashboard → Workers & Pages → Create → Pages → **Upload assets**。
2. 把本文件夹内**全部文件**拖入上传区（保留 `assets/` 目录结构）。
3. 项目名填 `rateslook`，构建命令留空，构建输出目录留空，点击 **Deploy**。
4. 部署完成后在 **Custom domains** 绑定 `rateslook.com`，按提示在域名 DNS 处接入 Cloudflare。

### 方式 B：Git 连接
1. 把本目录推送到 GitHub/GitLab 仓库。
2. Pages → Connect to Git → 选仓库；Framework 选 **None**，Build command 留空，Output directory 填 `/`（或仓库内站点目录相对路径）。
3. 每次推送自动发布。

## 三、AdSense 接入（审核通过后）
1. 先保证站点公开可访问、内容完整、隐私政策/条款/免责页齐全，再提交 AdSense 审核。
2. 打开任意 HTML，头部注释块中把 `ca-pub-XXXXXXXXXXXXXXXX` 替换为你的发布商 ID，取消注释放开脚本标签。
3. 页面里的 `.adsense-slot` 占位区块：替换为你在 AdSense 后台创建的展示广告 / 信息流广告代码。
4. 把根目录 `ads.txt` 里的 `ca-pub-XXXXXXXXXXXXXXXX` 替换为同一个发布商 ID，并确认它可通过 `https://rateslook.com/ads.txt` 访问。
5. 合规要点：本站只做**参考汇率与对比信息**，不做交易、不做投资建议；金融类页面必须保留免责声明，不要写“保本、最优汇率、必赚”等承诺话术，否则有封号风险。

## 四、域名与重定向
- `_redirects` 已配置 `www.rateslook.com → rateslook.com` 的 301。
- 若后续把 `ratestool.com`、`rateslook.cn` 接入，在 `_redirects` 按注释示例追加 301 规则即可。
- 建议在域名注册商处把 `www` 与裸域都接入 Cloudflare，避免权重分散。

## 五、更新汇率数据
1. 改 `assets/js/rates.js` 中 `CURRENCIES` 的 `per 1 USD` 值；如需重新生成全部长尾页，同步改上级目录 `build_site.py` 的 `CUR` 后运行：
   ```bash
   python3 build_site.py
   ```
2. 当前汇率为**示意参考值**，不是实时行情；上线前请明确这一定位，并在页面保留“非交易报价、以银行/汇款方最终报价为准”的提示。

## 六、重要说明
- 域名、代码本身不保证收入；AdSense 收益取决于自然流量规模、流量地区、广告合规与内容质量。
- 新站通常需要数月收录与长尾积累，不要做薄内容采集或批量 AI 垃圾页，以免影响审核与排名。
- 联系邮箱在 `contact.html` 中配置；静态站没有后端表单，如需留言功能需另接表单服务。
