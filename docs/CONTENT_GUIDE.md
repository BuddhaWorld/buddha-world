# 制作与恢复

底本固定在 content/sutras/dizang-jing/chapters/01-daolitian/source/T13n0412.xml。保留完整原始文件头和校勘。导入只取第一品，正文选择校订读法；略去校勘注，不混入异文或其他品。

| 阶段 | 输入 | 命令 | 产物与通过条件 |
| --- | --- | --- | --- |
| 导入、分句与角色标注 | 保存的底本、脚本中已核对的引语角色 | npm run content:import | scripture.json、source/chapter.txt；全文拼回无差异 |
| 原文检查 | 底本、分句、原句位置 | npm run content:validate | review/content-validation.json；哈希、逐字覆盖、顺序、标识全部通过 |
| 分镜、事件与资产 | scenes.json、events.json、资产登记 | 修改配置后 npm run scene:validate | review/scene-validation.json；引用、坐标、镜头、人物与资源存在 |
| 场景装配 | 配置、模型、渲染模块 | npm run dev | 实际场景可显示、观察、移动和逐句推进 |
| 状态检查 | 经句与对话模块 | npm test | 任意经句直接进入、回退、恢复一致 |
| 生产构建 | 所有源文件 | npm run build | dist 中的静态站点，类型检查通过 |
| 浏览器检查 | 生产构建 | npm run test:e2e | work/browser-report.json 与 work/screenshots；检查交互、中文和窄屏 |
| 发布 | 验证过的构建与源码提交 | 网站插件的源码保存、打包、私有发布流程 | 发布成功返回网址，保留提交与部署标识 |

统一执行 `npm run pipeline`；重跑示例：`npm run pipeline -- --chapter=dizang-01 --stage=content`。支持阶段为 import、content、scenes、test、build、browser。日志在 work/pipeline.jsonl。失败会停止下游步骤；修复输入后从失败阶段继续。

底本修改后必须重新导入、审阅角色和分句、校验、构建及浏览器检查；只修改场景则重跑场景校验、构建和浏览器检查。校验命令会拒绝与当前底本不一致的生成产物。审阅报告记录源文件与分句哈希，旧哈希即旧审阅。

经句标识由底本段落标识和字偏移构成；每屏关联原句、段落、原文行号、角色、事件与场景。分屏可以打断长句，但不能改字、补字或删掉引号。往昔人物的引语单独标注，叙述部分仍归佛陀讲述。

新增经文时建立独立 manifest、来源和章节数据，复用同一类型和状态模块。不要直接把台词写进界面组件。

全经人物图谱以同一保存底本为准。`npm run cast:build` 重建十三品正文索引和人物数据；设计输入为 `content/art-reference/cast-design.json`，产物为 `full-sutra.json` 和 `cast.json`。人物身份、精确引文、独立图集位置通过 `npm test` 检查；浏览器图谱、消息框与往昔之门用 `npm run test:cast` 检查。图谱收录全经不等于完成全经逐句叙事。白话讲解单独保存在各品 `explanations.json`，不得写入经文原文。


全经当前接入十三品、八百四十九屏与九十七个场景配置。`npm run chapters:validate` 验证全部原文覆盖、角色、镜头、事件、白话、保存与恢复；第一品导入仍只处理第一品。显示层统一简体，底本繁体不改。故事字幕在 `story-films.json` 关联经句标识，`tests/story-scripture.test.ts` 核验逐字一致。第五品图像清单为 `content/art-reference/hell-scenes.json`，提示词与最终哈希存 `docs/HELL_ASSET_PROMPTS.json`；`node scripts/register-hell-assets.mjs` 登记资产。
