# 运行与部署

当前用户要求仅本地预览。开发服务需在用户查看期间保持运行，本轮不调用发布或更新线上站点。此前已发布的网站仍是旧版。

项目根目录：[本机目录]/Downloads/buddha-world。

`npm install` 安装依赖；`npm run dev` 启动开发预览。若本机包缓存权限有问题，可临时用 `npm_config_cache=work/npm-cache npm install`，无需修改系统目录权限。

`npm run verify` 执行内容、场景、状态及生产构建。`npm run test:e2e` 使用本机安装的谷歌浏览器运行隔离测试，并按需启动生产预览。没有该浏览器时先安装受支持的浏览器或修改测试启动配置，不能把未执行测试报告为通过。

生产输出为 dist。所有人物模型与纹理从同一站点分发，不依赖访问第三方素材域名。深链接通过查询参数读取经句，例如 `?句=15` 或 `?章节=业海问答`；刷新不依赖服务端路由。

正式构建仅包含地图、法会和本机音源管理。历史人物模型及试验已完整移至 `archive/character-studies/public`，不再复制到 `dist`。历史观察页单独使用 `npm run dev:studies`，或先 `npm run build:studies` 再 `npm run preview:studies`；入口在本机 5174 的 `/character-study.html` 与 `/buddha-study.html`，产物为 `dist-studies`。这些仍是未获认可的历史试制，不是法会的正式人物。

本地预览兼容仍打开的旧版本：`runtimeAssetCompatibilityPlugin` 把已改为交付副本的旧人物、故事和地狱图片地址临时重定向到新图片。否则静态预览的页面回退会把旧图片请求返回成 HTML，产生“经文在、画面无图”的问题。该映射属于 Vite 预览服务；将来若获准部署到其他静态主机，必须同步配置同类重定向或保留兼容图片，不能仅上传目录后假定旧页面仍可用。

本地音频由同一预览插件中的 `voiceAssetMiddleware` 从 `apps/web/public/voices` 读取，支持完整请求、字节范围和 HEAD；打开文件后以同一文件描述符读取，目录原子替换不会造成长度与内容不符。这样重新构建 `dist` 时已打开的页面仍能载入配音。仅覆盖严格匹配的公开音频与配音清单路径，不开放私有录音或工作目录。播放器遇短暂音频失败先刷新清单，最多自动重试两次；手动暂停、换句、关闭和离开页面会取消旧重试。更新播放器后，已打开的旧页面须重新载入一次。

更新图片后执行 `npm run textures:build` 和 `node scripts/register-runtime-assets.mjs`，再运行 `npm run verify`。转码需要本机 Python 的 Pillow；原图保持原路径，交付副本位于 `apps/web/public/runtime-textures`，清单位于 `content/art-reference/runtime-textures.json`。清单记录原图哈希与两个尺寸版本；全部成功后才替换清单。正式构建只复制引用的交付副本，以及仍被其他页面使用的原素材；缺少副本会停止构建。

本轮加载与阅读专项为 `TEST_URL=http://127.0.0.1:5173/ npm run test:loading`。它在隔离浏览器中模拟当前场景和旧场景图片失败，检查局部重试保留进度、桌面与手机首屏体积、大字与完整经句，以及五种尺寸布局。仪式专项使用动态空闲端口、独立预览进程和临时音源库，避免误连另一个聊天占用的固定端口；退出时等待该预览进程结束再清理临时库。`--bypass-lock` 仅允许它与用户的本地预览并存，不共用用户音源库。

`TEST_URL=http://127.0.0.1:5173/ npm run test:hells` 依次检查第三品与第五品：第三品三十三屏、十八屏配图、六幅意象、手机大字与第一视角自动听经；第五品八十九屏、五十三幅图片、返回与缓存释放。报告和截图分别在 work/third-hell-review 与 work/screenshots/hell-tour。不能仅凭资源就绪标志判定无缺图，需实际复看对应截图。

网站项目标识和静态目录在 .openai/hosting.json。沿用网站插件提供的源码工作流同步提交、打包并发布。凭证只放会话内存，通过隐藏标准输入传给源码工具，不写进文件。成功的发布结果才代表已上线。

来源模型和经文的使用限制见资产登记与站内来源说明。新部署默认仅本人可见，未获要求不改变访问范围。
