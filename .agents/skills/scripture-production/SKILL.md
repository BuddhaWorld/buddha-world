---
name: scripture-production
description: 导入、分句、标注并核验佛经世界项目的经文，适用于修改底本、角色引语或经句映射。
---

在项目根目录执行操作，先读 docs/CONTENT_GUIDE.md。输入为明确来源的底本快照及经品范围。

保留原始文件头和校勘；正文选择已声明的读法，不把异文、讲解或其他品混进来。当前底本在 content/sutras/dizang-jing/chapters/01-daolitian/source/T13n0412.xml。

运行 npm run content:import，再运行 npm run content:validate。分句必须能逐字拼回原文，每屏保留段落、字偏移、原句和行号。核对嵌套引语角色，尤其是佛陀讲述往昔时人物的内层问答；不要把叙述引导语全部标成人物台词。

在 scenes.json 和 events.json 为每屏提供现有场景、镜头及事件引用，运行 npm run scene:validate、npm test。完整产物为 scripture.json、source/chapter.txt 和 review 报告。

若校验失败，先核对底本哈希和原文差异，再修复导入或标注；不要为通过测试改写经文。底本或分句变化使旧审阅失效，须更新报告并实际检查浏览器。交接时同步 STATUS.md 与 HANDOFF.md。
