# resume-tailer
<div align="center">

# ✂️ ResuCraft · 本地 JD 简历定制工作台

**对齐 JD 关键词 · 坚持真实不编造 · 红绿对比审阅 · A4 实时预览**

![Node](https://img.shields.io/badge/Node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-docx%20解析-3776AB?style=flat-square&logo=python&logoColor=white)
![Mode](https://img.shields.io/badge/演示模式-免%20API%20Key-7C3AED?style=flat-square)
![Privacy](https://img.shields.io/badge/本地运行-127.0.0.1-0EA5E9?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

> 一个跑在自己电脑上的轻量级可视化简历定制工具：把「全量母版简历」和「目标岗位 JD」放进去，逐条审阅改写建议，只采纳你认可且真实的内容。

</div>

---

## 📌 目录

- [核心亮点](#-核心亮点)
- [界面一览](#-界面一览)
- [快速开始](#-快速开始)
- [使用流程](#-使用流程)
- [系统架构](#-系统架构)
- [模型引擎配置](#-模型引擎配置)
- [数据存储与目录结构](#-数据存储与目录结构)
- [隐私与安全说明](#-隐私与安全说明)
- [常见问题 FAQ](#-常见问题-faq)

---

## ✨ 核心亮点

| 特性 | 说明 |
| --- | --- |
| 🆓 **免 Key 演示模式** | 不配置任何 API Key 即可载入示例简历与 JD，完整体验「诊断 → 对比 → 预览 → 导出」全流程 |
| 🛡️ **真实红线** | 绝不编造不存在的公司、项目、时间、技能或数字；JD 缺口只单独标出提醒，不偷偷写进简历 |
| 🔴🟢 **红绿 Diff 审阅** | 逐条展示原文、改写建议、修改理由与面试防穿帮提示，支持采纳 / 还原 / 手动编辑 / 局部微调 |
| 💬 **真实数据追问** | 缺少量化指标时主动反问，填入真实数字后自动融合进表述，不虚构成绩 |
| 📄 **A4 实时预览** | 紧凑 / 标准 / 宽松三档排版 + 经典石墨黑 / 商务深海蓝 / 现代靛青三套配色，一键打印为无乱码 PDF |
| 🗂️ **投递版本档案** | 按公司、岗位留存每次投递的简历版本与当时 JD，面试前复盘不弄混 |
| 🔌 **多模型兼容** | DeepSeek、Kimi、通义千问、智谱 GLM、OpenAI、本地 Ollama 及任意 OpenAI 兼容接口 |

---

## 🖼️ 界面一览

### 1. 工作台空态：三栏一体，所见即所得

左侧输入母版简历与岗位 JD，中间做诊断与逐条审阅，右侧实时渲染 A4 简历。

<p align="center">
  <img src="assets/01-welcome.png" alt="ResuCraft 工作台空态" width="960" />
</p>

### 2. 完整工作流：输入 → 诊断 → 预览联动

载入示例简历与示例 JD 后点击「开始诊断并定制改写」，三栏同步更新。

<p align="center">
  <img src="assets/02-workbench.png" alt="三栏联动工作界面" width="960" />
</p>

### 3. 匹配诊断与红绿 Diff 审阅

匹配度评分环、关键词「已命中 / 待对齐 / 缺口提醒」分组、真实数据追问卡，以及红（原文）绿（建议）逐条对比。

<p align="center">
  <img src="assets/03-diff-review.png" alt="匹配诊断与红绿 Diff 对比" width="960" />
</p>

### 4. A4 简历实时预览与导出

支持排版密度与主题配色切换，浏览器打印弹窗中「另存为 PDF」即可得到干净无乱码的成品。

<p align="center">
  <img src="assets/04-a4-preview.png" alt="A4 简历实时预览" width="760" />
</p>

### 5. AI 模型引擎设置

一键切换演示模式与真实大模型；API Key 仅保存在本机浏览器，不会写入项目文件。

<p align="center">
  <img src="assets/05-model-settings.png" alt="AI 模型引擎设置" width="520" />
</p>

---

## 🚀 快速开始

### 环境要求

- **Node.js ≥ 18**（运行本地服务）
- **Python 3**（仅解析 `.docx` 简历时需要，无需额外安装依赖包）

### 方式一：双击启动（最简单）

直接双击项目根目录的 `start.bat`，会自动启动本地服务并打开浏览器。

### 方式二：命令行启动

```bash
npm start
# 然后打开 http://127.0.0.1:3890
```

### 30 秒体验

1. 点击左栏「**载入示例简历**」
2. 切换到「**2. 目标岗位 JD**」，点击「**载入示例 JD**」
3. 点击「**✨ 开始诊断并定制改写**」
4. 在中间栏逐条审阅红绿 Diff，点击「采纳」后到右侧查看 A4 预览与导出 PDF

> 💡 如果想先零配置体验，保持右上角「演示模式（免 Key）」即可；正式使用时再打开「⚙️ 模型设置」接入真实大模型。

---

## 🧭 使用流程

```mermaid
flowchart LR
    A["📝 母版简历<br/>.docx / .md / .txt / 粘贴"] --> C["🔍 JD 拆解与关键词比对"]
    B["🎯 目标岗位 JD<br/>公司 / 岗位 / 侧重点"] --> C
    C --> D{"⚙️ 引擎模式"}
    D -->|演示模式| E["本地规则分析<br/>免 Key"]
    D -->|真实大模型| F["OpenAI 兼容 API<br/>DeepSeek / Kimi / Ollama ..."]
    E --> G["📊 匹配度 + 关键词分组"]
    F --> G
    G --> H["💬 真实数据追问<br/>只填真实数字"]
    G --> I["🔴🟢 红绿 Diff 逐条审阅<br/>采纳 / 还原 / 微调"]
    H --> I
    I --> J["📄 A4 实时预览<br/>排版与配色切换"]
    J --> K["📥 导出 PDF / MD<br/>💾 投递档案存档"]
```

### 四步上手

1. **准备母版简历**：把做过的项目、数据尽量写全，不必限制在一页内；工具会自动本地保存。
2. **粘贴目标 JD**：切到「2. 目标岗位 JD」，选择改写侧重点（综合 / 技术 / 业务 / 管理）。
3. **审阅红绿对比**：只采纳你认可且真实的内容；缺口指标在追问框填真实数字后融合。
4. **导出 PDF**：右侧确认排版，点「导出 PDF」后在打印弹窗选「另存为 PDF」并取消页眉页脚。

---

## 🏗️ 系统架构

```mermaid
flowchart TB
    subgraph Browser["🖥️ 浏览器（127.0.0.1:3890）"]
        UI["三栏工作台<br/>index.html / styles.css / app.js"]
        LS["localStorage<br/>模型配置与 API Key"]
    end

    subgraph Local["⚙️ 本地 Node 服务（server.js）"]
        API["HTTP API<br/>/api/master · /api/versions<br/>/api/analyze · /api/refine · /api/parse-file"]
        DEMO["lib/demoAnalyzer.js<br/>本地确定性分析"]
        LLM["lib/llmClient.js<br/>OpenAI 兼容客户端"]
        DOCX["scripts/extract_docx.py<br/>docx → 纯文本"]
    end

    subgraph Disk["💾 本地明文数据（data/）"]
        M["master-resume.json<br/>母版简历"]
        V["versions.json<br/>投递版本档案（最多 100 条）"]
    end

    subgraph Cloud["☁️ 可选外部服务（仅 live 模式）"]
        EXT["DeepSeek / Kimi / 通义 / 智谱 / OpenAI"]
        OLL["本地 Ollama（127.0.0.1:11434）"]
    end

    UI <--> API
    UI <--> LS
    API <--> M
    API <--> V
    API --> DOCX
    API --> DEMO
    API --> LLM
    LLM --> EXT
    LLM --> OLL
```

### 目录结构

```text
resume-tailor/
├── README.md                 # 本文档
├── package.json              # 项目元信息与启动脚本
├── start.bat                 # Windows 一键启动
├── server.js                 # 本地 HTTP 服务与文件读写 API
├── lib/
│   ├── demoAnalyzer.js       # 演示模式：本地关键词与规则分析
│   └── llmClient.js          # 真实模式：OpenAI 兼容大模型调用
├── public/
│   ├── index.html            # 三栏工作台页面
│   ├── styles.css            # 界面与 A4 打印样式
│   └── app.js                # 前端交互、Diff 审阅与实时预览
├── scripts/
│   └── extract_docx.py       # 无第三方依赖的 .docx 文本提取
├── data/                     # 运行时自动生成（明文，注意隐私）
│   ├── master-resume.json    # 母版简历原文
│   └── versions.json         # 投递版本档案
└── assets/                   # 本文档所用界面截图
```

---

## ⚙️ 模型引擎配置

点击右上角「⚙️ 模型设置」，可按需切换：

| 模式 | 适用场景 | 是否需要 Key | 数据去向 |
| --- | --- | --- | --- |
| **演示模式** | 零配置体验完整流程 | ❌ 不需要 | 全程本地，不外发 |
| **真实大模型（云端）** | 正式定制改写 | ✅ 需要对应平台 Key | 简历与 JD 发送至所选服务商 |
| **本地 Ollama** | 完全离线使用 | ❌ 不需要 | 仅本机 `127.0.0.1:11434` |

内置服务商预设：

| 预设 | Base URL | 默认模型 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| 月之暗面 Kimi | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| 阿里云通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| 智谱清言 GLM | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| 本地 Ollama | `http://127.0.0.1:11434/v1` | `qwen2.5:7b` |
| 自定义 | 任意 OpenAI 兼容接口 | 自定义 |

也可选择 `custom` 填入自建或代理的兼容接口地址。

---

## 🔐 隐私与安全说明

- **默认本地运行**：服务仅监听 `127.0.0.1:3890`，不对外网开放；演示模式全程不联网。
- **简历数据明文存储**：`data/master-resume.json` 与 `data/versions.json` 保存简历原文、联系方式、投递公司及 JD 等敏感信息，**分享或提交整个文件夹前请先清空 `data/` 目录**。
- **API Key 存储位置**：填写的 Key 以明文形式保存在浏览器 `localStorage`（键 `resucraft_api_config`），不会写入项目文件；共用电脑时请注意清理，必要时及时轮换密钥。
- **在线模式的数据外发**：启用真实云端大模型后，母版简历全文、JD 与 API Key 会经本地服务转发至对应服务商，请阅读服务商的数据政策后再使用；对隐私要求高可选本地 Ollama 或演示模式。
- **上传文件处理**：`.docx` 会短暂写入系统临时目录解析，处理完成后立即删除；当前版本暂不直接解析 PDF，建议复制文字或另存为 `.docx / .md / .txt`。

---

## ❓ 常见问题 FAQ

<details>
<summary><b>没有 API Key 能用吗？</b></summary>

可以。默认即为「演示模式（免 Key）」，使用本地确定性规则完成关键词匹配、追问提示与红绿 Diff 演示，适合先熟悉工作流；正式投递前建议接入真实大模型以获得更自然的表达。
</details>

<details>
<summary><b>为什么不能直接上传 PDF？</b></summary>

PDF 的排版解析依赖较重的外部库，本轻量版仅支持 `.docx / .md / .txt`。可在 PDF 中全选复制文字粘贴到输入框，或另存为 `.docx / .txt` 后上传。
</details>

<details>
<summary><b>导出的 PDF 有页眉页脚 / 乱码怎么办？</b></summary>

点击「📄 导出 PDF」会调用浏览器打印：在打印弹窗中选择「另存为 PDF」，取消勾选「页眉和页脚」，并确认字体为系统中文默认字体即可获得干净版本。
</details>

<details>
<summary><b>工具会自动帮我编造项目或数字吗？</b></summary>

不会。这是工具的核心设计红线：JD 缺失的能力只会进入「缺口提醒」，缺少量化数据的句子会进入「补充真实数据」追问卡，等你填入真实信息后再融合。
</details>

<details>
<summary><b>如何彻底清空我的简历数据？</b></summary>

删除 `data/master-resume.json` 和 `data/versions.json`（或清空其中内容）即可，应用会自动重建空数据。浏览器侧如曾配置模型，也请清除 `localStorage` 中的 `resucraft_api_config`。
</details>

---

<div align="center">

**ResuCraft** · 让每一句简历改动都有据可依 ✨

</div>
