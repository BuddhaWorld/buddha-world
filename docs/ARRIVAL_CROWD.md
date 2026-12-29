# 入场人群声与落座淡出

用户于 2026-12-10 要求开场有人山人海、熙熙攘攘的人声，邀人落座时逐渐降低，坐稳后消失。

人群声是专门生成的环境音，不是玩家麦克风，也不是寺院实录。通过已连接 fal 的 `elevenlabs/sound-effects/v3` 仅提交一次生成，原始时长二十秒，循环开启、提示影响度 0.55、四十四点一千赫兹高码率格式。实际费用以服务账单为准，没有另开语音克隆或更改系统路由。

提示词：

> A vast calm crowd gathering in an ancient temple courtyard before taking their seats. Hundreds of layered indistinct conversations, close and distant murmurs, soft cloth rustles and occasional sandaled footsteps on stone. Warm natural bustling human ambience, spacious stereo, steady density, seamless loop. No intelligible words, no foreground speaker, no music, chanting, bells, applause, shouting, vehicles or electronic sounds.

原始回执与原声在被忽略的 `work/arrival-crowd/`。公网素材只保存处理后音频，不包含账户标识和请求管理地址。`scripts/build-arrival-crowd.py` 将首尾八百毫秒交叠，得到十九点二秒循环；滤去低频轰鸣与过锐高频，目标响度负二十四，另做八毫秒接缝收边。哈希、实际解码时长、峰值与接缝差异记录在 `audio-audit.json`。这是客观音频验证，不代替人的主观听感评价。

直接打开入席链接时仍需点击开启声音。通过“入席”按钮打开迎请界面时，利用该次主动点击开始人群声；点击“入席听法”后与三条迎请共存，人群音量低于前景。背景音量设置同样控制它，零音量保持静音。

第一条迎请“善友，欢迎来到法会。这边请坐。”中的“这边请坐”约从二点四秒开始。该时间参考本地离线识别的音节时间，属于近似标记，保存在 `content/ceremony/arrival-sound.json`，同时绑定当前迎请文件哈希。读到标记时开始已有的四秒入座动作，音效按实际摄像机入座进度平方递减；坐稳直接停止源节点并断开连接。未来若迎请换音频而哈希不同，则退回第一条迎请结束时开始入座，不沿用旧时间标记。

暂停、隐藏页面和录音会立即暂停人群声。恢复时根据当时座席进度继续淡出，已经坐稳则不重播。离席、跳过迎请、直接开始听经、回向与页面关闭会清理源节点和异步加载；开经偈开始再作停止保障。听经阶段仍沿用既有庄严背景音，人群声不会循环回来。

入口控制位于 `apps/web/src/ceremony.ts`，独立播放器是 `arrival-crowd.ts`；`FirstPerson.seatingProgress` 只暴露已有动作进度。人物、建筑、经文和迎请配音不变。登记命令 `node scripts/register-arrival-crowd.mjs` 只登记本次声音资产。

## 实测记录

完整 verify 四十七项、通用浏览器十一项、自动法会十四项及入场专项七项均通过。入场专项读取实际人群节点输出和增益，验证“请坐”时淡出、坐稳 stop、继续不重播、录音/离席/跳过清理和手机减少动态。截图已查看。报告 work/arrival-crowd/browser-report.json；混音试听为离线示例，非网页录屏音轨。
