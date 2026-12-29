# 资产来源与改作

## 诸境画卷与极乐游众（2026-12-07）

后续只聚焦极乐，新增 sukhavati-sages-v1.png 六格透明人物图集，以三个明代居士和三个僧人艺术形象用于会友。准确提示词在 SUKHAVATI_CONVERSATION_PROMPTS.json；不是历史真实肖像。另保存《净土圣贤录》X78n1549.xml 完整来源头，按其非商业使用及保留文件头要求登记。编排对白、人物同席、位置及形貌不冒充传记原话。

本轮通过内置图像生成新增西牛货洲、东胜身洲、北俱卢洲、祇树给孤独园、忉利天、极乐世界六处画卷，并追加极乐全景第二版、阿弥陀佛透明彩绘与六格游众图集。原始图片未经外部生成服务替换；精确提示词、输入参考与输出路径保存在 ATLAS_EXPANSION_PROMPTS.json、SUKHAVATI_EXPANSION_PROMPTS.json。原图版本保留，哈希及使用者在资产登记中记录。

画卷与人物属于生成艺术素材，不能作为经文证据。content/world-atlas/art-direction.json 与 sukhavati-guide.json 分别记录原典段落、场景要素及美术补充。晴天、具体宫殿形制、法相显示比例、游众外观及路线是艺术设计；阿弥陀佛与游众为单层彩绘，不称为完整三维人物。六处三维视景复用下列已登记的 CC0 表面与天空材质。

## 当前使用

人物与飞龙由内置图像生成工具制作。当前运行十五份透明素材，包括人物图集、飞龙、婆罗门女端坐变体，以及第四品的另一国王和婴儿；另四份历史侧背素材不加载。全部保存于 apps/web/public/cast。文殊、地藏、观音、普贤、弥勒、虚空藏、阎罗与四天王的参考链接见 content/sutras/dizang-jing/cast.json；其余区分文本依据与艺术设定。

生成模式、最终路径、准确提示词与输入参考见 CAST_ASSET_PROMPTS.json、第四品 asset-prompts.json；VOLUME_ASSET_PROMPTS.json 为历史实验。当前人物为单层彩绘。琉璃水晶树、天宫构件和光效由本项目代码制作。文件哈希、版本与使用者在 packages/shared-assets/registry.json 登记，未将馆藏原画直接作为网页人物转载。

第五品五十三幅独立地狱场景图的提示词、生成路径、哈希与逐图审阅在 HELL_ASSET_PROMPTS.json。故事四幅场景画及两段短片、两段预览的制作记录在 STORY_ASSET_PROMPTS.json。影片以绘像运镜、流雾、灯光与粒子动画生成；字幕取本经原文节选，并与稳定经句标识逐字校验。

用户参考图保存在 content/art-reference，仅作为美术参照。金色天宫、莲花、光效、传送门和环境音由本项目制作；云层沿用之前内置图像工具生成的素材，记录于 ASSET_PROMPTS.json。

## 保留但不参与当前画面

此前的真人头部基础数据由 Lee Perry-Smith / Infinite-Realities 提供，源自 Three.js 官方示例：https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/LeePerrySmith 。原始许可 CC BY 3.0：https://creativecommons.org/licenses/by/3.0/ 。许可原件保存在 archive/character-studies/public/models/human/LICENSE.txt。旧头部及纹理未被当前场景模块加载，保留这些文件及署名以便追溯前一版改作。

旧泥塑坐佛及其解码器不再参与当前画面。不能把历史资产登记误当作本轮人物仍使用该模型。

## 经文

经文使用项目已保存的佛教电子佛典基金会校订底本；原始文件保留来源头与许可、非商业使用要求。第一品原文保持逐字覆盖；白话讲解为本项目独立撰写。


## 南赡部洲环境材质（2026-12-07）

此场景使用 [Poly Haven](https://polyhaven.com/) 的 [CC0 素材](https://polyhaven.com/license)：Bark Brown 02、Sandstone Blocks 05、Aerial Grass Rock、Rocky Terrain 02、Stone Floor 和 Hilly Terrain 01 Pure Sky。作者、每张贴图的来源地址、原始下载校验值和加工后文件哈希保存于 ATLAS_LANDSCAPE_ASSETS.json。前五项用于表面颜色、法线与粗糙度，转为 WebP；最后一项用于环境光照和经过艺术调色的天空。云层复用项目已登记的 celestial-cloud-v1。场景的建筑、古树、地形和布局为项目自建，不是经文规定的唯一外观。

## 十六微妙音声（2026-12-08）

第一品第七、八句所列音声的原创程序声音设计；十六段主题及一段底韵，无第三方录音或网络采样。来源、艺术边界和复现方式见 [SACRED_SOUNDS.md](SACRED_SOUNDS.md)，哈希登记于 sixteen-sacred-soundscapes-v1。

## 入场人群声（2026-12-10）

按用户要求通过 fal 的 ElevenLabs Sound Effects V3 生成一段人群环境音，本地交叠循环、滤波并调整响度。使用依生成服务条款，当前仅本地；不是玩家实录。提示与改作见 ARRIVAL_CROWD.md，资产登记 arrival-crowd-audio-v1。

## 六十华服会众（2026-12-10）

六十张独立透明立绘使用内置 image_gen 生成，统一参照本项目已确认的文殊与无毒立绘风格。涵盖天众、龙众、夜叉、乾闼婆、阿修罗、迦楼罗、紧那罗、摩睺罗伽、十四类自然神众及五位鬼神眷属。原图保留，运行时仅裁去透明空边、等比缩放并打包为六张无损透明图集；没有换色复制充数。

名目依据固定底本第一品；八部形貌参考[《地藏菩萨本愿经科注》](https://www.baus-ebs.org/sutra/jan-read/002/09.htm)。冠服、容貌、配色、持物和数量均为艺术设定，不冒充经文规定。生成图依服务条款使用；参考图沿用当前本地项目授权。完整提示词、参考路径、经文段落、原图哈希与透明度检查见 CELESTIAL_ASSEMBLY.json，登记编号 celestial-assembly-60-v1。

## 分身、五类罪业与参考天宫（2026-12-14）

十五项新图由 OpenAI 内置图像生成制作，按服务条款用于当前本地项目。十幅为第三品五类罪业的造业与无间地狱示意；另五项为依据用户天宫参考图生成的透明花树、莲纹地面、金饰门廊、蓝琉璃瓦和云天。分身直接沿用已登记的地藏透明肖像。所有新图及代码、交付副本的来源、版本和哈希均在资产登记中，提示词和原始路径见 content/art-reference/manifestations-avici-heaven-20261213。

地狱构图参考 [大都会艺术博物馆《十王图》目录](https://www.metmuseum.org/art/collection/search/44509)及[东京国立博物馆《地狱草纸》目录](https://emuseum.nich.go.jp/detail?content_base_id=100155&langId=en)对传统画面、色彩与层次的公开描述，未将馆藏图片复制进项目。它们是美术研究资料，不是本经第三品罪业与刑罚对应的依据。第三品仍以本项目保存底本为准，五类皆同一无间地狱。
