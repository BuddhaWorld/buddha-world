# 接手入口

## 小故事布景、业海造型与法会飞览（2026-12-15）

[本地法会](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=7) 在入席页、听经落座后及逐句阅读中提供「飞览全景」。手机竖屏按钮在右上，桌面在行走键上方。拖动或方向键环顾和升降，滚轮或双指缩放，退出键或返回按钮复位。听经时可在空中继续或暂停，同一场景保留座席、编号和经句进度。切换场景自动退出飞览。刷新仍回第一品入席页。天宫、长者庭院和业海可整周环绕，室内限在梁下，地狱等固定讲述画面不开放飞览。天宫保留地面构图，升空后远处换成云层，中景保留六十位会众，限制高空倒影更新。

[第一品业海](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=92) 选择「从当前经句听起」，再点「飞览全景」与「近观」。经文第一品 c0050、c0101 为创作依据。内置图像生成工具绘制群像立绘，原图在 `apps/web/public/stories/sea-spirits-design-v1.png`，提示词在 `content/art-reference/sea-20261215/prompts.json`。根据立绘手工编写三维轮廓和纹理坐标。八位三首六臂夜叉与二十位其他夜叉共用两套骨架，十二只走兽、八只飞兽共用两套骨架。逐个计算动作相位、身体倾斜与浪面高度，保留七百二十位水中群像和四十八组互动。庭院增加分块石地、花丛、石灯与栏杆，塔寺、居舍增加梁柱、窗格、灯具和地面陈设。原有建筑与具名立绘保留，室内远墙仍用绘景。具体造型、动态和空间比例为艺术演绎。未改经文、语音与存档结构。

`node scripts/register-story-flight.mjs` 更新资产登记。`npm run verify` 通过一百项测试、经文和资产校验、类型检查及生产构建。浏览器回归通过 `test:e2e`、`test:stories`、`test:figures`、`test:reading`、`test:loading`、`test:ceremony`、`test:presence`、`test:arrival` 和 `test:performance`。另跑隔离的八十一人座席检查、`node scripts/panorama-browser-check.mjs` 与 `CHECK_STORY=1 node scripts/assembly-performance-check.mjs work/story-flight/speed`。检查了 `work/browser-report.json`、桌面、窄屏、长经句、各故事与飞览截图。专项截图及记录在 `work/story-flight/browser`。本地实录与原尺寸截图在 [实景页]([本机目录]/Documents/Codex/2026-12-14/kan/outputs/云游/实景.html)。未发布。

本机 Chrome 159，1600 × 900 窗口，细致模式绘制 2560 × 1440。天宫飞览与业海近观各连续拖动一百八十帧，中位与第九十五百分位帧间隔均约 16.7 毫秒。手机模拟 390 × 844，绘图缓冲 1182 × 2560，验证拖动、双指缩放、进出飞览和暂停。上述性能是短时本机测量，手机真机未测。构建仍有大分包警告。后续可细化铁兽转弯的水花、远处水中群像和塔寺两侧的景深。

## 地藏法会与天宫游览的远景和转头性能（2026-12-14）

[本地法会](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=7) 保留 2560 × 1440 细致画质、入席近雾、虹彩、主殿和近殿。听经、走台阶、到池边时均不构建外围十二座远殿。远处花木和莲池保留立体网格，靠近后使用精细花瓣与叶面。视角连续变化时复用短时间内的池水与地板倒影，镜头停稳、跳转、换镜头或素材到齐后及时更新。水纹仍随场景时钟流动。业海中视野以外的群像停止提交绘制，转回时按当前时间更新。单独的忉利天宫游览保留四十三座殿阁，按视野与距离筛选配殿。

在本机 Chrome 158 上使用同一 1600 × 900 窗口、细致模式和十位同听道友，每段记录 120 帧。落座时每帧平均三角形数由 225.7 万降至 129.1 万，转头由 442.9 万降至 149.1 万，业海由 144.5 万降至 108.0 万。独立游览入口视角绘制八座殿阁，每帧由 303.8 万降至 170.1 万个三角形。首次旧版测试转头平均帧间隔约 48 毫秒，后续同条件复测两版均约 16.7 毫秒。上述降幅只描述绘制工作量，设备和并发负载会影响帧率。

本机 npm run verify 通过九十七项测试、类型检查、经文与场景校验、生产构建。核对桌面、手机模拟、长经句与四类故事的截图，浏览器专项覆盖视角拖动、模拟慢帧、走到池边再回席、入席、八十一位连接、人物、故事、逐句阅读、按需加载和天宫游览。慢帧压力下画布仍为 2560 × 1600。未公开发布。构建仍有大脚本包提示。下一步可用手机真机复测连续转身时的帧间隔，并查看远处殿阁进入视野时的过渡。[拖动查看前后对比]([本机目录]/Documents/Codex/2026-12-14/kan/outputs/地藏法会/性能对比.html)。

远殿管理见 packages/scene-runtime/palace-distance.ts 和 environments.ts。花木、莲池分组使用 court-instances.ts 的 buildBeds，同一组的高低细节共享位置和颜色。reflection-schedule.ts 在法会和游览两侧共用，view-culling.ts 供业海和游览复用。独立游览在 packages/world-atlas/reference-heaven.ts 分批提交配殿，保留原位与行走高度。变更登记脚本为 scripts/register-assembly-court.mjs。

生产预览运行时用 node scripts/assembly-performance-check.mjs 测量，设置 CHECK_STORY=1 会同时检查业海。work/assembly-speed/baseline 与 matched 保存十人对照记录及截图，old.json 和 final.json 保存游览测量。work/assembly-speed/walk.json 记录池边行走和回席。工作目录的 matched.mjs 只在测试中重复进入，直到两轮人数相同，实际场次仍随机分配。

## 法会画面清晰度、入席白雾与座席编号（2026-12-14）

[地藏法会第一品第 7 句](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=7) 和 [第 92 句业海](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=92) 在新页面中可点“从当前经句听起”。原先的页面刷新规则保留，刷新回到第一品入席界面。右上角“视听设置”中的“画面精细度”显示实际渲染尺寸。细致模式按窗口比例渲染，长边至少 2560 像素。轻盈模式仍可选。忉利天宫三维游览也按此长边下限渲染，保留原先更高的像素密度。只更新本机预览，未发布。

桌面双倍像素窗口先前受像素比上限和慢帧降档影响，1440 × 900 的视口在压力下会降至 1224 × 765，负载恢复后仍停在低分辨率。现已统一画布和后处理的尺寸。细致模式在慢帧时减轻辉光，清晰度保持稳定。手机的四幅故事全景保留 2172 像素宽的已有纹理，人物和远景细节仍受原图限制。

入席近雾适配抬高后的听经台，跟随落座进度逐渐消散。已保留场景原雾、虹彩、原有殿宇和立绘。座席上方显示“同听道友·编号”，本地会众随机分配四位编号，在线道友使用六位临时编号。同一场听经中的暂停、换句和转场保持编号。离席重入重抽，同一浏览器多窗口共用一个在线座席，全部退出后再重抽。名单只统计真实连接。视野外、被经文遮挡或过于拥挤时会隐藏部分姓名牌。

画质逻辑见 packages/scene-runtime/display-quality.ts、world.ts 和 packages/world-atlas/viewer.ts。后处理按物理像素设置大小，注意避免再次乘入设备像素比。入席近雾见 first-person.ts 和 heaven-atmosphere.ts。座席编号随 setFirstPerson 进入时生成，保存在当前场次，席位投影由 apps/web/src/presence.ts 排版。在线编号由 scripts/presence-store.mjs 在新建在线座席时分配，保留既有接口格式。5173 端口已重启本地预览，同听连接恢复。登记脚本为 scripts/register-assembly-court.mjs。

验收记录保存在 work/assembly-clarity、work/browser-report.json、work/performance-after.json、work/arrival-crowd/browser-report.json、work/white-gold-review/audience-report.json 和 work/assembly-polish/walk.json。多人测试使用独立本地音源库。实测八十一条在线连接时，最多展示六十三个坐姿人物。

本机 Chrome 158 生产预览测得天宫和业海在 1600 × 900 窗口均渲染 2560 × 1440，1440 × 900 窗口渲染 2560 × 1600，390 × 844 模拟手机渲染 1182 × 2560。连续拖动测试的帧间隔中位数约 16.7 毫秒，第 95 百分位为 50 毫秒，模拟慢帧后画布保持 2560 × 1600。数据仅代表本机单次测量。下一步可用手机真机检查长时间听经发热和转身流畅度。

npm run verify 通过九十二项测试、内容与场景校验、类型检查和构建。浏览器验收通过桌面、窄屏、长经句、四个故事、人物、逐句阅读、法会、入席、同听、多人会众、资源加载、设置、漫游和性能检查。实看入席与落座、池边行走、手机和桌面截图。构建保留大脚本包提示。[实景图集]([本机目录]/Documents/Codex/2026-12-14/kan/outputs/地藏法会/实景.html) 含入席、听经、业海、画质菜单与游览原图。

## 地藏法会的忉利天宫与同听道友（2026-12-14）

