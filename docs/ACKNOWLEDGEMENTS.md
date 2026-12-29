# 鸣谢与制作说明

本页于 2026-12-12 根据用户要求加入本地法会。入口为“设置 → 鸣谢与制作说明”；入席界面可从“声音设置”进入，经文来源面板另有入口。公开数据在 `content/production/acknowledgements.json`，页面由 `apps/web/src/acknowledgements.ts` 渲染。英文仅保留工具、模型和预设的官方专名。

## 声线署名依据

- 如来参考声线：王玉立；原剧表演：朱龙广。原始取样为央视电视剧官方发布的[第四集《困囚五行山》](https://www.youtube.com/watch?v=85pih3fyrqI)，约六分十一点五秒起二十五秒；署名交叉参考[公开配音资料](https://www.sohu.com/a/279505270_802923)。同一参考音色用于本项目四位佛陀角色，未分别虚构四位来源。
- 观音参考声线：张筠英；原剧表演：左大玢。原始取样来自官方[第六集《祸起观音院》](https://www.youtube.com/watch?v=NvCZHcNRf4w)。张筠英在[本人撰写的配音回忆](https://k.sina.com.cn/article_1617264814_606580ae02001d1te.html)中说明担任观音配音；左大玢的表演身份可参阅[湖南大学讲座记录](https://jwc.hnu.edu.cn/info/1235/10125.htm)。不能将“蔡大玢”误署为声线来源。
- 唐三藏参考声线：张云明；本次第六集画面表演者：汪粤。旁白取样约十一分五十二点六五秒起十二点四秒。[演员资料](https://piaofang.maoyan.com/i/celebrity/597574/intro)记录其唐僧配音身份。
- 其余十九个人物按 `scripts/voice-roles.mjs` 逐一登记 MiniMax 的实际预设名称，不臆造真人姓名。页面区分原剧表演、原剧配音和本项目人工智能合成，致谢不表示原艺术家授权或参与本项目。
- 圣女（婆罗门女）按用户反馈改用 Warm_Bestie（温暖闺蜜），保持悲伤表演，救母哀求处使用轻微吸鼻表达抽泣；旧 Gentle_Senior 不再作为她的当前声线。该声线为服务预设，没有另行署作影视演员。
- 三段迎请使用项目作者授权的合成音色；本机已启用的作者《开经偈》原声合声与它分开说明。仪轨领诵、邀请为 Gentleman，伴诵为 Wise_Women。未公开作者姓名、个人录音编号、私有音色编号或原始录音。

## 人工智能工具的实际记录

公开数据保留每项用途及证据路径，页面只展示有用的署名和用途，不展示内部路径。

- OpenAI Codex：项目代码协作、内容整理及验证，工作规则见 `AGENTS.md`。
- OpenAI 内置图像生成：当前二维人物、情境、云图与会众的制作及修订，见 `docs/PRERENDERED_ASSEMBLY.json`、`docs/STATUS.md` 和资产登记。调用名为 image_gen，未推断具体图像模型版本。
- MiniMax speech-2.8-hd 与 Voice Clone：人物、旁白、仪轨和作者授权音色，见两套语音生成脚本与角色配置。
- fal.ai 与 ElevenLabs Sound Effects V3：入场人群音效，见 `docs/ARRIVAL_CROWD.md`；并非十六微妙音声的生成来源。
- OpenAI Whisper / faster-whisper：本机 `work/buddha-voice/transcribe-ranges.py` 实际使用 WhisperModel tiny、中文转写和词时间戳；保留有 `preview-asr.json`、`le-review/asr-check.json` 等制作记录。用于辅助转写、比对参考片段与读音，不是逐句听感验收。私有工作缓存不随网页发布。
- 名号连读修订另使用相同的本机 Whisper tiny，将已知经文输入对齐到音频时间范围，仅压缩完整佛菩萨名号内部的长静音；不是按识别猜测改写经文。`scripts/voice-name-flow.py` 保留剪辑记录，原始合成缓存不变。
- 腾讯混元 Hunyuan3D 2.1：官方公开服务早期佛像形状试验，见 `buddha-prototype-v1` 资产登记。
- 腾讯混元 Hunyuan3D 3.1 与 Hyper3D Rodin 2.5：经 fal.ai 的人物试制，见 `docs/VIDEO_CHARACTER_MODELS.json`；与二点一试验一起列在“已归档”，不能称作当前人物的三维模型。

十六微妙音声及持续基底来自本地程序合成。经文、注音资料、Poly Haven 各位素材作者和非人工智能开源工具也在页面单列。没有将所有已安装插件冒称为制作工具。

## 更新与核验

新增或更换声线时同步公开数据；`tests/acknowledgements.test.ts` 检查二十五位角色与实际配置的对应、工具用途及证据、署名和私有标识泄漏。页面检查运行 `npm run test:credits`，包含清晰人声切换、持久保存、桌面与手机、入席入口、来源链接和键盘关闭。外站信息可能变化，日后更换参考片段应再次核查实际配音演员。