[地藏法会第一品第 4 句](http://127.0.0.1:5173/?法会=地藏经&参会=1&品=1&句=4) 与忉利天游览使用两套渲染入口。本轮更新法会的入席、听经和逐句阅读视角。保留原有殿阁、立绘、白雾、曝光、虹彩和外围四处园苑，增加蓝金檐面、晶柱、珠帘、法台莲纹、十八级听经台、九百二十二块带倒角的铺板及立体金托镶嵌。两座近池共一百零八株莲花和一百六十二片荷叶，池畔六株花树使用分枝、叶片和花瓣网格。石面与水面共享一次平面反射，减少动态时水纹停止。

为了让手机和桌面都能在经文上方看见近池，听经席抬高至台上，调整天宫第一视角的取景和人物显示比例。回到座席重新朝向法台。入口、名单及座席编号统一为“同听道友”，保留随机坐姿会众，去掉单独的陪伴计数，在线统计仍只含真实连接。直接打开参会链接时保持静音，点击入席再启动人群声。经文、配音和音频文件均未改动。

入口代码在 packages/scene-runtime/environments.ts 与 celestial-palace.ts。建筑合批完成后再接入 assembly-court.ts，防止丢失实例变换和纹理坐标。court-mirror.ts 管理反射及石板几何，botanical-lotuses.ts 和 participation-garden.ts 管理植被。court-layout.ts 的台阶和池岸范围与 packages/dialogue-runtime/presence.ts 的座席共用尺寸。角色显示及相机调整见 world.ts 和 first-person.ts。服务端编号协议未改，apps/web/src/presence.ts 负责显示名称，名单仅列实际连接。

修改这些文件后执行 node scripts/register-assembly-court.mjs 再运行 npm run verify。几何回归见 tests/assembly-court.test.ts。入席音效用 scripts/arrival-crowd-browser-check.mjs 验证。工作记录位于 work/assembly-polish，桌面与手机实拍及近景位于 [本机目录]/Documents/Codex/2026-12-14/kan/outputs/地藏法会/实景.html。

本机 npm run verify 通过八十八项测试、内容与场景校验、类型检查和构建。Chrome 生产预览通过 test:e2e 十一项、test:ceremony 十五项、test:presence 六项、test:arrival 七项，人物、阅读、按需加载与隔离环境中的八十一连接检查也通过。入场专项首次复现直达链接提前出声，改由入席按钮明确触发，另测三次直接进入均静音。实查桌面、手机模拟视口及四个故事截图，走下台阶到右池边并验证回席。仅在本地 5173 预览。

单张参考图没有给出法会人物、完整侧背和座席空间，布局按原建筑和听经视野调整。近看部分花叶可见简化切面，水面使用近似反射。构建仍提示两个较大的脚本包。下一步可在手机真机上测量池边转身时的帧时，再按距离细化近枝花瓣。


## 忉利天三维游览精修（2026-12-14）

入口为 [忉利天三维游览](http://127.0.0.1:5173/?场景=trayastrimsa&游览=1&画面=空间&沉浸=1)。保留主殿原位、四十二座配殿及原四层台地，调整入境构图、蓝金叠檐、晶柱、珠帘、连续门楼、莲纹石地与庭园。右侧莲池新增白玉桥、三十八朵曲面莲花及一百三十八片莲叶。地面和水面共用一次平面反射，水纹响应减少动态设置。入席法会的场景、人物、白雾、经句和配音保持原样。

场景入口在 packages/world-atlas/reference-heaven.ts。heaven-layout.ts 统一池岸、桥、阶梯及行走高度，heaven-surfaces.ts 负责云天、地面、水纹和反射，heaven-ornament.ts、heaven-gallery.ts 负责建筑细部和桥廊，heaven-garden.ts 负责花木与池莲。配殿复用合批后的原模型。调整行走面后要复验 tests/reference-heaven.test.ts 及实走路线。

用户原图与前次留档的文件哈希相同。四项新增素材和内置图像生成提示见 content/art-reference/daoli-20261214/prompts.json，原始贴图在 apps/web/public/atlas-materials。修改贴图后依次执行 npm run textures:build、node scripts/register-runtime-assets.mjs、node scripts/register-daoli-polish.mjs、npm run verify。专项报告位于 work/manifestations-review/final/report.json，本轮视角、路线和校验日志位于 work/daoli-polish/final。对照页位于 [本机目录]/Documents/Codex/2026-12-14/kan/outputs/忉利天宫对照.html，查看时保留同目录的全景图和细节目录。

本轮 npm run verify 的八十五项测试、类型检查与构建通过。使用本机 Chrome 在 5173 生产预览复验 npm run test:e2e 十一项及 scripts/manifestations-browser-check.mjs 四组检查，未发现页面错误或资源失败。实看同画幅全景、低视角、侧面、殿内、池边、手机竖屏与法会截图。通过页面移动控件沿广场过桥、绕池岸再上主阶，桥顶视点约 9.63，殿内约 43.42。静止观景短采样的中位帧间隔约 16.7 毫秒，不能代表移动时或手机真机表现。构建仍提示两个既有大包，开发控制台仍有 Three.js 的纹理源类改名提示。

树木和牡丹为在三维空间分组布置的透明图层，天空使用云图，池水与地面共用反射视点，近看倒影有近似。原建筑比例保留，图中的细密雕花、远廊疏密、阶梯比例与光影尚有差异。单幅参考图未显示的尺度与侧背面为美术补全。下一步美术细化可优先做近景柱头的镂空金托和主花树的多层枝冠。仅本地更新，未部署。


## 地藏分身、第三品五类罪业与参考天宫（2026-12-14）

按用户选择制作第三品五类罪业，各配造业情境与无间地狱图，共十幅；内置图像工具另生成天宫花树、莲纹地面、门廊、琉璃瓦与云天五项素材。提示词、来源说明、生成原图路径与用户参考图保存在 content/art-reference/manifestations-avici-heaven-20261213，十五幅原图及高、低尺寸交付副本已登记。

第二品第一至第八句显示四十八个地藏分身，以有限数量表达无量；第九句“共复一形”约七秒汇入主身，后文收起。直接跳句、回退和跨品均依据经句状态恢复；减少动态时直接到合一结果，重新开动态不重演已完成的合一。沿用已认可地藏立绘，没有重画人物面容，实例资源随离场释放。

第三品第十二句包含前两类罪业，两组按钮可独立查看，不拆经句、不改配音；十三至十五句分别显示后三类。每类有“造业情境／无间地狱”切换，画面进入弧面主景，近处铁链、立柱和微粒提供空间层次。五类皆说无间地狱，五个地狱视角不代表专属刑罚；造业画面也不穷尽该类经文的每项行为。原有第三品十八屏地狱讲述和第五品五十三图仍在。手机入席配图避让换行的同听工具栏、消息框与经文；离开相关经句及时收起。

忉利天“游览”重建为右侧蓝金主殿、左侧花树、四层白玉台地、四十三座主殿与楼阁、宝栏珠帘、莲池及抛光莲纹广场；中间保留连续可行走空间。建筑、台阶、栏杆和珠链为三维几何，花树及云天为二维素材，门廊和屋顶采用新细部贴图。地面有局部平面反射，远景省去不易看见的小饰件。该境默认进入三维，可切回原意境画卷；手机使用更宽视角并收起说明卡。主法会原建筑、白雾、白金人物、光圈、同听规则与音频保持原样。

验证记录：最终 npm run verify 为八十二项测试及构建通过；通用浏览器十一项、第三品地狱三项、第五品地狱六项、入席仪轨十五项通过。新增专项覆盖分身状态、十图加载、同句双类、前后句、手机与入席控件、天宫正侧面及广场接地行走，实看截图。最终报告见 work/manifestations-review/final/report.json；日志为 verify-final.log、browser-final.log、e2e-final.log、hells.log、ceremony.log。构建仍有既有大块提示。性能只作本机短时采样，详见报告，不能代表真实手机设备。

本次没有改写经文、句标识、配音或用户音源库；只在本地 5173，已核对主预览提供最新构建与新增纹理，无部署。天宫还原主要构图与光色，尚非逐细节一比一；单张参考图不可见的侧背面、尺度为艺术补全。下一项具体美术深化可做主殿檐下斗栱、栏板浮雕及近景晶柱的细雕层次。此项为明确的后续提升，不将当前细部近似写成完全还原。

## 白金主佛、自然莲花与坐姿同听（2026-12-13）

用户要求主佛柔和、偏白金，改善近处普通花丛；每次入席随机 1–10 位陪伴会众，每位有蒲团或莲台，坐在佛前。随后明确可见人数最多 63 位，并要求其他小故事也有会众，认可本轮二维立绘风格。

已使用内置 image_gen 编辑主佛，保留面容、坐姿、两手手势及透明背景，柔化硬折面并改为象牙白配浅香槟金。旧图备份在 content/art-reference/white-gold-20261213。近处花丛改为四种自然莲花图集，108 株使用一批实例化绘制，缓慢摆动随减少动态设置冻结。白雾、曝光、虹彩、宫阙、其他主角及外围六十张华服群像保留。

新增四种匿名坐姿背影，配独立圆润蒲团或曲面莲台。每次重新入席抽取 1–10 位，暂停、换句、进入故事不重抽。天宫在佛前安排地面与空中座席，总计最多显示 63 位；小故事最多 20 位并留出中央讲述通道。后台取消 63 人的加入限制，在线人数与陪伴人数分开显示；名单新增“看看会众”。后台编号与逻辑席次仍共享，画面按本地陪伴数选取、排列可见代表，不宣称多人共享同一三维站位或同步经文播放。

最终完整 verify 七十二项测试及构建通过；通用浏览器十一项、同听互通六项、坐姿会众专项六项、入席仪轨十五项通过。专项以隔离后台加入八十个测试身份，加当前窗口共八十一位，核实真实计数 81、可见会众 63、承托物 64（含观看者自身座垫）；测试身份已离开。检查覆盖反复入退、刷新、手机、四类往昔场景以及第三与第五品地狱配图。实际查看桌面、手机、长经句、白雾、花卉与坐姿近景、空中莲座及故事截图。Chrome 158、1440×900 高画质拖动二百一十帧，中位约 16.7 毫秒、P95 约 16.8 毫秒，零漂移；模拟负载可降至 0.85。此为本机短时测量。

记录在 work/white-gold-review、work/white-gold-verify-final.log、work/white-gold-browser.log、work/white-gold-presence.log 和 work/white-gold-ceremony.log；图像提示词、原图备份、交付纹理和登记哈希已保存。中途一次完整校验碰到并行声音清单更新，最终完整校验已恢复通过。已核对本地 5173 实际返回三份新素材且后台无 63 人限制；未部署。

二维花卉与四种坐姿会重复使用，人物没有完整三维侧背体积；会众外观是艺术陪伴，不对应真实在线者容貌。下一项具体美术工作可补充匿名坐姿的更多服饰与朝向，让侧面近看更自然。

## 配音加载恢复（2026-12-13）

- 截图定位第四品第六句 dz04-pT13p0780b2807-c0000，文件与旧版均有效。work/voice-loading-review/reproduction.json 记录首次请求中断后旧播放器只请求一次、永久进入 error 的复现。
- ScriptureVoice 为每次播放绑定代次，忽略迟到媒体错误；短暂失败先刷新 manifest，再按 300/1000 ms 最多重试两次，不先向 Ceremony 报 error。持续失败仍可手动重听；NotAllowedError 要求用户点击，不进行无效网络重试。清单获取八秒超时。暂停或隐藏会取消等待重试，load 收到新文件时保留暂停状态。新测试覆盖取消、有限次数、更新地址、重复错误与授权限制。
- scripts/voice-assets-preview.mjs 集成进 runtimeAssetCompatibilityPlugin，仅服务受限的公开 /voices 路径；使用同一打开文件描述符支持 200、206、HEAD 与 416。Vite preview 重建 dist 时音频来自 public，不受清空构建目录影响。端口 5173 已启动新版预览；不改代理、网卡、hosts 或系统路由。旧网页需要重新载入才能获得新播放器代码。
- 完整 verify 79 项通过，新增相关单测 19 项、真实浏览器故障恢复 6 项、通用 11 项、角色 38 项及仪式 15 项通过。截图原句单次连接中断可自行恢复；自动听经模拟单次 503 后实际播完推进；持续失败三次请求后暂停，手动恢复正常；换句取消旧请求。仪式验证使用加速播放和合成测试波形，不代表逐句人耳听感验收。
- 初次专项末尾探测 URL 多拼一个斜杠，修正后通过；初次仪式专项误连另一个隔离检查占用的 4177，已改动态端口，并直接启动、停止 Vite 子进程。只将本轮提交且按时间和单频信号确认的合成测试录音移回 work/voice-loading-review/isolated-fixture-recovery，其他检查文件和真实用户库未变；未停止另一检查服务。最终仪式报告位于 ceremony-final。未修改任何配音清单或素材，也无付费调用。
- 浏览器检查及截图在 work/voice-loading-review 和既有浏览器报告目录。此次没有美术改动，保留白金主佛、云雾和同听会众；下一步按用户实际听经反馈定位新问题，不把所有网络失败都保证为可自动恢复。

## “重白”读音（2026-12-13）

- speech-pronunciation.mjs 新增完整词组“重白”→“崇白”，指定 `(chong2)(bai2)`；仅配音输入改字。第三品第五句 dz03-pT13p0779c1703-c0071 与第十八句 dz03-pT13p0780a0812-c0000 两段旁白已重新合成、登记并构建。
- 八百四十六段其他音频字节与路径不变，全部正文与 rawTextSha256 不变；其他“重”不全局替换。两次请求估算 0.014 元。
- work/chongbai-pronunciation-review 保存原清单、范围审计、合成日志、解码及浏览器结果。该项 verify 72 项与构建、两句实际播放检查通过；后续加载稳定性修订有独立记录。页面仍为本地 5173，无部署及网络路由改动。

## 天宫近景复查（2026-12-13）

- 用户要求“再看看”。heaven-landscape.ts 缩小晶叶并给每片叶补真实连接的细枝，叶片为闭合体，可单面绘制外壳，保留原宝树意象。莲瓣的横向卷边随长度在根和尖收束；外瓣低展、内瓣上扬并轻微错落。莲叶采用有径向细分的浅弧面，叶脉与叶片共享局部方向。没有移动已确认人物、改造宫阙或减少白雾。
- world.ts 在 resize 时重新配置阴影质量，避免高画质桌面缩窄后继续保留 2048 阴影图。初始化时主光已建立，调用安全；实际桌面到手机及恢复、画质切换的浏览器过程没有渲染错误。
- 最终完整 verify 70 项和构建通过，通用浏览器 11 项、地狱往返 3 项及性能专项通过。Chrome 158、1440×900、210 帧拖动中位和 P95 约 16.7 ms，零漂移，模拟慢帧降至 0.85。已实际查看最终桌面、手机、长经句、入席、莲池近景、侧向宝树、俯瞰及各故事场景。此前声音测试和登记失败已修复，此次完整验证再次确认。
- 记录在 work/heaven-second-review（before、after、verify-final.log、browser.log、performance.json）；recheck-before/recheck-after 普通视角对比位于上一轮 work/heaven-refinement-20261212。最终莲花形态以本轮 after 为准，recheck-after 的普通视角只用于树冠和入席对比。登记保留既有来源，并同步本轮几何、运行文件哈希。5173 生产预览重新启动，仅本地。
- 仍为艺术化晶体植物与几何花瓣，没有照片级植物细节、实时建筑水面倒影或完整人物侧背。自由走到树后仍会发生合理遮挡；下一项可选美术工作是近景莲瓣纹理和池边水色过渡。

## 圣女换声与完整名号连读（2026-12-12）

- 用户连续要求纠正疑问“不”、更换圣女声线、佛菩萨名号内不乱停。当前 brahmin 为 Warm_Bestie、速度 0.94、音高 0、sad、clear；十八句全部更新，两个救母哀求用支持的 `(sniffs)` 表演标记。鸣谢数据与实际配置一致。
- `speech-pronunciation.mjs` 新增“是事实不？”及“及解脱不？”→“否”；依据已查看的 page-0-013、page-1-045 注音图。全经共三处这类疑问，另外一处“汝知数不”沿用原修正。不能全局把否定不换为否，也不修改显示经文。
- `speech-names.mjs` 为完整名号及明确别称词表，最长优先，普通词“解脱”不作为名号。`voice-name-flow.mjs/.py` 在合成缓存与后期之间对齐已知经文，用本机 Whisper tiny 定位，压缩名号内部 ≥240 ms 的低幅静音到 80 ms；5 ms 淡化仅在静音接缝。原始缓存不可覆盖，无裁剪则优先复用既有母版。只有同文、同音色、同后期且校验通过的母版可复用。
- 共检查 213 段名号，9 段修改 11 处长空白；鬼王第一品第 130 句两处共缩短 900 ms。单靠 pronunciation_dict 的试验没有解决停顿，未批量采用，也未因此重合成全部名号。十九段有效新合成，加一个未采用试验，共二十个成功请求，估算新增 0.21175 元。最终二十八段音频改变、八百二十段保持原字节，全部正文和 rawTextSha256 未变。
- 清晰版从 `claritySource()` 取连读后的无损缓存；完整配音的 848 段原版与清晰版均就绪。登记检查同时验证名号处理版本和目标文件；全量音频审计现在还重建九段剪辑、逐采样确认只有指定静音接缝变化。213 段的对齐资料在 manifest.nameFlow；私有无损缓存在 work/buddha-voice/name-flow，不发布为原始音源。
- 验证：完整 verify 70 项通过、生产构建通过；通用浏览器 11 项、此次 29 段实际播放、所有角色 38 项、鸣谢 10 项通过；最终声音审计 1585 成品、848 干声、0 错误，9 段剪辑的指定静音区间外采样一致。已查看桌面、手机、长句及五类场景。专项浏览器初次读取历史条目的缺省 speechText 报错，检查脚本已兼容并重跑通过；旧日志保留。Tiny 的转写有同音字错误，不能冒充逐字或主观审听。
- 当前工作区已修复下方天宫交接提到的两个声音测试失败及登记哈希失配。以 work/pronunciation-brahmin-review 的最新 verify、browser、audio-audit 记录为准；其他聊天的美术修改未覆盖。5173 是生产预览，刷新后重新入席可听新版；未部署、未改路由/代理。下一项可选美术工作仍为侧向宝树枝叶层叠与人物遮挡，不属于本轮声音修订。

## 忉利天宫质感与园苑（2026-12-12）

- 用户已授权继续细化天宫物体真实性与清净美妙氛围；保留宫阙形制、人物、白雾、曝光及虹彩。“极乐”是感受目标，不能改写说法地点。
- heaven-finishes.ts 仅处理天宫建筑、园苑的世界坐标材质。合批删除 UV，故纹理使用世界坐标；金饰、玉石、花瓣、水面分别处理。天空环境反射生成一次并缓存，world.ts 进出天宫恢复各自环境与灯位，释放时销毁反射目标。近景静态阴影缓存，切场景、入退席和画质变化时重绘；高画质桌面阴影 2048，初始手机与轻盈模式为 1024。
- heaven-landscape.ts 的四池高于圆台，石基延伸至琉璃地，五十二朵莲花有双层曲面、花蕊、叶片与水纹；heavenCourtRail 在四方园苑留开口，不能恢复横穿池水的原栏杆。tests/heaven-landscape.test.ts 通过实际几何射线防止遮池、悬空与穿栏回归。人物、音频与经文原文件没有由本轮改写。
- 首轮 verify 六十七项通过；最终构建、莲池回归、通用浏览器十一项、地狱往返三项、性能专项通过，同轮华服七项和仪轨十五项亦通过。Chrome 158、1440×900、高画质拖动 210 帧中位及 P95 均约 16.7 ms，零漂移，模拟负载回退至 0.85。最终桌面、手机、长经句、入席、莲池及故事截图已实际查看。截图只能证明本机呈现。
- 最终全工作区检查有外部变化：scripts/speech-pronunciation.mjs 的登记仍为 30e82ad681c5891e6f1b14d790e1a2e3ada900a9662bc08613170d588ad3242f，实测为 3fb99432c16a3887d853d21071034716f83e24d2900e238265c1399e937b0f4a；全测试为 65 通过、2 失败，分别为鸣谢声线一致性和阿弥陀佛 pronunciationChanges 新增记录与旧预期不同。声音工作在本轮过程中变化，未覆盖其实现、测试或替它更新登记。继续声音任务时应先核对此处，再运行完整 verify；不要因天宫检查通过而忽略失败。
- 检查记录 work/heaven-refinement-20261212/：before 为原代码和同视角图，after 为最终画面；browser-final.log、performance-final.json、detail-report.json、ceremony/、tests-final.log 与 verify-final.log 区分最终通过与未通过项。新资源条目 heaven-material-landscape-v1 与既有 world.ts 登记均已同步本轮哈希。5173 生产预览保持运行，未部署。
- 简化仍包括二维人物、晶体切面宝树、预计算天空反射、缓存静态阴影和法线水纹；没有真实水体折射、实时建筑倒影或完整三维人物侧背。下一项可选美术工作：从入席的侧向近景细化宝树枝叶层叠及人物遮挡。

## 全量声音复查与鸣谢（2026-12-12）

已复查全部角色、仪轨、背景与当前启用的本机作者合声。修正回向及第三段迎请成品编码后的两处超幅，使用既有干声缓存，没有新增付费合成。全部二十五个角色、八百四十八段经文接入可选清晰版本：七百零五段去掉额外回声，一百四十三段原本清晰的文件直接复用。默认开启“经文清晰人声”；关闭可比较原版，下句或重听生效，不截断当前句。原声线、读音输入、经文和原版配音均保留，耳机空间音效独立工作。

全量一千五百八十五个成品文件及八百四十八份干声缓存的解码、哈希、时长、静音、有限值和双声道触顶检查通过；一千五百八十四个公开音频的生产构建副本校验通过。检查不能代替逐句人耳审听，合成音色本身的金属感尚不能据此保证全部消除。观音同文前后对照已输出到聊天 outputs；上一轮地藏恢复原音高样本未批量采用。详见 docs/VOICE_AUDIO_REVIEW.md。

“设置 → 鸣谢与制作说明”现列明全部人物声线、仪轨、作者迎请、背景音及九项实际使用的人工智能工具，并区分当前素材与归档三维试验。观音原剧配音为张筠英、表演为左大玢，分别致谢；如来参考王玉立、唐三藏参考张云明。所有来源均给出可查链接，不公开私有音色编号、密钥或个人原始录音。入席的“声音设置”和经文来源面板均可进入。公开数据和核对依据见 content/production/acknowledgements.json、docs/ACKNOWLEDGEMENTS.md。

完整 verify 六十六项测试及构建通过；浏览器通用十一项、人物播放三十八项、空间六项、背景七项、入场七项、仪轨十五项、鸣谢与清晰开关十项通过。桌面、三百九十与三百二十宽度、长经句、五类场景及鸣谢截图已实际查看。运行记录在 work/all-voice-review。空间专项须连接开发服务，当前用户的 5173 是生产预览；独立 5175 仅用于这次检查。原有构建大块提示仍存在。

仅本地使用，未部署，未修改网络路由或代理。已确认人物、白雾、建筑与两品地狱画面保持不变；本轮声音检查和鸣谢已完成。后续音色判断可根据具体清晰片段反馈继续处理；可选美术复核仍是指定视角下外围会众的遮挡与疏密。

## 地藏声音首轮排查（2026-12-12，历史记录）

用户反馈地藏配音有电流、金属般的发毛感。已对一百八十五段原始干声及成品解码检查，未发现非有限值或触顶削波；第二品第十句在浏览器中关闭背景、分别开关空间音效采样，也未测得过载。当前采用 Gentleman 预设、音高减一档、轻回声；这几项是音色发毛的候选原因，数值检查不能确认为唯一成因，也不能代替听感判断。

已单独重合成同文对照：保留声线，音高恢复零，不叠加额外回声，归一化到同一响度目标。两份试听在聊天 outputs/地藏菩萨-现用版.mp3 与 outputs/地藏菩萨-自然音高清晰版.mp3；新样本约二十一秒、计费字符一百五十二。报告、请求记录与原始缓存索引在 work/ksitigarbha-audio-review/。配音清单和项目内一百八十五段未改动。下一步等用户区分“清晰版改善”“仍需换声线”或“仅项目内有噪点”，再针对性处理；不要将该试听直接视为全量修复完成。未改网络路由或代理。

## 2026-12-12 加载与阅读优化，保留白雾

- 追加要求为第三品、第五品全部补齐地狱画面。第三品原来全部绑定天宫，现十八屏具体讲述映射到六幅已有意象，新增六个场景，共九十七个全经场景。只修改 sceneId/cameraId，原文、分句、人物、经句标识、行号与配音均不变，explanations 只更新引用哈希。映射记录在 content/art-reference/chapter-three-hell-scenes.json；画面表示同一无间地狱的局部艺术示意，问答发生地仍为法会。另已修复预览服务的旧 PNG 地址兼容，避免旧页面得到 HTML 回退。用户浏览器无法自动读取，验收使用本机隔离浏览器。
- 最新用户要求明确保留入席白雾。不要降低云层、雾、曝光和虹彩，或重绘已经确认的人物；本轮所有登记原美术与配音素材哈希保持不变。佛陀原图仍为 cdba207374e0a36d7fd47b8daa7431055fda81dd458f34eb3e28396fd51e3e9d。
- packages/scene-runtime/texture-resources.ts 统一管理懒加载、十五秒超时、局部重试与释放。World 按当前可见场景收集资源，以场景序号忽略过期完成事件；失败允许继续读经。占位纹理首次上传后须 dispose 并替换 Source 再上传正式图片，不能只更换 image，否则已有单像素 GPU 存储会让人物消失。此问题已修复并实际复看。
- scripts/build-runtime-textures.py 生成高质量和手机版本；content/art-reference/runtime-textures.json 记录源哈希、尺寸与字节。全部成功后原子更新有序清单。更新原图后运行 npm run textures:build、node scripts/register-runtime-assets.mjs、npm run verify。桌面已确认人物和云图无损，其他环境使用压缩副本；手机缩小尺寸，全部原图保留。runtime-assets-plugin.mjs 只向 dist 复制清单引用的版本，缺失副本停止构建。
- main.ts 与 reading.css 增加非阻塞失败提示、大字白话、长句完整阅读面板和折叠行走。小屏主要操作至少四十四像素，低高度横屏通过“经文与白话”展开完整内容。仪式中展开经句先暂停，关闭恢复原播放状态。刷新仍重置第一品第一句入席，普通品句链接及存档规则不变。
- 历史 models 与 experiments 完整移至 archive/character-studies/public；默认构建只含正式入口与音源管理，体积 487.11 MiB。npm run dev:studies / build:studies / preview:studies 使用独立 5174 与 dist-studies。观察页保留为用户已否定的历史试制，不能重新当作正式人物；原图、来源与登记仍保留。
- 最终 verify 六十一项及构建通过；通用十一项、加载七项、五尺寸阅读、故事五项、第三品地狱三项、第五品地狱六项、华服七项、仪式十五项与生产/归档冒烟三项通过。加载专项为 npm run test:loading；npm run test:hells 现在先检查第三品再检查第五品，第三品报告在 work/third-hell-review。register-hell-assets.mjs 自动从全部场景收集 usedBy，保留第三品引用；报告、截图和本轮前基线在 work/optimization-20261212。故事检查新增等待场景图片与转场完成，刷新之后用普通入口继续检查；仪式检查允许不同端口的 Vite 预览共存，仍使用合成波形和临时音源库。未调用真人麦克风或修改用户音源库。
- Chrome 158 的普通首屏冷缓存约 21.97 MiB，之前约 132.41 MiB；手机尺寸约 11.85 MiB。默认桌面就绪约 1.57 秒，短时帧采样中位与第九十五百分位约 16.7 毫秒，仅代表本机。主脚本大块提示仍存在；二维人物及图集群像的原有简化保留。仅本地 5173，无发布；本轮无待补项，下一项可选美术复核仍是用户指定视角下外围会众的遮挡与疏密。

## 2026-12-11 耳机空间音效

- 新增 apps/web/src/headphone-space.ts 与 packages/dialogue-runtime/spatial-audio.ts。原生双耳滤波，默认开启、平滑旁路、同一场景坐标；World.audioFrame() 只读相机和可见人物头部。使用原场景帧回调约每秒三十次同步，没有新增常驻动画循环。
- ScriptureVoice 在用户手势时解锁音频上下文，Ceremony 入席按钮提前解锁后续经文播放。欢迎领声与共诵、人群、Ambience 分层及可用真人合声均接入。释放只断开各自节点，避免暂停、切场景或落座后残留人群；无能力时回退直接播放。原经文与仪式 manifest 字节不变。
- 入席新增“声音设置”，阅读设置首项为“耳机空间音效”。偏好键 buddha-world:spatial:v1。是应用内镜头追踪，不是物理头部或耳机传感器追踪；没有建筑遮挡声学模拟。
- 完整 verify 59 项及构建通过，最终界面修改再构建；浏览器通用 11、入场 7、仪式 15、背景 7、空间专项 6 项通过。空间专项使用真实离线双耳信号，检查左声源、转身、立体声旁路；后续还检查佛陀、无毒鬼王、三个迎请方位、四向人群与停止清理。已查看桌面、手机、长经句与场景截图。冷启动三十秒超时保留在 work/headphone-space/e2e-initial-timeout.log，顺序重跑通过。
- docs/HEADPHONE_AUDIO.md 为设计与限制；npm run test:headphones 为专项。scripts/render-headphone-demo.mjs 可由现有素材重新导出 WAV；本轮 MP3 试听在聊天 outputs/耳机三维环绕-试听.mp3，18.62 秒，峰值小于满刻度。没有增加运行时媒体资产；registry 中仅更新 World 关联代码哈希及其版本。
- 仍为本地 5173，未部署。二维立绘及原美术限制不变；下一项可选美术工作仍按指定视角复核外围会众，不把小立绘移回圆场。声音本轮无待补项。


## 2026-12-11 食指下缘追加精修

- 当前佛陀素材已更新为 cdba207374e0a36d7fd47b8daa7431055fda81dd458f34eb3e28396fd51e3e9d，仍是 1254×1254 RGBA。前轮 b289534c… 是此次修改前版本，不要覆盖新图。最新提示入口为 content/art-reference/hand-edge-polish-20261211/final-prompt.json，manifest 版本 4，主会场资产登记已同步。
- 局部放大精修、整手替换和透明边缘清理均使用内置 image_gen；最终原图直接复制进项目。四指加拇指、近侧食指顺序保留，圈出的下缘小节结与黑色折点修顺。放大局部成品不等同于最终整图，已再次从最终 PNG 裁切检查手部并检查透明外缘。
- verify（59 项与构建）、构建预览通用浏览器 11 项及开发页面图片接入 3 项均通过。初次通用检查被开发服务的热更新导航打断，失败日志保留，转构建预览复查通过。最终 PNG 的页面响应哈希一致；已查看手部、透明边缘、桌面/手机/长经句/图谱/入席和五种第一品场景。报告归档在 work/hand-edge-polish/。保留开发服务 5173，不部署。二维立绘、其他区域不能保证逐像素不变等限制沿用；此轮无未完成项，后续可选美术工作为指定视角的外围会众疏密复核。

## 2026-12-11 刷新入席与膝上手部

- main.ts 通过 navigation.type === reload 统一重置第一品第一句、参会参数和故事返回位置，再进入 ceremony.entry。定帧不再跳过刷新规则。正常导航的品句链接和读取存档保留。已同步 browser-check、cast-browser-check、hell-tour-browser-check 的刷新预期，刷新专项重写为 10 个实际流程；后两个完整专项本轮未运行，只做语法检查。
- 最终佛陀素材为本轮第五次内置图像编辑，1254×1254 RGBA，保存至 apps/web/public/cast/prerendered/shakyamuni.png。膝上四指前后顺序为食指、中指、无名指、小指，另有拇指；用户圈中的重复指甲样凸起已修平。前四版不得作为成品重新接入。采用的完整生成图直接复制，未用程序重绘人物，透明通道保留。
- 来源、旧图、用户纠错截图、编辑输入与最终提示在 content/art-reference/hand-revision-20261211/；docs/PRERENDERED_ASSEMBLY.json 的 handRevisionRecord 指向 final-prompt.json。已运行 register-prerendered-assembly.mjs，只同步主会场登记。PNG SHA-256：b289534cfc7cd780891eafaca0be5b8d184ca926fec5c46e152c90929137c14f。
- 验证：verify 的 53 项与构建、替换图片后的 scene:validate 和 build、通用浏览器 11 项、reading-restart-browser-check 的 10 项、work/refresh-entry-hand/check-hand-in-page.mjs 的 3 项均通过。最后一项核对真实图片响应哈希、图谱资源与刷新入席。所有报告/日志归档在 work/refresh-entry-hand/；已查看最终手部和完整透明图、桌面/手机/长经句/图谱/入席以及五种第一品场景截图。
- 当前只有本地变更，保留 devserver 5173。主像仍为二维透明图，没有真实侧背面与骨骼；生成局部编辑不能保证其他区域逐像素不变。六十会众与圆场留白规则保持。此轮没有未完成项；后续可选美术复核为用户指定视角下外围会众的遮挡和疏密。

## 圆场内清除小立绘（2026-12-10）

按用户要求，半径三十八的圆场内部已清除所有匿名小会众。六十张独立立绘重新散布在圆场外围，另将入席模式原八位座席旁小会众移到两侧外缘；已确认具名主角、圆场和建筑沿用原样。没有重新生成图片。

排布约束在 assembly-layout.ts：圆心 (0, -1)，小会众距圆心至少 42；实际最小约 42.09，考虑图片半宽后边缘最小约 40.46，均在圆场外。保留六十个唯一中景，总群像实例 16,768。participation-garden.ts 使用同一组外围八人位置，避免入席时再次在圈内出现。

完整 verify（53 项与构建）、通用浏览器 11 项及华服专项通过；专项核验全部群像、实际载入的六十位中景和八位入席会众均在圆场外。已查看正面、俯瞰、手机、长经句与其他第一品场景截图，无控制台或资源请求错误。报告与本轮日志在 work/court-clear/，最新画面在 work/celestial-assembly/。仍仅本地，二维立绘及远景复用的简化不变。下一项可选美术复核为按用户视角调整外围疏密，不能把小会众重新放回圆场。

## 2026-12-10 六十华服会众交接

- 已完成六十张独立 image_gen 透明原图，十个主要族类组；中景六十个错落位置逐张各一次，全部远近群像和座席旁八位换用本套素材。旧八人素衣图集仅留档。原有主角、建筑、经文和声音保持既有实现。本轮仅本地。
- 原图与图集：apps/web/public/cast/celestial/。生成提示与哈希：docs/CELESTIAL_ASSEMBLY.json。场景使用 content/art-reference/prerendered/celestial-assembly.json 的六张图集与逐人裁切比例。packages/scene-runtime/assembly-layout.ts 管排布，painted-figures.ts 管群像与近席；总数 16,824，中景间隔最小约 6.30。
- apps/web/src/cast-library.ts 新增“华服会众”，读取同一清单，缩略图单独缓存，详情读取原图。可按族类名搜索；经文引用通过原有简体转换显示。具体衣饰和形貌不冒充经文规定。
- 复现图集：python3 scripts/build-celestial-assembly.py docs/CELESTIAL_ASSEMBLY.json。重新登记：node scripts/register-celestial-assembly.mjs，再 node scripts/register-prerendered-assembly.mjs。前者校验六十张原图唯一与透明、登记新增素材；后者同步共用人物渲染文件。不要重登记无关资产。完整原图保留，不用缩略图覆盖。
- npm run verify（53 项及构建）、TEST_URL=http://127.0.0.1:5173/ npm run test:e2e（11 项）、node scripts/celestial-assembly-browser-check.mjs 均通过。实际查看六组立绘和各场景截图，无请求和控制台错误。专项记录八张实际页面截图、六十个唯一中景、八位近席与六张图集载入，报告 work/celestial-assembly/browser-report.json；通用报告 work/browser-report.json。
- 本机 Chrome 158、1440×900、120 帧采样中位约 16.7 毫秒、百分之九十五约 16.8 毫秒、235 次绘制，仅反映此机此轮。素材包与六十图总览输出至当前聊天 outputs/。
- 简化仍是二维正面立绘和远景复用；没有真实侧背面或骨骼。本轮六十张接入无未完成项。后续可按用户选定视角微调会众的站位与大小。

## 2026-12-10 故事立绘、独立会众与壁画交接

- 本轮最终方向见 STATUS 首节与 ART_DIRECTION 顶部。具名故事人物已转换为同款写实透明立绘，长者子跪地。原建筑保留，业海加入岩岸承托。`story-ground.ts` 与故事 JSON 使用一致的地面/供台高度；透明留边在 `portraits.json` 的 bottomPadding 中扣除。人物根节点在地面，衣摆不摆动、身体不仰俯，也不做上下浮动。
- `painted-figures.ts` 的 mural 分支只用于第四品供养形像：固定朝向、贴寺壁、不受人物转向与衣摆动画影响，不加接地阴影。`buddha-4-mural.png` 为矿物彩绘墙面；梦中仍用 `buddha-4.png`。原先 `image` 类型的觉华如来供像保留，不擅自将不同经文里的供像改成同一种表现。
- 背景与近席使用 `assembly-visitors.png` 的八个独立角色，UV 裁边位于同名元数据；禁止回退至主要人物图集。具名无毒也用新立绘，海面其余动态群体不变。
- `character-labels.ts` 根据 `World.haloBounds()` 将完整姓名框限制在光圈内，避开面部和正文等控件，字形支持竖排、横排与分行。佛祖字号最大；窄屏远处没有安全空间时暂隐，拉近或发言后重新排布，不能将姓名移到无关角色旁。主要菩萨光圈半径为 .95，仍小于佛祖整体光域；样式不变。
- `World.focusSpeaker()` 和 `FirstPerson.lookToward()` 负责平滑转向；拖动/走动会取消自动注视。减少动态时先直接完成坐姿位置，再对准人物。`ceremony.ts` 等待真实 ended 后 300 毫秒翻句，无可读字段落等待 450 毫秒。
- 主佛双手修改、天空无天顶经线收束、本轮新增壁画及全部绘图来源记在 `docs/PRERENDERED_ASSEMBLY.json`。登记脚本 `register-prerendered-assembly.mjs` 更新对应资产；不要使用仪轨重登记脚本覆盖其他聊天新增的校音和入场人群声版本。
- 验证日志 `work/style-refresh/verify-final.log`、`e2e-final.log`、`stories.log`、`figures.log`、`ceremony/ceremony-browser-report.json`。新专项 `check-speaking.mjs` 测真实音频 ended 后 334.9 毫秒、手动转向优先与匿名会众；`check-context.mjs` 验证姓名全框在各自光圈内、贴墙与梦境分支。`check-overlays.mjs` 生成所有第一/第四品故事及发言截图。
- 录音只读核对得到 10.26 秒开经偈 pending，私人原音在 `.local-data/choir/`；未混入网页。聊天 outputs 保存可试听副本和《录音位置与合声操作.txt》。上线仍需共享 HTTPS 后台及持久私有存储，不要将发布前端等同于录音上线。
- 本轮未新增付费 fal 请求，保留原 devserver 5173。二维角色无侧背、骨骼或口型；群像只用八种独立普通会众实例化。后续按用户指定场景校对姿态与手部，不再用统一人物摆放替代经文语境。

## 开始听经先进入开经偈（2026-12-10）

“开始听经”现在直接进入开经偈第一遍，自动播放三遍后进入经文。点击时清理旧迎请的定时推进与人群声，并安排入座；沿用已发布的作者真人原声与合成伴诵。开经偈播放期间隐藏该按钮，避免反复跳转。“从当前经句听起”仍是明确的续听入口。正文白话、前后句及人物消息框保留。

验证：完整 verify（53 项测试与构建）、通用浏览器检查和自动法会 15 项检查通过；实际查看了跳转至开经偈、三遍后正文、桌面/手机及长经句截图。记录在 work/opening-entry/。


## 2026-12-10 本机音源后台与作者声音交接

- 管理入口 `/choir-admin.html`，开发/预览服务共用 `scripts/choir-admin.mjs`。列表只返回必要字段，原音下载仅本机管理路由；不要将 `.local-data/` 放进公开目录。现有一条作者真人开经偈已找回并发布完整两声部，原音保留。
- `choir-curate.mjs` 拆分 prepareMix / publishDraft，试听稿先保存、不自动发布。生成使用异步子进程；索引在音频完整写入后切换。同一服务进程内用共享锁协调发布与撤回；`choir-library.mjs` 共用来源检查和存储校验。不同进程的并发写入仍不适合作为公网生产方案。
- 普通稿是 human-layer，法会继续叠加原领诵；author-duet 含真人领诵和一条现有合成伴诵，直接替换整段播放，禁止再叠加原先两条合成声音。`opening-companion.mp3` 从原有伴诵缓存导出，未新生成。跟念面板可试听当前已发布整段。撤回会使相关稿不可播放和发布。
- 仅作者本人新增了迎请音色复刻授权，私有配置 `.local-data/author-voice/profile.json`，准备脚本 `prepare-author-voice.mjs`。生成器复用其音色，仅 welcome-a/b/c 三句换声；开经偈真人原音未被合成替换，其他玩家授权不包含克隆。请坐标记 2.92 秒绑定新迎请哈希。公开元数据仍标注迎请 synthetic。
- 此次预计增加 9.9329 元，总配音估计 54.8166 元，保留五十五元上限。私有音色标识、上传编号和参考原音均未放进公开文件；原账号 API 调用成功，没有余额不足回执。
- verify 53 项与构建、音源后台 9 项、通用浏览器 11 项、自动法会 14 项、入场声 7 项通过，截图实际查看。报告 work/choir-admin/；专项命令 npm run test:choir-admin。初次验证的既有姓名布局登记失配已核对并只更新该资产哈希。所有测试使用隔离音源库。
- 仍仅本地。作者声部试听位于聊天 outputs/；上线时再接账号权限、持久存储和备份。此轮未更改建筑与人物实现。


## 2026-12-10 入场人群声交接

- 入口已接独立人群声：apps/web/src/arrival-crowd.ts，媒体 apps/web/public/soundscapes/arrival/crowd.mp3，内容与时间标记 content/ceremony/arrival-sound.json。一次生成的原声与原始回执只在忽略的 work/arrival-crowd/，公网登记不包含账户和请求管理地址。说明与提示词见 docs/ARRIVAL_CROWD.md。
- ceremony.ts 在 welcome-a 约 2.4 秒“这边请坐”时开始入座与淡出。时间标记绑定 welcome-a 哈希；换音频后若未更新标记则退回该条结束时触发。FirstPerson.seatingProgress 提供已有四秒动作的实际进度，人群声平方递减到零并停止节点；该文件只新增只读接口，已核对旧哈希并更新关联人物资产版本。
- 暂停、隐藏与录音停止输出；已落座恢复不重播。离席、直接听经、回向和开经偈清理；异步旧加载不能让声音回来。复用背景音量，不要把人群声接进全经循环，也不要误称在线会友实录。
- 新素材本地重处理 scripts/build-arrival-crowd.py，登记 scripts/register-arrival-crowd.mjs。只重建素材不需再次付费生成。固定迎请与经文配音未改。
- verify 47 项、通用浏览器 11 项、自动法会 14 项、入场专项 7 项均通过；截图已查看。入口校验 npm run test:arrival。测试浏览器串行运行可避免多页面同时加载高清资源的冷启动超时。报告 work/arrival-crowd/，试听聊天 outputs/入场人群声-落座淡出试听.mp3。

## 2026-12-10 阿弥陀佛校音交接

- 用户指定阿弥陀佛的阿读 ā，不读 ē。规则 amitabhaPronunciation 在 scripts/speech-pronunciation.mjs，合成用“啊弥陀佛”及 a1/mi2/tuo2/fo2；显示文字不变。仪轨生成器仅取此共享规则，保留其他真言已有输入。
- 已执行 generate-ceremony-voice.mjs generate --entry welcome-c，只增加一次请求并替换该段；其他十一段仪轨及全经八百四十八段原文件、文字、缓存均复用。不要为此重做全经。仪轨资产登记版本已单独更新，没有重登记其他美术。
- 完整 verify（42 项与构建）、十二项仪轨设置/读音缓存匹配及解码、网页实际载入新音频并正常播放/暂停均通过。报告、差异和日志在 work/amitabha-pronunciation/，试听在聊天 outputs/阿弥陀佛-阿音修正试听.mp3。当前页面已缓存旧仪轨时需要刷新再入席。

## 2026-12-10 最终方向：建筑保留，人物使用高清二维层

当前采用原有建筑网格 + 高清人物透明图 + 分层云海与虹彩光圈。用户明确满意原天宫和场景建筑，不得以新宫阙平面图替代。人物建模路线已停止，历史 character-study.html 不代表认可成品，也不要继续付费人物生成。

八位图片在 apps/web/public/cast/prerendered/，来源和精确提示在 docs/PRERENDERED_ASSEMBLY.json 与 content/art-reference/prerendered/。painted-figures.ts 管理独立图比例与朝向，radiance.ts 管理同款大小光圈，heaven-atmosphere.ts 只叠加天空云层。world.ts 仍调用原 environment(new Craft(),'heaven')，保留建筑与原动态顶盖。first-person.ts 调整进入时望向位置，给面部与顶部控件留空间。

生成宫阙全景只取无建筑的中上部云天，不渲染其宫阙部分。二维人物没有侧背面、口型或骨骼动作；远处旧彩绘会众尚未重制。固定经文、声音和其他故事建筑未改。用户只看本地，不部署。

最新 verify（41 项测试与构建）、test:e2e 与 test:figures 已通过；主要截图在 work/prerendered-review/。八位新版人物也接入诸众图谱，外观描述读取同一份 portraits.json，避免名录与会场显示不同造型。更新这些资产后运行 node scripts/register-prerendered-assembly.mjs。

## 2026-12-08 音声背景与否读音交接

- 背景已完成：十六段各三十秒与六十四秒底韵，文件 apps/web/public/soundscapes/，来源与制作说明 docs/SACRED_SOUNDS.md。按第一品第七、八句名目作艺术声景，没有新增语音、音乐服务收费，也没有修改系统路由。
- 生成器 scripts/build-sacred-soundscape.py，依赖现有 work/buddha-voice/.venv 的 numpy/scipy 与 work/media-tools 下 FFmpeg。声景改动后运行生成器和 scripts/register-soundscapes.mjs，更新素材哈希；不要批量重登记无关美术。
- apps/web/src/audio.ts 管理实际音频、四秒交叠、最多四段解码缓存、试听恢复及前景压低。main.ts 接经文、设置与主声音开关；ceremony.ts 通过 foreground 回调单独通知仪轨声音，避免经文状态覆盖共诵压低。背景默认百分之五十五，经前景播放再乘百分之三十二。设置零音量可单独静音。不要把无词合声说成玩家录音。
- scripts/speech-pronunciation.mjs 新增汝知数不→汝知数否，并指定 fou3。只重做 dz01-pT13p0778a1313-c0022，847 段复用，848 段完整，86 条规则。原文没有修改。纠正输入、差异及新音频证明在 work/sacred-soundscape/pronunciation-audit.json。
- 本轮完整 verify（41 项）、test:e2e、test:sounds（7 项）及自动法会（14 项）均通过。十七段背景客观音频校验通过；桌面、窄屏、长经句及各场景截图已查看。报告在 work/sacred-soundscape/，原通用报告在 work/browser-report.json。新调度、并发前景、异步关闭、缓存和加载失败测试在 tests/ambience.test.ts。
- 输出包位于 [本机目录]/Documents/Codex/2026-12-07/kan-y/outputs；第一品完整配音重新导出为 917.612 秒。混音试听为离线示例，网页现场以随文轮转播放。背景是合成意境，不是历史或实录音效；下一步可按用户试听对低吼、雷声与总体音量微调。既有美术简化见下方参会交接，仍只本地预览。

## 2026-12-08 最新阅读界面要求

开场只有开经偈三遍；欢迎与入座保留，末尾回向保留。正文必须默认显示原有 `.dialogue`（经文、白话、上／下一句、重听与进度）和人物消息框，不能再被参会模式整体隐藏；正文不提供回向或录音按钮。录音只选开经偈和回向偈。顶部保留暂停／继续，手动翻句与翻页键遵循当前播放状态。

手机第一视角中的场外发言通过 `placeSpeakerNotice` 放置姓名消息框，避免面部和行走控件，不连向不存在的屏幕人物位置。旧逐句模式仍使用原来的脸部避让布局。完整 verify（三十四项测试）、十四项参会专项和原有浏览器回归已通过，已查看桌面及手机实际截图。验证报告在 `work/reading-restoration/`。

## 2026-12-08 参会与真人合声交接

- 保持本地，不部署。`npm run dev` 同时提供法会、私有录音库与同听状态；入口 `/?法会=地藏经&参会=1`。`.local-data/` 禁止入库或作为静态文件公开。
- 入口与仪轨控制在 `apps/web/src/ceremony.ts`，跟念/双同意/试听/提交/撤回在 `choir-recorder.ts`。仪轨及独立合成音频见 `content/ceremony/liturgy.json` 与 `docs/CEREMONY_AUDIO.md`。保持固定经文不变。
- 第一视角在 `packages/scene-runtime/first-person.ts`；植物与近处参会园林在 `living-plants.ts`、`participation-garden.ts`。主角保留单层彩绘。不要把三维佛像试验或旧泥塑接入。
- 同听前端 `apps/web/src/presence.ts`，内存心跳与席位分配 `scripts/presence-store.mjs`，布局 `packages/dialogue-runtime/presence.ts`。首版六十三席、五秒更新、四十五秒超时，临时编号非账号身份；同浏览器多窗口合并。共享的是在线与席位，不是播放进度或人物动作。真实跨设备/公网尚未部署。
- 录音后端 `scripts/choir-store.mjs`：本机来源、六兆字节、单声道十六千赫兹波形、最长三分钟、静音检查、授权版本、私有文件、上传幂等与凭证撤回。索引和播放均排除已撤回来源。作者工具 `npm run choir:curate` 的具体用法见 CEREMONY_AUDIO；接入前人工试听。
- 静态站点单独托管不能提供录音与多人状态。未来可用一个共享后台同时服务录音与席位，配持久音频存储；公网部署前再接上实际同源域名、访问控制、容量与频率限制，以及整理流程。当前 API 刻意限制本机，不应直接暴露开发服务器。
- 本轮命令：`npm run verify`、`npm run test:e2e`、`npm run test:ceremony`、`npm run test:presence`。报告及实景截图在 `work/participatory-assembly/`；完整经文单位边界遍历八百四十九屏，浏览器真实音频八倍速覆盖仪轨和跨品/结尾，不等于逐音节人工审听。
- 真人音源尚无：作者与玩家录音不能用合成示范冒充。当前树草更有体积，但仍是程序化植物；近处会众缺少完整坐姿/侧背面。下一项是坐姿人物与树冠材质精修。


先读 AGENTS.md、STATUS.md、CONTENT_GUIDE.md、ART_DIRECTION.md。保持全中文网页、彩绘而非雕塑的形象、半透明光体、佛菩萨较亮、细彩色毫相光。用户只看本地，不部署。

项目位于 [本机目录]/Downloads/buddha-world，本地 http://127.0.0.1:5173/。开发服务保留；若退出，运行 npm run dev -- --port 5173。旧线上站点未更新。

## 诸境地图交接（2026-12-07）

用户当前把本地图任务收束为只精修极乐世界，不再制作其他世界。环境模块 detailed-worlds.ts、pureland-city.ts，人物模块 inhabitants.ts 与新增 conversation-crowds.ts。此前其他场景的代码和画卷保留，不继续扩展，也不称全部条目精修完成。

极乐世界以 T12n0366 的金地、七宝池和四色莲花为近景，补入 T12n0360 的周满宝树与楼阁、T12n0365 的虚空罗网和第九观佛身。source XML 不改；content/world-atlas/art-direction.json 与 sukhavati-guide.json 保存精确段落标识，经 build-world-atlas.py 重建为一百六十一条依据。“三辈／九品”没有改成实体三层国土，飞行姿态和问答措辞明确标为艺术表达。昼度树引用已限定《长阿含经》卷二十，避免同名阿修罗城叙述的首项误匹配。

内置生成原图在 public/atlas-art/ 和 atlas-people/；准确提示词见 ATLAS_EXPANSION_PROMPTS.json、SUKHAVATI_EXPANSION_PROMPTS.json、新增 SUKHAVATI_CONVERSATION_PROMPTS.json。极乐现有一百二十位行走、三十二位飞行游众，以及十组各四人的交谈人群。新增一百位路人分四个实例化批次。人物保持单层彩绘，水平朝向相机；只有沿路线平移、起伏和轻微倾身，没有骨骼行走、口型或背面。

十组完整对白在 content/world-atlas/sukhavati-conversations.json，画面每六点五秒轮换一句，各组错开起始时刻。历史人物的姓名及事迹使用独立 history/X78n1549.xml 快照，《净土圣贤录》归后世传记，不加入二十部佛经原有来源计数。三袁同席是艺术编排，记梦中的相逢关系在介绍里说明。袁中道记梦确有地居、虚空宝阁及更高住处的叙述，不能只用三辈九品回答用户的层次问题，也不能将记梦拼成通用三层地图。对话为本项目撰写，不能冒充历史原话。

python3 scripts/build-sukhavati-history.py 重建精确引用索引，--check 验证快照、定位词、说话人和对白。运行 node scripts/sukhavati-conversations-browser-check.mjs 验证十组实际可见且气泡不重叠、自动轮换、逐句阅读、来源、走近、减少动态和手机名录。实景截图与通过报告在 work/atlas-v6/，已实际看图。入口加 沉浸=1 可直接显示全景；手机查看全部组别使用“十处交谈”名录。

viewer.ts 按极乐配置启用泛光，主莲池使用 Reflector，并限制静止镜头的反射刷新；其他场景恢复各自天空及后期。离境释放反射目标、人物几何和光背纹理；缓存人物原图及摄影材质。人物必须在静态场景合并完成之后加入，以保留更新与交互。

当前完整 verify（十六项测试）和全部一百二十二项地图回归通过；极乐专项也通过，实际看过桌面、手机、近地及问答截图。记录见 work/atlas-v5/ 与 work/atlas-check/。更新已登记的地图文件后运行 node scripts/register-atlas-expansion.mjs，不能替其他并行任务重写其资产哈希。下一步美术应细化近处宫殿的门窗、檐饰和宝池至楼阁的路径连接；当前仍未达到概念图细节。

最新十组会友版本的完整 verify 与指定现有本地服务的 test:e2e 均通过；详细日志在 work/atlas-v6/verify.log、e2e.log。

以下保留前轮南赡部洲等迭代说明。

最新一次三维细化仅针对南赡部洲：landscapes.ts 按场景标识转入 jambudvipa.ts；另外三洲仍使用原有 humanWorld。近景采用实体曲线树干/盘根、实例化叶片、带表面贴图的石阶栏杆和塔体；大地形、河道、山脊均为网格。天空为日出环境贴图配云层，树林远景使用透明树叶片；不是完整体积云或每片远树叶单独建模。意境画卷仍独立切换。

本次最终检查通过：完整 verify、最终场景校验与构建、南赡部洲专项、原有法会浏览器检查，以及全部 122 项地图回归。新记录在 content/world-atlas/review/landscape-validation.json；实景截图在 work/atlas-v3/。测试通过只说明所列功能与加载检查通过，美术质量仍以实际画面对照为准。

viewer.ts 新增按场景配置的光线与局部清晰阴影，材质载入后更新静态阴影；缓存天空资源并防止切境后的异步回写。改用当前 Three.js Timer 与 PCFShadowMap。模型释放时清理实例化缓冲和场景私有雾纹理；共享摄影纹理保留复用。资源在 public/atlas-materials/，共约 15.5 MB；源文件记录与 WebP 转换在 ATLAS_LANDSCAPE_ASSETS.json，原始下载在 work/atlas-v3/source-textures/。材质来源为 CC0，不涉及下载 B 站视频或取得视频中的三维模型。

新的专项脚本为 scripts/atlas-landscape-browser-check.mjs，覆盖真实视点、环绕视差、逐级下台阶、刷新与画卷切换、切境、手机布局和帧间隔采样。用户仍要求达到画卷美感；目前没有达到，下一项美术重点是自然枝形与树冠密度、岩壁侵蚀细节、聚落形制和水面反射。不要把本次样板推广为全部 122 处已经精修。

最新美术重做：默认总览为须弥二维意境画卷，须弥、南赡部洲、铁围山有独立生成画卷与三维模式切换。`画面=空间` 强制显示三维；画卷允许拖动和缩放，进入近地漫游会切换至三维。图片保存在 apps/web/public/atlas-art/，原始提示词保存在 docs/ATLAS_ART_PROMPTS.json，已登记来源和哈希。生成图只是美术目标，不能称作已完成的三维模型或经文证据。

新模块 packages/world-atlas/scenery.ts 负责地形噪声、矿物材质、树叶、云与天空；landscapes.ts 负责须弥世界、四洲河谷和铁围/寒热地形；art.ts 负责画卷与场景的对应。viewer.ts 放宽相机范围、按地形调整漫游高度，画卷模式降低三维绘制频率。models.ts 的合并保留纹理坐标、颜色和实例化数据，并区分自然地面、净土地面与天界空间。不要恢复旧的 180 单位视距限制，它会把大型世界截成局部特写。

三维仍是空间与构图原型，建筑、植物变体、岩体细节和材质尚未达到画卷质量。下一项具体工作为逐处制作独立地形和近景资产，并用固定的人眼镜头与画卷对照验收，不能以全入口可点击代替美术完工。新检查脚本 scripts/atlas-art-browser-check.mjs；过程截图与日志在 work/atlas-v2/。

默认入口已切换为诸境地图。《地藏经》使用 `?法会=地藏经&品=1&句=1`，旧品句链接兼容，法会工具栏可返回地图。地图模块独立于逐句叙事引擎，未改固定经文快照。

入口文件：apps/web/src/atlas.ts、atlas.css、boot.ts；场景文件：packages/world-atlas/；资料：content/world-atlas/catalog.json 与 source/。目录 122 项，二十部经论、138 条定位依据。背景、法会出处、四级世界层次和艺术说明均在详情中；具体关系、局限及视频取得情况见 WORLD_ATLAS.md。

已通过完整内容/资产/测试/构建校验及地图专项浏览器检查；地图全量渲染、搜索、手机、层级切换、出处和地藏往返均通过。命令为 `npm run verify`、`node scripts/atlas-browser-check.mjs`、`python3 scripts/build-world-atlas.py --check`。记录在 content/world-atlas/review/；截图与日志在 work/atlas-check/。

原有法会浏览器检查最终亦通过：`TEST_URL=http://127.0.0.1:5173/ npm run test:e2e`。指定现有开发服务可避开默认预览端口被其他任务停止的影响。最终日志为 work/atlas-check/final-e2e.log。

当前是可扩展的场景首版：同类世界复用模型构件，星光和背景属艺术处理，不宣称穷尽全藏、精确复原天文位置或已完成其他经典逐句法会。下一项环境美术工作为按引用逐处细化地形、建筑、植物及材质。不要把视频截图当作已获原始模型，或声称取得了本轮被 412 阻断的完整视频。

## 地藏法会当前实现

法会既有佛菩萨维持 painted-layer 单层并水平朝向观察者，volumetric-figures.ts 及旧侧背挤压实验不再使用。第一品无毒鬼王在 painted-figures.ts 使用独立三维模型分支。佛像新网格另在 buddha-study.html 评审，尚未替换法会。六位主要菩萨仍为主佛一半，只有释迦放射光束，其余保留光背和光体。

chapters/ 中十三品共 849 屏、91 个场景配置，原文、白话、镜头、角色、事件和保存恢复逐屏对应。目录平列十三品。简体只在显示转换，底本保持原样；旧繁体偏好已覆盖。第四品新增另一国王、光目母亲转生的婴儿；cast:build 和 register-cast-assets.mjs 可保留章节补充人物与来源。

第五品 45 种不同地狱名号与 8 幅补充意象，共 53 图。hell-scenes.json 保存名号与艺术边界，hell-environments.ts 使用弧面主景和背景球，支持环顾、有限移动。读到对应原句自动切景，地藏消息框与白话对应，收束回法会。不是 53 套完整三维模型。准确提示词、生成路径与审阅在 HELL_ASSET_PROMPTS.json，文件哈希在资产登记。

第一品现为直接三维游历：advance 与 enterStory 不再创建或打开 StoryPlayer，故事菜单没有二维海报，原文持续逐句推进。story-films.json 与 StoryPlayer 源文件保留为历史素材和字幕记录，不参与叙事入口；门内短预览继续使用视频纹理。

## 性能与布局

World 关闭拖动阻尼，停手和松手均不漂移；拖动暂停门内视频、泛光及界面背景模糊。持续慢帧自动降分辨率。天宫只构造一次，跨品与故事返回时复用；场景人物分别释放。静态建筑合并后移除空组并冻结变换。地狱图片按需加载、预取下一幅，最多缓存五张，显示中文加载提示。Vite 忽略生成素材目录和 work，避免批量写图反复刷新阅读页面。

正常拖动采样在 work/performance-interaction.json，环境为本机谷歌浏览器、1440×900，不能推广到其他设备。该测试另外注入持续慢帧验证自动减负，单独标记 simulatedLoad。切品背景复用与构造耗时在 hell-tour-browser-report.json；首次建造与缓存切换不能混淆。

用户的旧页面曾保留早期界面脚本，出现标题工具栏下移、缺少白话与诸众入口；实际刷新后正常。布局专项包括 1440×900、825×798、390×844、320×640、844×390。320 宽工具栏放第二行，横屏收紧标题，避免与场景信息重叠。

## 检查与复现

先 npm run verify。浏览器检查串行运行，不能与重建 dist 同时进行。现有预览端口 4177：TEST_URL=http://127.0.0.1:4177/ npm run test:e2e；另运行 npm run test:stories、npm run test:figures、npm run test:hells、node scripts/reading-flow-browser-check.mjs、npm run test:performance。图谱专项 npm run test:cast 使用现有 5173 开发服务。

报告在 work/browser-report.json、full-chapters-validation.json、story-browser-report.json、figure-browser-report.json、hell-tour-browser-report.json、reading-flow-browser-report.json、performance-interaction.json。截图在 work/screenshots/，必须实际看图。旧 volume-browser-check.mjs 和 volume 报告不代表当前实现，不应作为本轮验收使用。

还原边界：未规定的容貌、建筑形制、巨构尺度是艺术设计；群像复用图集，并非每个实例独立绘制或实际无限。地狱以环境象征苦境，不补配经文未说的罪因。后续精细美术可逐处完善地形与环境动态，人物沿用当前已确认形象，三维样模需通过形貌检查再替换。


较早一轮全局校验曾被并行地图资产登记哈希阻断，当时未替另一任务修改登记。2026-12-07 最终复核已通过完整 verify，当前结果见本页末尾第一品验收记录；早期日志只保留为过程记录。


## 对话框避脸与配音接手（2026-12-07）

apps/web/src/speech-placement.ts 接收完整脸部矩形，候选位置禁止与任一脸部区域相交，并优先侧边；小幅固定偏好避免左右对称位置因浮点误差反复跳动。packages/scene-runtime/world.ts 的 speakerFace 随相机缩放和朝向投影头脸范围。main.ts 使用实际消息框高度；无安全位置则隐藏浮动框，底部经文仍完整。短连接线最多二十像素，在脸部安全区外截断，圆点已移除。不要改回指向嘴的端点。

本次构建与三十种组合的浏览器专项通过，已实际看桌面、窄屏、近距离及其他人物截图。专项脚本与报告在 work/speech-placement/check.mjs、report.json；原有 test:e2e 在独立生产输出上通过，记录在 full-browser-report.json 和 e2e-isolated.log。开发页面曾因其他改动自动刷新打断测试，因此使用 work/speech-placement/site 的独立预览复测，保留原本 5173 服务。全局 verify 仍有素材登记缺失，单独 npm test 有两项经文引用哈希不一致；本次未改动相关经文或资产登记，不将其写为通过。

配音本次仅评估：可用 IndexTTS 的参考音频功能生成角色音频（https://github.com/index-tts/index-tts），或用 MiniMax 的文字声音设计（https://platform.minimax.io/docs/api-reference/voice-design-design）先设计低沉、浑厚、慈和而庄重的普通话男声。现有项目未接入这两者，也未生成样音。接入建议为逐句预生成音频、按经句稳定标识和 speakerId 绑定，前后句切换时停止旧音频；佛祖轻回声独立处理，避免背景声进入每句配音。试听起始参数可取混响占比约一成、衰减约一点二至一点八秒，再以字音清晰度调整；这些是制作建议，不是已验证音效。下一步先选定参考音色，制作一小段经文试听，再决定批量生成。

## 第一品当前细化入口

新增 story-v2.ts、story-materials.ts、story-creatures.ts、sea-world.ts。环境纹理加载前置于 loadAssets，Vite 不再忽略 public/stories 的新文件，避免存在的图片被开发服务器误回退为网页。asset-loading 失败显示资源错误，data-ready 只有成功后为真。World.cachedStories 复用林苑、塔寺、居舍、业海；无毒按模型分支更新，其他既有人物维持彩绘。模型动画不得合并掉移动关节。

speech-placement.ts 避开所有可见面部，并保留安全的上一位置；main.ts 的位置缓存以经句、相机及视口为依据，静止视角不会因人物浮动而重新排版。横屏高度不够时连同短引线隐藏，上下句和完整底部经文仍可使用。

婆罗门女与鬼王现在在海上高空对话，sea-observe 按钮直接把视点移到海面互动。回到讲述仍用 follow。原文第 49–52 个零起始索引切到 family，导入脚本已保留该映射；母亲回忆透明度可正确回退，128–130 的生天提示属于艺术表现。explanations.json 与历史 story-films.json 的引用哈希已同步。

当前独立佛像样模：apps/web/buddha-study.html、apps/web/src/buddha-study.ts、public/experiments/buddha-prototype-v1.glb。只做可绕看的初步评审；面容和手部须继续手工调整模型及纹理坐标。请勿把它当成已达成原图完全还原。完整贴图生成受公共服务计算时限约束，形状生成已成功，之后使用本地建模软件贴图、简化并烘焙。

本轮素材与确切新提示词见 FIRST_CHAPTER_ASSETS.json；较早林苑、塔寺、居舍与叶簇记录为制作要求摘要。登记命令 node scripts/register-first-chapter-assets.mjs 不改并行地图资产自身哈希。所有工作保持本地，不部署。


## 人物配音接手（2026-12-08，全量完成）

用户已授权二十五个角色的配音及八六版参考声音：佛陀沿用已确认的如来音色；旁白参考唐三藏；观音参考八六版观音；婆罗门女悲伤并在救母哀求处抽泣，其余角色选庄重预设声音。充值后已完成全经 848/848 段，覆盖十三品、二十五个角色，缺失 0、待校音 0。第一品 139 屏中一屏标点静音，138 段音频含 20 段旁白和全部人物对白。全部旁白 114 段，释迦 380 段，地藏 185 段，观音 7 段；全部音频约 6822.1 秒。

历史停机原因是 MiniMax 明确返回 1008 insufficient balance，充值后已恢复并正常完成。第一品日志 resume-chapter-one.log；全经日志 resume-all-roles.log 最终 status=complete、available=848，生成锁已释放，没有配音进程继续收费。完成命令为 `node scripts/generate-buddha-voice.mjs generate --rpm 18 --concurrency 3 --budget-cny 55`。充值账号官方额度为每分钟二十次，脚本保留两次余量，并用全局间隔与限流退避。本地累计估计费用 44.5187 元，包含此前生成、三种自定义声音首次正式使用和历史未确认请求的保守预留；不是精确账单。预算参数是整份本地 ledger 累计估计上限，不是单次新增费用。无需再次全量生成。

脚本已从佛陀扩展为全角色，名称保留 generate-buddha-voice.mjs 兼容旧命令。`--speaker` 接受逗号分隔的角色标识，`--chapter`、`--segment`、`--changed-only` 可定向生成。`--ready-only` 只用于准备阶段；目前所有音色配置已就绪。缓存标识保持原佛陀算法，文字和读音规则不变的文件直接复用；音效变化只重做本地处理。SIGTERM/SIGINT 会等正在进行的请求落盘后停止，可安全接续。

原如来参考来自央视电视剧官方第四集，371.5–396.5 秒；唐三藏与观音来自官方第六集 https://www.youtube.com/watch?v=NvCZHcNRf4w 。两种音色的片段区间、验证信息与私有音色标识在 work/buddha-voice/profiles/；参考片段与画面亦在 work/。唐三藏片段 712.65–725.05 秒，观音为 2631.55–2634.8、2644.9–2652.9、2672.2–2677.8 秒。不要套用其他版本字幕时间。原始影视对白不分发到 public。

密钥仅在已忽略、权限 0600 的 .env.local。用户强调不得影响 Codex 路由：不修改系统代理、全局模式、代理规则、路由表或 hosts。minimax-direct.mjs 只将具体 API 请求绑定 en0，使用国内 DNS 的真实地址和正常 TLS 验证。密钥经 curl 标准输入传入，不写参数、日志、前端或交付文件。参考试听下载亦只对下载请求直连，未更改全局环境。

统一播放目录为 apps/web/public/voices/manifest.json，各角色音频位于独立目录。legacy 的 shakyamuni/manifest.json 不再由前端使用。scripture-voice.ts 支持角色、经句、原文与路径严格匹配，轮询目录、导航和页面恢复时检查更新；刷新目录不打断相同音频。Vite 不能忽略 public/voices，否则启动后新增文件会返回 HTML；现在保留文件监听，通过 hotUpdate 返回空模块集合避免阅读重置。请保留这一修复。

注音资料在 work/buddha-voice/pronunciation-pages/，83 张图片与对应 OCR JSON 齐全；识别引擎为本机 Vision，通过 Objective-C 调用。Swift 编译因本机 SDK 不匹配失败，未修改系统工具链。实际核对的规则在 scripts/speech-pronunciation.mjs 与 docs/SPEECH_PRONUNCIATION.json。替换及演出标签只写 speechText；text 始终是固定底本的简体显示。用户明确要求万行的行读 hèng，耨读 nòu，不能写成糯。带不同传统读法的蚖、诤按用户给出的注音图处理。

最终已执行严格登记 `node scripts/register-buddha-voice.mjs` 和 `npm run voice:validate`，未使用 --partial。完整模式拒绝任何缺失或尚未套用新读音的音频。清单 work/buddha-voice/coverage.json 记录 available=848、missing=0、pendingCorrection=0、complete=true、errors=[]。全量文件与哈希已写入资产登记。以后改读音只定向重做受影响经句，再严格登记和核验。

最终记录均在 work/buddha-voice/：final-all-roles-verify.log（经文、场景、二十项测试、类型与构建通过）；final-all-roles-browser.log 与 browser/report.json（三十八项通过，二十五个角色逐一实播，pendingRoles=[]）；final-all-roles-full-browser.log（TEST_URL=http://127.0.0.1:5173/ 的十一项全站回归通过）；final-decode.log 与 decode-audit.json（848 段实际解码通过，failed=[]，旧结果仅在哈希相同时复用）。live-assets-check.log 已验证新增 MP3 范围请求、目录自动更新且不重置阅读。browser/ 保存实际查看的桌面、390 与 320 窄屏截图。早期资源索引和未启动端口的失败已有成功复测，不能作为最终状态。此次恢复中本地 5173 服务曾退出，已重新启动并复测通过。

输出目录为本聊天 outputs/：第一品-全角色完整配音.mp3（138 段，917.712 秒）及第一品完整配音-经句索引.json。合并时逐段解码后统一编码，避免直接拼接 MP3 累积编码填充；索引依据实际采样长度，最后一句结束时间与总时长一致，最新检查见 le-review/first-chapter-export-check.json。唐三藏、观音及婆罗门女独立试听仍保留；较早第一品-已完成角色对白试听.mp3 只含 118 段，不含旁白，已由新版完整试听替代。全量完成不代表逐音节人工听审；若用户指出具体读音，仅修对应规则与经句。原有美术边界不变，本轮没有继续修改或接入已取消的佛像三维试验。


## 乐与向者校音接手（2026-12-08）

新增五条词组级读音规则，总计八十五条。向者→像者并指定 xiang4 zhe3；知苦乐法→知苦药法、愿乐欲闻→愿药欲闻并指定 yao4；伎乐→技月、歌乐→歌月并指定 yue4。安乐、妙乐、快乐、涅槃乐等仍按注音读 le4，不全局替换乐。源图 page-0-008 特别标知苦乐法为 yào，不能仅凭现代常见读法决定。docs/LE_PRONUNCIATION_REVIEW.json 逐条记录全部 48 处、句号和图源，计 5 yào、2 yuè、41 lè。page-2-070 的 OCR 有误识，已直接看图；其异文不改入固定底本。

work/buddha-voice/le-review/ 保存原始目录快照、source-lines.json、五张注音核对截图及 change-audit.json，实际仅 8 个目录项换成新音频，840 段原文件及哈希均保持不变。generation.log 为成功生成记录；decode.log 为 848 段解码通过，其中 840 个哈希复用已有成功结果；browser-report.json 为 8 段新音频逐一实播和原字保留检查，桌面与手机截图已查看；tests.log 为 22 项通过；build.log 为最终成功构建。辅助 ASR 只用来排查明显遗漏，不冒充声调人工听审。

verify.log 仍记录 scene:validate 被 first-chapter-animated-creatures-v2 的 story-v2.ts 哈希不一致阻断；该文件本次未改，也未直接重写登记以掩盖差异。最初构建遇到正在变化的 Vite 配置引用 Node 类型而缺声明；随后配置外部更新移除了该引用，重跑构建通过，本次未改 Vite 配置。后续整体场景工作应核对该资产后正式登记。

本聊天 outputs/ 中新增向者-修正试听.mp3、愿乐欲闻-修正试听.mp3、乐字逐处注音核对.txt；第一品-全角色完整配音.mp3 与经句索引同步更新为约 917.712 秒。规则与所有音频已经严格重新登记，当前仍是 848/848 段，missing=0、pendingCorrection=0。后续修正继续定向重做，避免重复生成整部经。

## 第一品最终验收（2026-12-07）

完整 npm run verify 通过，含经文完整覆盖、十三品八百四十九屏及九十一个场景校验、资产登记校验、十六项测试、类型检查与生产构建；日志为 work/chapter-one-v3/final-verify.log。此前登记缺失与引用哈希阻断已解决，历史失败记录不代表此次最终状态。

第一品专项、故事直接入境、顺读、人物方向及原有全站浏览器回归均通过，并已实际查看截图。第一品最终记录为 work/chapter-one-browser-report.json，独立佛像正侧背预览记录为 work/buddha-model-v1/browser-check.log。业海本机 1440×900 采样一百四十帧，帧间隔中位数与百分之九十五分位均约十六点七毫秒，自动渲染比例零点八五；此结果不保证其他设备性能。

美术边界不变：业海人物与怪兽仍为动态初版，细节低于二维构图；佛像面容、手和莲花仍需对位，未替换法会形象。仅本地预览，未部署。


## 佛像三维试验停止与刷新规则（2026-12-07）

用户已取消佛像三维模型，已停止头部修整并关闭样模预览；主法会始终保留认可的单层彩绘，不接入该样模。旧文件仅为历史试验资料，不作为待完成美术目标。

用户明确要求刷新回到当前品第一句。main.ts 通过页面导航类型区分刷新与普通打开；刷新时保留品号、将句号归一并清除旧传送门返回位置。指定品句链接仍可直接到指定经句，重新打开法会仍可读取存档。此规则取代文档较早的“刷新恢复原句”描述。

刷新专项最终通过：第一、第五、第十三品刷新均保持品号并回到第一句；故事刷新清除旧返回位置，普通指定链接与再次打开存档仍正确。报告 work/reading-restart/browser-report.json。完整 verify 与最终构建通过。首次专项因等待页面 load 超时，改为等待页面正文和实际场景就绪后复测通过。

## 可移交的源码快照

此目录是从原工作区单独整理的发布版本。已保留可运行的法会、地图、经文底本、配音和图片，移除本地密钥、个人录音、制作缓存、美术参考图、历史模型和私有部署配置。历史条目中的本机路径已脱敏。当前版本需要 Node.js 24、Python 3 与 FFmpeg。

本机已运行 npm run verify，通过 100 项测试、底本和资产检查、类型检查与生产构建。npm run test:e2e 的 11 组检查通过，未记录脚本错误和失败请求。已查看天宫、业海、塔寺、居舍、长者往昔与窄屏长经句截图。旧有的大分包警告仍在，未实测真机。
